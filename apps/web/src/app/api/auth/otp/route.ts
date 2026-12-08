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

const otpStore = new Map<string, OtpRecord>();

function hashOtp(identifier: string, otp: string): string {
  const secret = process.env.GOOGLE_APPS_SCRIPT_SECRET || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'cricketmitra-otp-salt';
  return crypto
    .createHmac('sha256', secret)
    .update(`${identifier.toLowerCase().trim()}:${otp}`)
    .digest('hex');
}

function normalizeKey(identifier: string): string {
  return identifier.toLowerCase().trim();
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = body?.action;
    const identifier = String(body?.identifier || '').trim();

    if (!identifier) {
      return NextResponse.json({ success: false, error: 'Identifier is required.' }, { status: 400 });
    }

    const key = normalizeKey(identifier);

    if (action === 'request') {
      const email = String(body?.email || '').trim();
      const accountName = String(body?.name || 'Account Holder').trim().slice(0, 80);

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json({ success: false, error: 'A valid recipient email is required.' }, { status: 400 });
      }

      const existing = otpStore.get(key);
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

      const dispatch = await sendEmailViaGoogleAppsScript({
        to: email,
        subject: 'CricketMitra Password Reset OTP 🔐',
        title: 'Security Verification Code',
        message: `Hello ${accountName},\n\nYour 6-digit CricketMitra password reset OTP is: ${otp}\n\nThis code expires in 10 minutes and can only be used once. Do not share this code with anyone.`,
      });

      if (!dispatch.success) {
        return NextResponse.json(
          { success: false, error: dispatch.error || 'Failed to send OTP email via Script.new.' },
          { status: 502 }
        );
      }

      otpStore.set(key, {
        otpHash,
        email,
        expiresAt: now + OTP_TTL_MS,
        lastSentAt: now,
        attempts: 0,
        used: false,
      });

      // Prune stale entries
      if (otpStore.size > 1000) {
        for (const [k, rec] of otpStore.entries()) {
          if (now > rec.expiresAt || rec.used) otpStore.delete(k);
        }
      }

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

      const record = otpStore.get(key);
      if (!record) {
        return NextResponse.json({ success: false, error: 'No active OTP found. Please request a new OTP.' }, { status: 400 });
      }

      if (record.used) {
        return NextResponse.json({ success: false, error: 'This OTP has already been used. Request a new one.' }, { status: 400 });
      }

      if (Date.now() > record.expiresAt) {
        otpStore.delete(key);
        return NextResponse.json({ success: false, error: 'OTP has expired. Please request a new code.' }, { status: 400 });
      }

      if (record.attempts >= MAX_ATTEMPTS) {
        otpStore.delete(key);
        return NextResponse.json(
          { success: false, error: 'Too many incorrect attempts. Please request a new OTP.' },
          { status: 429 }
        );
      }

      const candidateHash = hashOtp(key, otp);
      const valid = crypto.timingSafeEqual(Buffer.from(candidateHash), Buffer.from(record.otpHash));

      if (!valid) {
        record.attempts += 1;
        const remaining = Math.max(0, MAX_ATTEMPTS - record.attempts);
        return NextResponse.json(
          { success: false, error: `Invalid OTP. ${remaining} attempt(s) remaining.` },
          { status: 401 }
        );
      }

      record.used = true;
      otpStore.delete(key);
      return NextResponse.json({ success: true, verified: true });
    }

    return NextResponse.json({ success: false, error: 'Unsupported OTP action.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'OTP service error.' },
      { status: 500 }
    );
  }
}
