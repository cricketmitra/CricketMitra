import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { sendEmailViaGoogleAppsScript } from '@/lib/notificationEngine';

interface OtpRecord {
  otpHash: string;
  email: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
  used: boolean;
}

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const MAX_ATTEMPTS = 5;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_OTP_PER_WINDOW = 6;

const otpStore = new Map<string, OtpRecord>();
const otpRateMap = new Map<string, number[]>();

function checkOtpRateLimit(key: string): boolean {
  const now = Date.now();
  const list = (otpRateMap.get(key) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (list.length >= MAX_OTP_PER_WINDOW) {
    otpRateMap.set(key, list);
    return false;
  }
  list.push(now);
  otpRateMap.set(key, list);
  return true;
}

function hashOtp(identifier: string, otp: string): string {
  const secret =
    process.env.OTP_HMAC_SECRET ||
    process.env.CRICKETMITRA_SESSION_SECRET ||
    process.env.GOOGLE_APPS_SCRIPT_SECRET;
  if (!secret) throw new Error('OTP HMAC secret is not configured');
  return crypto
    .createHmac('sha256', secret)
    .update(`${identifier.toLowerCase().trim()}:${otp}`)
    .digest('hex');
}

function normalizeKey(identifier: string): string {
  return identifier.toLowerCase().trim();
}

function getSettingsKey(identifierKey: string): string {
  const digest = crypto.createHash('sha256').update(identifierKey).digest('hex').slice(0, 32);
  return `otp_reset_${digest}`;
}

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url, key };
}

async function loadOtpRecord(identifierKey: string): Promise<OtpRecord | undefined> {
  const cfg = getSupabaseConfig();
  if (cfg) {
    try {
      const settingsKey = getSettingsKey(identifierKey);
      const res = await fetch(
        `${cfg.url}/rest/v1/platform_settings?key=eq.${encodeURIComponent(settingsKey)}&select=value&limit=1`,
        {
          headers: {
            apikey: cfg.key,
            Authorization: `Bearer ${cfg.key}`,
          },
          cache: 'no-store',
        }
      );
      if (res.ok) {
        const rows = await res.json();
        const val = Array.isArray(rows) && rows[0]?.value ? (rows[0].value as OtpRecord) : undefined;
        if (val && typeof val.otpHash === 'string') {
          otpStore.set(identifierKey, val);
          return val;
        }
      }
    } catch {
      // fall through to in-memory cache
    }
  }
  return otpStore.get(identifierKey);
}

async function saveOtpRecord(identifierKey: string, record: OtpRecord): Promise<void> {
  otpStore.set(identifierKey, record);

  const now = Date.now();
  if (otpStore.size > 1000) {
    for (const [k, rec] of otpStore.entries()) {
      if (now > rec.expiresAt || rec.used) otpStore.delete(k);
    }
  }

  const cfg = getSupabaseConfig();
  if (!cfg) return;

  try {
    const settingsKey = getSettingsKey(identifierKey);
    await fetch(`${cfg.url}/rest/v1/platform_settings?on_conflict=key`, {
      method: 'POST',
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify([{ key: settingsKey, value: record }]),
    });
  } catch {
    // in-memory store remains available for single-instance fallback
  }
}

async function deleteOtpRecord(identifierKey: string): Promise<void> {
  otpStore.delete(identifierKey);

  const cfg = getSupabaseConfig();
  if (!cfg) return;

  try {
    const settingsKey = getSettingsKey(identifierKey);
    await fetch(
      `${cfg.url}/rest/v1/platform_settings?key=eq.${encodeURIComponent(settingsKey)}`,
      {
        method: 'DELETE',
        headers: {
          apikey: cfg.key,
          Authorization: `Bearer ${cfg.key}`,
        },
      }
    );
  } catch {
    // ignore cleanup error
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = body?.action;
    const identifier = String(body?.identifier || body?.email || '').trim();

    if (!identifier) {
      return NextResponse.json({ success: false, error: 'Identifier is required.' }, { status: 400 });
    }

    const key = normalizeKey(identifier);

    if (action === 'lookup') {
      if (key === 'admin' || key === 'cricketmitraofficial@gmail.com') {
        return NextResponse.json({
          exists: true,
          email: 'cricketmitraofficial@gmail.com',
          name: 'Platform Administrator',
        });
      }
      const cfg = getSupabaseConfig();
      if (cfg) {
        try {
          const safeId = key.replace(/[,()*%]/g, '');
          const digits = key.replace(/\D/g, '');
          const query =
            digits.length >= 10
              ? `or=(username.ilike.${encodeURIComponent(safeId)},phone.ilike.*${encodeURIComponent(digits.slice(-10))}*)`
              : `username=ilike.${encodeURIComponent(safeId)}`;
          const accRes = await fetch(
            `${cfg.url}/rest/v1/organizer_managed_accounts?${query}&select=id,name,username,phone,status&limit=1`,
            {
              headers: {
                apikey: cfg.key,
                Authorization: `Bearer ${cfg.key}`,
              },
              cache: 'no-store',
            }
          );
          if (accRes.ok) {
            const rows = await accRes.json();
            if (Array.isArray(rows) && rows[0]) {
              const acc = rows[0];
              return NextResponse.json({
                exists: true,
                email: acc.username?.includes('@') ? acc.username : undefined,
                phone: acc.phone,
                name: acc.name,
              });
            }
          }
        } catch {
          // fallback below
        }
      }
      return NextResponse.json({ exists: false });
    }

    if (action === 'request') {
      const email = String(body?.email || '').trim();
      const accountName = String(body?.name || 'Account Holder').trim().slice(0, 80);
      const purpose = body?.purpose === 'login' ? 'login' : 'reset';

      if (!checkOtpRateLimit(`req:${key}`) || (email && !checkOtpRateLimit(`email:${email.toLowerCase()}`))) {
        return NextResponse.json(
          { success: false, error: 'Too many OTP requests. Please wait 15 minutes before trying again.' },
          { status: 429 }
        );
      }

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json({ success: false, error: 'A valid recipient email is required.' }, { status: 400 });
      }

      const existing = await loadOtpRecord(key);
      const now = Date.now();
      if (existing && now - existing.lastSentAt < RESEND_COOLDOWN_MS) {
        const waitSec = Math.ceil((RESEND_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
        return NextResponse.json(
          { success: false, error: `Please wait ${waitSec}s before requesting another OTP.`, retryAfterSeconds: waitSec },
          { status: 429 }
        );
      }

      const otp = String(crypto.randomInt(100000, 1000000));
      const otpHash = hashOtp(key, otp);

      const isLoginOtp = purpose === 'login';
      const dispatch = await sendEmailViaGoogleAppsScript({
        to: email,
        subject: isLoginOtp
          ? 'CricketMitra Login Verification OTP 🔐'
          : 'CricketMitra Password Reset OTP 🔐',
        title: isLoginOtp ? 'Sign-In Verification Code' : 'Security Verification Code',
        message: isLoginOtp
          ? `Hello ${accountName},\n\nYour 6-digit CricketMitra login verification OTP is: ${otp}\n\nThis code expires in 10 minutes and can only be used once. If you did not try to sign in, you can safely ignore this email.`
          : `Hello ${accountName},\n\nYour 6-digit CricketMitra password reset OTP is: ${otp}\n\nThis code expires in 10 minutes and can only be used once. Do not share this code with anyone.`,
      });

      if (!dispatch.success) {
        return NextResponse.json(
          { success: false, error: dispatch.error || 'Failed to send OTP email via Script.new.' },
          { status: 502 }
        );
      }

      await saveOtpRecord(key, {
        otpHash,
        email,
        expiresAt: now + OTP_TTL_MS,
        lastSentAt: now,
        attempts: 0,
        used: false,
      });

      return NextResponse.json({
        success: true,
        cooldownSeconds: 60,
        expiresInMinutes: 10,
      });
    }

    if (action === 'verify') {
      const otp = String(body?.otp || '').trim();
      if (!/^\d{6}$/.test(otp)) {
        return NextResponse.json({ success: false, error: 'Please enter a valid 6-digit OTP.' }, { status: 400 });
      }

      const record = await loadOtpRecord(key);
      if (!record) {
        return NextResponse.json({ success: false, error: 'No active OTP found. Please request a new OTP.' }, { status: 400 });
      }

      if (record.used) {
        return NextResponse.json({ success: false, error: 'This OTP has already been used. Request a new one.' }, { status: 400 });
      }

      if (Date.now() > record.expiresAt) {
        await deleteOtpRecord(key);
        return NextResponse.json({ success: false, error: 'OTP has expired. Please request a new code.' }, { status: 400 });
      }

      if (record.attempts >= MAX_ATTEMPTS) {
        await deleteOtpRecord(key);
        return NextResponse.json(
          { success: false, error: 'Too many incorrect attempts. Please request a new OTP.' },
          { status: 429 }
        );
      }

      const candidateHash = hashOtp(key, otp);
      const valid = crypto.timingSafeEqual(Buffer.from(candidateHash), Buffer.from(record.otpHash));

      if (!valid) {
        record.attempts += 1;
        await saveOtpRecord(key, record);
        const remaining = Math.max(0, MAX_ATTEMPTS - record.attempts);
        return NextResponse.json(
          { success: false, error: `Invalid OTP. ${remaining} attempt(s) remaining.` },
          { status: 401 }
        );
      }

      record.used = true;
      await deleteOtpRecord(key);

      // Also resolve the user's account server-side so OTP login never fails client-side lookup
      let resolvedUser: Record<string, any> | undefined;
      const cfg = getSupabaseConfig();
      if (cfg) {
        try {
          const safeKey = key.replace(/[,()*%]/g, '');
          const accRes = await fetch(
            `${cfg.url}/rest/v1/organizer_managed_accounts?username=ilike.${encodeURIComponent(safeKey)}&select=id,organizer_name,tournament_name,role,name,username,phone,assigned_match,status&limit=1`,
            {
              headers: {
                apikey: cfg.key,
                Authorization: `Bearer ${cfg.key}`,
              },
              cache: 'no-store',
            }
          );
          if (accRes.ok) {
            const rows = await accRes.json();
            if (Array.isArray(rows) && rows[0]) {
              const acc = rows[0];
              if (acc.status === 'suspended' || acc.status === 'disabled') {
                return NextResponse.json(
                  { success: false, error: 'This account is currently disabled.' },
                  { status: 403 }
                );
              }
              resolvedUser = {
                id: acc.id,
                loginId: acc.username,
                name: acc.name,
                role: acc.role,
                phone: acc.phone,
                email: acc.username,
                locality: acc.tournament_name || 'Ground Location',
                assignedMatch: acc.assigned_match,
                tournamentName: acc.tournament_name,
              };
            }
          }
        } catch {
          // fallback to client lookup
        }
      }

      return NextResponse.json({ success: true, verified: true, user: resolvedUser });
    }

    return NextResponse.json({ success: false, error: 'Unsupported OTP action.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'OTP service error.' },
      { status: 500 }
    );
  }
}
