import crypto from 'node:crypto';
import { sendEmailViaGoogleAppsScript } from './notificationEngine';
import { getSiteUrl } from './siteConfig';

const VERIFY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface VerificationPayload {
  id: string;
  email: string;
  role: string;
  purpose: 'verify_email';
  exp: number;
}

function getVerificationSecret(): string {
  const secret = process.env.OTP_HMAC_SECRET || process.env.CRICKETMITRA_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('OTP_HMAC_SECRET or CRICKETMITRA_SESSION_SECRET must be configured (32+ chars)');
  }
  return secret;
}

export function createEmailVerificationToken(input: {
  id: string;
  email: string;
  role: string;
}): string {
  const payload: VerificationPayload = {
    id: input.id,
    email: input.email.trim().toLowerCase(),
    role: input.role.trim().toLowerCase(),
    purpose: 'verify_email',
    exp: Date.now() + VERIFY_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getVerificationSecret())
    .update(`verify:${encoded}`)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyEmailVerificationToken(token: string): VerificationPayload | null {
  try {
    const parts = String(token || '').split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    if (!encoded || !sig) return null;
    const expected = crypto
      .createHmac('sha256', getVerificationSecret())
      .update(`verify:${encoded}`)
      .digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as VerificationPayload;
    if (!parsed || parsed.purpose !== 'verify_email' || !parsed.id || !parsed.email) return null;
    if (typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function sendAccountVerificationEmail(input: {
  id: string;
  name: string;
  email: string;
  role: string;
  tournamentName?: string;
  assignedMatch?: string;
}) {
  const token = createEmailVerificationToken({
    id: input.id,
    email: input.email,
    role: input.role,
  });
  const baseUrl = getSiteUrl().replace(/\/+$/, '');
  const verifyUrl = `${baseUrl}/api/auth/verify-email?token=${encodeURIComponent(token)}`;
  const roleLabel = input.role === 'scorer' ? 'Ground Scorer' : 'Tournament Organizer';

  return sendEmailViaGoogleAppsScript({
    to: input.email,
    subject: `Verify your CricketMitra ${roleLabel} Account`,
    title: `Verify & Activate ${roleLabel} Account`,
    message:
      `Hello ${input.name || roleLabel},\n\n` +
      `Your CricketMitra ${roleLabel} account has been created` +
      (input.tournamentName ? ` for ${input.tournamentName}` : '') +
      `.\n\n` +
      `IMPORTANT: Your account is currently pending email verification. You will NOT be able to sign in until you click the verification link below:\n\n` +
      `${verifyUrl}\n\n` +
      `This link is valid for 24 hours. If you did not request this account, please ignore this email.`,
    templateId: 'email_verification',
    templateData: {
      name: input.name || roleLabel,
      role: roleLabel,
      verify_url: verifyUrl,
      tournament_name: input.tournamentName || 'CricketMitra',
    },
  });
}
