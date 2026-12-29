import crypto from 'node:crypto';
import { adminHeaders, SupabaseAdminConfig } from './apiAuth';
import { sendEmailViaGoogleAppsScript } from './notificationEngine';

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const MAX_ATTEMPTS = 5;

function getVerificationSecret(): string {
  const secret = process.env.OTP_HMAC_SECRET || process.env.CRICKETMITRA_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('OTP_HMAC_SECRET or CRICKETMITRA_SESSION_SECRET must be configured (32+ chars)');
  }
  return secret;
}

function normalizeEmail(email: string): string {
  return String(email || '').trim().toLowerCase();
}

function otpKey(email: string): string {
  return `verify:${normalizeEmail(email)}`;
}

function identifierHash(email: string): string {
  return crypto.createHmac('sha256', getVerificationSecret()).update(`id:${otpKey(email)}`).digest('hex');
}

function hashOtp(email: string, otp: string): string {
  return crypto.createHmac('sha256', getVerificationSecret()).update(`${otpKey(email)}:${otp}`).digest('hex');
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

export async function sendAccountVerificationOtp(
  cfg: SupabaseAdminConfig,
  input: {
    id: string;
    name: string;
    email: string;
    role: string;
    tournamentName?: string;
    assignedMatch?: string;
    enforceCooldown?: boolean;
  }
): Promise<{ success: boolean; error?: string }> {
  const email = normalizeEmail(input.email);
  const idHash = identifierHash(email);

  if (input.enforceCooldown) {
    const existingRes = await fetch(
      `${cfg.url}/rest/v1/password_reset_otps?identifier_hash=eq.${encodeURIComponent(idHash)}&select=last_sent_at&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (existingRes.ok) {
      const existingRows = await existingRes.json();
      const existing = Array.isArray(existingRows) ? existingRows[0] : null;
      if (existing?.last_sent_at) {
        const elapsed = Date.now() - new Date(existing.last_sent_at).getTime();
        if (elapsed < RESEND_COOLDOWN_MS) {
          const waitSec = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
          return { success: false, error: `Please wait ${waitSec}s before requesting another OTP.` };
        }
      }
    }
  }

  const otp = crypto.randomInt(100000, 1000000).toString();
  const nowIso = new Date().toISOString();
  const expiresIso = new Date(Date.now() + OTP_TTL_MS).toISOString();

  const storeRes = await fetch(`${cfg.url}/rest/v1/password_reset_otps?on_conflict=identifier_hash`, {
    method: 'POST',
    headers: adminHeaders(cfg, {
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    }),
    body: JSON.stringify({
      identifier_hash: idHash,
      identifier: otpKey(email),
      email,
      otp_hash: hashOtp(email, otp),
      purpose: 'verify_email',
      expires_at: expiresIso,
      last_sent_at: nowIso,
      attempts: 0,
      used: false,
    }),
  });
  if (!storeRes.ok) {
    return { success: false, error: 'Could not generate verification OTP.' };
  }

  const roleLabel =
    input.role === 'scorer'
      ? 'Ground Scorer'
      : input.role === 'team_manager'
        ? 'Team Manager / Captain'
        : 'Tournament Organizer';

  const dispatch = await sendEmailViaGoogleAppsScript({
    to: email,
    subject: `${otp} is your CricketMitra Verification OTP`,
    title: `Verify Your ${roleLabel} Account`,
    message:
      `Hello ${input.name || roleLabel},\n\n` +
      `Your 6-digit verification OTP for CricketMitra` +
      (input.tournamentName ? ` (${input.tournamentName})` : '') +
      ` is:\n\n` +
      `OTP: ${otp}\n\n` +
      `Enter this OTP in the CricketMitra App or Website to verify and activate your account.\n` +
      `This OTP is valid for 10 minutes. Do NOT share it with anyone.`,
    templateId: 'email_verification',
    templateData: {
      name: input.name || roleLabel,
      role: roleLabel,
      code: otp,
      otp,
      expires_minutes: '10',
      tournament_name: input.tournamentName || 'CricketMitra',
    },
  });

  if (!dispatch.success) {
    await fetch(
      `${cfg.url}/rest/v1/password_reset_otps?identifier_hash=eq.${encodeURIComponent(idHash)}`,
      { method: 'DELETE', headers: adminHeaders(cfg) }
    ).catch(() => {});
    return { success: false, error: 'Could not send OTP email right now. Please try again shortly.' };
  }

  return { success: true };
}

export async function verifyAccountVerificationOtp(
  cfg: SupabaseAdminConfig,
  input: { email: string; otp: string }
): Promise<{
  ok: boolean;
  error?: string;
  account?: Record<string, any>;
}> {
  const email = normalizeEmail(input.email);
  const otp = String(input.otp || '').replace(/\D/g, '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Valid email is required.' };
  }
  if (otp.length !== 6) {
    return { ok: false, error: 'Please enter the 6-digit OTP.' };
  }

  const idHash = identifierHash(email);
  const otpRes = await fetch(
    `${cfg.url}/rest/v1/password_reset_otps?identifier_hash=eq.${encodeURIComponent(idHash)}&purpose=eq.verify_email&select=identifier_hash,otp_hash,expires_at,attempts,used&limit=1`,
    { headers: adminHeaders(cfg), cache: 'no-store' }
  );
  if (!otpRes.ok) {
    return { ok: false, error: 'Verification service temporarily unavailable.' };
  }
  const rows = await otpRes.json();
  const record = Array.isArray(rows) ? rows[0] : null;
  if (!record || record.used) {
    return { ok: false, error: 'OTP not found or already used. Please request a new OTP.' };
  }
  if (new Date(record.expires_at).getTime() < Date.now()) {
    return { ok: false, error: 'OTP has expired. Please tap Resend OTP to get a new code.' };
  }
  const attempts = Number(record.attempts || 0);
  if (attempts >= MAX_ATTEMPTS) {
    return { ok: false, error: 'Too many invalid attempts. Please request a new OTP.' };
  }

  const expectedHash = hashOtp(email, otp);
  if (!timingSafeHexEqual(String(record.otp_hash || ''), expectedHash)) {
    await fetch(
      `${cfg.url}/rest/v1/password_reset_otps?identifier_hash=eq.${encodeURIComponent(idHash)}&purpose=eq.verify_email&used=is.false`,
      {
        method: 'PATCH',
        headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify({ attempts: attempts + 1 }),
      }
    ).catch(() => {});
    return { ok: false, error: 'Invalid OTP. Please check the 6-digit code and try again.' };
  }

  // Atomically consume OTP (prevents replay/race)
  const consumeRes = await fetch(
    `${cfg.url}/rest/v1/password_reset_otps?identifier_hash=eq.${encodeURIComponent(idHash)}&purpose=eq.verify_email&used=is.false&attempts=lt.${MAX_ATTEMPTS}`,
    {
      method: 'PATCH',
      headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=representation' }),
      body: JSON.stringify({ used: true, attempts: attempts + 1 }),
    }
  );
  if (!consumeRes.ok) {
    return { ok: false, error: 'Verification service temporarily unavailable.' };
  }
  const consumedRows = await consumeRes.json().catch(() => []);
  if (!Array.isArray(consumedRows) || consumedRows.length === 0) {
    return { ok: false, error: 'OTP already used or expired. Please request a new OTP.' };
  }

  // Activate ONLY pending_verification accounts (never reactivate suspended/disabled accounts)
  const patchRes = await fetch(
    `${cfg.url}/rest/v1/organizer_managed_accounts?username=eq.${encodeURIComponent(email)}&status=eq.pending_verification&archived_at=is.null&select=id,role,name,username,phone,tournament_name,assigned_match,avatar_url,status`,
    {
      method: 'PATCH',
      headers: adminHeaders(cfg, {
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      }),
      body: JSON.stringify({
        status: 'active',
        updated_at: new Date().toISOString(),
      }),
    }
  );
  if (!patchRes.ok) {
    return { ok: false, error: 'Could not activate account right now. Please try again.' };
  }
  const updatedRows = await patchRes.json();
  const updated = Array.isArray(updatedRows) ? updatedRows[0] : updatedRows;
  if (!updated?.id) {
    return { ok: false, error: 'No pending account found for this email.' };
  }

  fetch(`${cfg.url}/rest/v1/audit_logs`, {
    method: 'POST',
    headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
    body: JSON.stringify({
      user_id: updated.id,
      action: 'EMAIL_VERIFIED_OTP',
      entity_type: 'organizer_managed_accounts',
      entity_id: String(updated.id),
      details: { email, role: updated.role },
    }),
  }).catch(() => {});

  return { ok: true, account: updated };
}
