import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { sendEmailViaGoogleAppsScript } from '@/lib/notificationEngine';
import { createServerSession, SESSION_COOKIE_NAME, sessionCookieOptions } from '@/lib/serverSession';
import { adminHeaders, getSupabaseAdminConfig, serverError, SupabaseAdminConfig } from '@/lib/apiAuth';
import { hashPasswordSha256, isAllowedLoginRole, normalizeRole } from '@cricketmitra/shared';

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface OtpRow {
  identifier_hash: string;
  identifier: string;
  email: string;
  otp_hash: string;
  purpose: string;
  expires_at: string;
  last_sent_at: string;
  attempts: number;
  used: boolean;
}

const recentRequests = new Map<string, number[]>();

function rateLimitOk(key: string): boolean {
  const now = Date.now();
  const list = (recentRequests.get(key) || []).filter((t) => now - t < 15 * 60 * 1000);
  if (list.length >= 6) {
    recentRequests.set(key, list);
    return false;
  }
  list.push(now);
  recentRequests.set(key, list);
  if (recentRequests.size > 5000) recentRequests.clear();
  return true;
}

function hmacSecret(): string {
  const secret = process.env.OTP_HMAC_SECRET || process.env.CRICKETMITRA_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('OTP_HMAC_SECRET or CRICKETMITRA_SESSION_SECRET must be configured (32+ chars)');
  }
  return secret;
}

function normalizeKey(identifier: string): string {
  return identifier.toLowerCase().trim();
}

function identifierHash(key: string): string {
  return crypto.createHmac('sha256', hmacSecret()).update(`id:${key}`).digest('hex');
}

function hashOtp(key: string, otp: string): string {
  return crypto.createHmac('sha256', hmacSecret()).update(`${key}:${otp}`).digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  try {
    const ab = Buffer.from(a, 'hex');
    const bb = Buffer.from(b, 'hex');
    return ab.length === bb.length && ab.length > 0 && crypto.timingSafeEqual(ab, bb);
  } catch {
    return false;
  }
}

interface ResolvedAccount {
  id: string;
  username: string;
  name: string;
  role: string;
  phone: string;
  email: string;
  tournament_name: string;
  assigned_match: string;
  status: string;
  table: 'managed' | 'users';
}

async function resolveAccount(cfg: SupabaseAdminConfig, key: string): Promise<ResolvedAccount | null> {
  const safeId = key.replace(/[,()*%\\]/g, '');
  if (!safeId) return null;
  const digits = key.replace(/\D/g, '');
  const query =
    digits.length >= 10 && !key.includes('@')
      ? `or=(username.ilike.${encodeURIComponent(safeId)},phone.ilike.*${encodeURIComponent(digits.slice(-10))}*)`
      : `username=ilike.${encodeURIComponent(safeId)}`;
  const res = await fetch(
    `${cfg.url}/rest/v1/organizer_managed_accounts?${query}&archived_at=is.null&select=id,name,username,phone,role,tournament_name,assigned_match,status&limit=5`,
    { headers: adminHeaders(cfg), cache: 'no-store' }
  );
  if (res.ok) {
    const rows = (await res.json()) as any[];
    const matches = (Array.isArray(rows) ? rows : []).filter((row) => {
      const accUsername = String(row.username || '').toLowerCase().trim();
      const accPhoneDigits = String(row.phone || '').replace(/\D/g, '');
      return (
        accUsername === key ||
        (digits.length >= 10 && !key.includes('@') && accPhoneDigits.length >= 10 && accPhoneDigits.endsWith(digits.slice(-10)))
      );
    });
    // Fail closed if multiple active accounts share a phone number (require email instead of guessing Admin)
    const acc = matches.length === 1 ? matches[0] : null;
    if (acc) {
      return {
        id: String(acc.id),
        username: String(acc.username || ''),
        name: String(acc.name || ''),
        role: String(acc.role || ''),
        phone: String(acc.phone || ''),
        email: EMAIL_REGEX.test(String(acc.username || '')) ? String(acc.username) : '',
        tournament_name: String(acc.tournament_name || ''),
        assigned_match: String(acc.assigned_match || ''),
        status: String(acc.status || 'active'),
        table: 'managed',
      };
    }
  }

  // Optional legacy users table (may not exist in every deployment).
  const usersRes = await fetch(
    `${cfg.url}/rest/v1/users?or=(email.ilike.${encodeURIComponent(safeId)},phone.ilike.*${encodeURIComponent(
      digits.length >= 10 ? digits.slice(-10) : safeId
    )}*)&select=id,name,email,phone,role&limit=1`,
    { headers: adminHeaders(cfg), cache: 'no-store' }
  );
  if (usersRes.ok) {
    const rows = await usersRes.json();
    const u = Array.isArray(rows) ? rows[0] : null;
    if (u && EMAIL_REGEX.test(String(u.email || ''))) {
      return {
        id: String(u.id),
        username: String(u.email || u.phone || ''),
        name: String(u.name || ''),
        role: String(u.role || ''),
        phone: String(u.phone || ''),
        email: String(u.email || ''),
        tournament_name: '',
        assigned_match: '',
        status: 'active',
        table: 'users',
      };
    }
  }
  return null;
}

async function loadOtp(cfg: SupabaseAdminConfig, key: string): Promise<OtpRow | null> {
  const res = await fetch(
    `${cfg.url}/rest/v1/password_reset_otps?identifier_hash=eq.${encodeURIComponent(
      identifierHash(key)
    )}&select=*&limit=1`,
    { headers: adminHeaders(cfg), cache: 'no-store' }
  );
  if (!res.ok) throw new Error(`OTP lookup failed (${res.status})`);
  const rows = await res.json();
  return Array.isArray(rows) && rows[0] ? (rows[0] as OtpRow) : null;
}

async function saveOtp(cfg: SupabaseAdminConfig, row: OtpRow): Promise<void> {
  const res = await fetch(`${cfg.url}/rest/v1/password_reset_otps?on_conflict=identifier_hash`, {
    method: 'POST',
    headers: adminHeaders(cfg, {
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    }),
    body: JSON.stringify(row),
  });
  if (!res.ok) throw new Error(`OTP save failed (${res.status})`);
}

async function deleteOtp(cfg: SupabaseAdminConfig, key: string): Promise<void> {
  const res = await fetch(
    `${cfg.url}/rest/v1/password_reset_otps?identifier_hash=eq.${encodeURIComponent(identifierHash(key))}`,
    { method: 'DELETE', headers: adminHeaders(cfg) }
  );
  if (!res.ok) throw new Error(`OTP delete failed (${res.status})`);
}

const GENERIC_REQUEST_MESSAGE =
  'If an active account matches this ID, a 6-digit OTP has been sent to its registered email address.';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, error: 'Invalid request body.' }, { status: 400 });
    }
    const action = String(body?.action || '');
    const identifier = String(body?.identifier || body?.email || '').trim();

    if (!identifier) {
      return NextResponse.json({ success: false, error: 'Identifier is required.' }, { status: 400 });
    }
    const key = normalizeKey(identifier);
    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json({ success: false, error: 'Authentication service unavailable.' }, { status: 503 });
    }

    if (action === 'request') {
      const purpose = body?.purpose === 'login' ? 'login' : 'reset';
      if (!rateLimitOk(`req:${key}`)) {
        return NextResponse.json(
          { success: false, error: 'Too many OTP requests. Please wait 15 minutes before trying again.' },
          { status: 429 }
        );
      }

      const now = Date.now();
      const existing = await loadOtp(cfg, key);
      if (existing && now - new Date(existing.last_sent_at).getTime() < RESEND_COOLDOWN_MS) {
        const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (now - new Date(existing.last_sent_at).getTime())) / 1000);
        return NextResponse.json(
          { success: false, error: `Please wait ${waitSec}s before requesting another OTP.`, retryAfterSeconds: waitSec },
          { status: 429 }
        );
      }

      const account = await resolveAccount(cfg, key);
      if (!account || !account.email || ['pending_verification', 'suspended', 'disabled', 'deactivated'].includes(account.status)) {
        // Do not reveal whether the account exists.
        return NextResponse.json({ success: true, message: GENERIC_REQUEST_MESSAGE, cooldownSeconds: 60, expiresInMinutes: 10 });
      }

      const otp = String(crypto.randomInt(100000, 1000000));
      const otpHash = hashOtp(key, otp);

      const dispatch = await sendEmailViaGoogleAppsScript({
        to: account.email,
        subject: purpose === 'login' ? 'CricketMitra Login Verification OTP' : 'CricketMitra Password Reset OTP',
        title: purpose === 'login' ? 'Sign-In Verification Code' : 'Security Verification Code',
        message: `Hello ${account.name || 'Account Holder'},\n\nYour 6-digit CricketMitra ${purpose === 'login' ? 'login verification' : 'password reset'} OTP is: ${otp}\n\nThis code expires in 10 minutes and can only be used once. Do not share this code with anyone.`,
        templateId: purpose === 'login' ? 'email_verification' : 'password_reset',
        templateData: {
          name: account.name || 'Account Holder',
          code: otp,
        },
      });

      if (!dispatch.success) {
        return NextResponse.json(
          { success: false, error: 'Unable to send OTP email right now. Please try again later.' },
          { status: 502 }
        );
      }

      await saveOtp(cfg, {
        identifier_hash: identifierHash(key),
        identifier: key,
        email: account.email,
        otp_hash: otpHash,
        purpose,
        expires_at: new Date(now + OTP_TTL_MS).toISOString(),
        last_sent_at: new Date(now).toISOString(),
        attempts: 0,
        used: false,
      });

      return NextResponse.json({ success: true, message: GENERIC_REQUEST_MESSAGE, cooldownSeconds: 60, expiresInMinutes: 10 });
    }

    if (action === 'verify' || action === 'reset') {
      const otp = String(body?.otp || '').trim();
      if (!/^\d{6}$/.test(otp)) {
        return NextResponse.json({ success: false, error: 'Please enter a valid 6-digit OTP.' }, { status: 400 });
      }
      const record = await loadOtp(cfg, key);
      if (!record || record.used) {
        return NextResponse.json({ success: false, error: 'Invalid or expired OTP. Please request a new code.' }, { status: 400 });
      }
      if (Date.now() > new Date(record.expires_at).getTime()) {
        await deleteOtp(cfg, key);
        return NextResponse.json({ success: false, error: 'OTP has expired. Please request a new code.' }, { status: 400 });
      }
      if (record.attempts >= MAX_ATTEMPTS) {
        await deleteOtp(cfg, key);
        return NextResponse.json({ success: false, error: 'Too many incorrect attempts. Please request a new OTP.' }, { status: 429 });
      }

      const expectedPurpose = action === 'reset' ? 'reset' : 'login';
      if (record.purpose !== expectedPurpose) {
        return NextResponse.json({ success: false, error: 'Invalid OTP purpose. Please request a new code.' }, { status: 400 });
      }

      const candidateHash = hashOtp(key, otp);
      if (!timingSafeHexEqual(candidateHash, record.otp_hash)) {
        record.attempts += 1;
        const patch = await fetch(
          `${cfg.url}/rest/v1/password_reset_otps?identifier_hash=eq.${encodeURIComponent(record.identifier_hash)}`,
          {
            method: 'PATCH',
            headers: adminHeaders(cfg, { 'Content-Type': 'application/json' }),
            body: JSON.stringify({ attempts: record.attempts }),
          }
        );
        if (!patch.ok) console.error('[auth/otp] failed to persist attempt count', patch.status);
        const remaining = Math.max(0, MAX_ATTEMPTS - record.attempts);
        return NextResponse.json(
          { success: false, error: `Invalid OTP. ${remaining} attempt(s) remaining.` },
          { status: 401 }
        );
      }

      const account = await resolveAccount(cfg, record.identifier);
      if (!account || ['pending_verification', 'suspended', 'disabled', 'deactivated'].includes(account.status)) {
        await deleteOtp(cfg, key);
        return NextResponse.json({ success: false, error: 'This account is currently unavailable.' }, { status: 403 });
      }

      if (action === 'reset') {
        const newPassword = String(body?.newPassword || '');
        if (newPassword.length < 8) {
          return NextResponse.json({ success: false, error: 'New password must be at least 8 characters.' }, { status: 400 });
        }
        const hashed = await hashPasswordSha256(newPassword);
        if (account.table === 'managed') {
          const patch = await fetch(
            `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(account.id)}`,
            {
              method: 'PATCH',
              headers: adminHeaders(cfg, { 'Content-Type': 'application/json' }),
              body: JSON.stringify({ password: hashed, updated_at: new Date().toISOString() }),
            }
          );
          if (!patch.ok) {
            console.error('[auth/otp] password update failed', patch.status);
            return NextResponse.json({ success: false, error: 'Password reset failed. Please try again.' }, { status: 502 });
          }
        } else {
          const patch = await fetch(
            `${cfg.url}/rest/v1/users?id=eq.${encodeURIComponent(account.id)}`,
            {
              method: 'PATCH',
              headers: adminHeaders(cfg, { 'Content-Type': 'application/json' }),
              body: JSON.stringify({ password_hash: hashed, updated_at: new Date().toISOString() }),
            }
          );
          if (!patch.ok) {
            console.error('[auth/otp] user password update failed', patch.status);
            return NextResponse.json({ success: false, error: 'Password reset failed. Please try again.' }, { status: 502 });
          }
        }
        await deleteOtp(cfg, key);
        return NextResponse.json({ success: true, message: 'Password reset successfully.' });
      }

      const canonicalRole = normalizeRole(account.role);
      if (!isAllowedLoginRole(canonicalRole)) {
        await deleteOtp(cfg, key);
        return NextResponse.json({ success: false, error: 'This account role cannot sign in.' }, { status: 403 });
      }
      await deleteOtp(cfg, key);
      const sessionToken = createServerSession({ id: account.id, username: account.username, role: canonicalRole });
      const response = NextResponse.json({
        success: true,
        verified: true,
        sessionToken,
        user: {
          id: account.id,
          loginId: account.username,
          username: account.username,
          name: account.name,
          role: canonicalRole,
          phone: account.phone,
          email: account.email,
          tournamentName: account.tournament_name,
          tournament_name: account.tournament_name,
          assignedMatch: account.assigned_match,
          assigned_match: account.assigned_match,
        },
      });
      response.cookies.set(SESSION_COOKIE_NAME, sessionToken, sessionCookieOptions());
      return response;
    }

    return NextResponse.json({ success: false, error: 'Unsupported OTP action.' }, { status: 400 });
  } catch (err: unknown) {
    return serverError('auth/otp', err);
  }
}
