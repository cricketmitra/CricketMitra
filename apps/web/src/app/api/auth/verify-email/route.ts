import { NextRequest, NextResponse } from 'next/server';
import {
  sendAccountVerificationOtp,
  verifyAccountVerificationOtp,
} from '../../../../lib/emailVerification';
import { adminHeaders, getSupabaseAdminConfig, serverError } from '../../../../lib/apiAuth';
import { createServerSession, SESSION_COOKIE_NAME, sessionCookieOptions } from '../../../../lib/serverSession';
import { getSiteUrl } from '../../../../lib/siteConfig';

const recentResends = new Map<string, number[]>();

function resendRateOk(key: string): boolean {
  const now = Date.now();
  const list = (recentResends.get(key) || []).filter((t) => now - t < 15 * 60 * 1000);
  if (list.length >= 6) {
    recentResends.set(key, list);
    return false;
  }
  list.push(now);
  recentResends.set(key, list);
  if (recentResends.size > 5000) recentResends.clear();
  return true;
}

export async function GET() {
  const loginUrl = `${getSiteUrl().replace(/\/+$/, '')}/`;
  return new NextResponse(
    `<!DOCTYPE html>
<html lang="en-IN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>OTP Verification | CricketMitra</title>
</head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#071b14;font-family:system-ui,-apple-system,sans-serif;color:#fff;padding:24px;">
  <div style="max-width:440px;width:100%;background:#0c291f;border:2px solid #10b981;border-radius:20px;padding:32px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,0.45);">
    <div style="display:inline-block;padding:6px 14px;border-radius:999px;background:#10b98122;color:#10b981;font-size:11px;font-weight:800;letter-spacing:1.5px;margin-bottom:16px;">OTP ONLY</div>
    <h1 style="margin:0 0 12px;font-size:24px;font-weight:900;">Use 6-Digit OTP</h1>
    <p style="margin:0 0 24px;font-size:14px;line-height:1.55;color:#cbd5e1;">CricketMitra now uses a 6-digit email OTP instead of links. Please enter the OTP sent to your email inside the CricketMitra App or Website.</p>
    <a href="${loginUrl}" style="display:inline-block;background:#10b981;color:#052e16;text-decoration:none;font-weight:900;font-size:13px;padding:12px 24px;border-radius:12px;">Open CricketMitra</a>
  </div>
</body>
</html>`,
    {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    }
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const email = String(body?.email || '').trim().toLowerCase();
    const otp = String(body?.otp || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, error: 'Valid email is required.' }, { status: 400 });
    }
    const cfg = getSupabaseAdminConfig();
    if (!cfg) return NextResponse.json({ success: false, error: 'Service unavailable.' }, { status: 503 });

    // Mode 1: Verify 6-digit OTP & activate account + sign in
    if (otp) {
      const result = await verifyAccountVerificationOtp(cfg, { email, otp });
      if (!result.ok || !result.account) {
        return NextResponse.json(
          { success: false, error: result.error || 'Invalid or expired OTP.' },
          { status: 400 }
        );
      }
      const row = result.account;
      const role = String(row.role || 'organizer').toLowerCase();
      const sessionToken = createServerSession({ id: row.id, username: row.username, role });
      const response = NextResponse.json({
        success: true,
        verified: true,
        sessionToken,
        user: {
          id: row.id,
          username: row.username,
          loginId: row.username,
          name: row.name,
          phone: row.phone || '',
          role,
          tournamentName: row.tournament_name || '',
          assignedMatch: row.assigned_match || '',
          avatarUrl: row.avatar_url || null,
          hasDualRole: String(row.assigned_match || '').toLowerCase().includes('dual'),
        },
        message: 'Email verified! Your account is now active.',
      });
      response.cookies.set(SESSION_COOKIE_NAME, sessionToken, sessionCookieOptions());
      return response;
    }

    // Mode 2: Resend a fresh 6-digit OTP
    if (!resendRateOk(email)) {
      return NextResponse.json(
        { success: false, error: 'Too many OTP requests. Please wait a few minutes.' },
        { status: 429 }
      );
    }

    const lookupRes = await fetch(
      `${cfg.url}/rest/v1/organizer_managed_accounts?username=ilike.${encodeURIComponent(email)}&archived_at=is.null&select=id,name,username,role,status,tournament_name&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (lookupRes.ok) {
      const rows = await lookupRes.json();
      const acc = Array.isArray(rows) ? rows[0] : null;
      if (acc && acc.status === 'pending_verification') {
        const send = await sendAccountVerificationOtp(cfg, {
          id: String(acc.id),
          name: String(acc.name || ''),
          email: String(acc.username),
          role: String(acc.role || 'organizer'),
          tournamentName: String(acc.tournament_name || ''),
          enforceCooldown: true,
        });
        if (!send.success) {
          return NextResponse.json(
            { success: false, error: send.error || 'Could not resend OTP.' },
            { status: 429 }
          );
        }
      }
    }
    return NextResponse.json({
      success: true,
      resent: true,
      message: 'If this email has a pending account, a fresh 6-digit OTP has been sent.',
    });
  } catch (err: unknown) {
    return serverError('auth/verify-email POST', err);
  }
}
