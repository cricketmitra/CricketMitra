import { NextRequest, NextResponse } from 'next/server';
import {
  sendAccountVerificationEmail,
  verifyEmailVerificationToken,
} from '../../../../lib/emailVerification';
import { adminHeaders, getSupabaseAdminConfig, serverError } from '../../../../lib/apiAuth';
import { getSiteUrl } from '../../../../lib/siteConfig';

const recentResends = new Map<string, number[]>();

function resendRateOk(key: string): boolean {
  const now = Date.now();
  const list = (recentResends.get(key) || []).filter((t) => now - t < 15 * 60 * 1000);
  if (list.length >= 4) {
    recentResends.set(key, list);
    return false;
  }
  list.push(now);
  recentResends.set(key, list);
  if (recentResends.size > 5000) recentResends.clear();
  return true;
}

function renderHtmlPage(title: string, message: string, ok: boolean) {
  const loginUrl = `${getSiteUrl().replace(/\/+$/, '')}/`;
  const accent = ok ? '#10b981' : '#f43f5e';
  const badge = ok ? 'VERIFIED & ACTIVE' : 'VERIFICATION FAILED';
  return new NextResponse(
    `<!DOCTYPE html>
<html lang="en-IN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title} | CricketMitra</title>
</head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#071b14;font-family:system-ui,-apple-system,sans-serif;color:#fff;padding:24px;">
  <div style="max-width:440px;width:100%;background:#0c291f;border:2px solid ${accent};border-radius:20px;padding:32px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,0.45);">
    <div style="display:inline-block;padding:6px 14px;border-radius:999px;background:${accent}22;color:${accent};font-size:11px;font-weight:800;letter-spacing:1.5px;margin-bottom:16px;">${badge}</div>
    <h1 style="margin:0 0 12px;font-size:24px;font-weight:900;">${title}</h1>
    <p style="margin:0 0 24px;font-size:14px;line-height:1.55;color:#cbd5e1;">${message}</p>
    <a href="${loginUrl}" style="display:inline-block;background:${accent};color:#052e16;text-decoration:none;font-weight:900;font-size:13px;padding:12px 24px;border-radius:12px;">Open CricketMitra</a>
  </div>
</body>
</html>`,
    {
      status: ok ? 200 : 400,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    }
  );
}

export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get('token') || '';
    const payload = verifyEmailVerificationToken(token);
    if (!payload) {
      return renderHtmlPage(
        'Link Invalid or Expired',
        'This email verification link is invalid or has expired (links stay valid for 24 hours). Please request a new verification link from CricketMitra.',
        false
      );
    }
    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return renderHtmlPage('Service Unavailable', 'Verification service is temporarily unavailable.', false);
    }

    const patchRes = await fetch(
      `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(payload.id)}&username=ilike.${encodeURIComponent(payload.email)}&archived_at=is.null&select=id,role,username,status`,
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
      return renderHtmlPage('Verification Failed', 'Could not activate your account right now. Please try again shortly.', false);
    }
    const rows = await patchRes.json();
    const updated = Array.isArray(rows) ? rows[0] : rows;
    if (!updated?.id) {
      return renderHtmlPage('Account Not Found', 'No matching pending account was found for this verification link.', false);
    }

    fetch(`${cfg.url}/rest/v1/audit_logs`, {
      method: 'POST',
      headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify({
        user_id: updated.id,
        action: 'EMAIL_VERIFIED',
        entity_type: 'organizer_managed_accounts',
        entity_id: String(updated.id),
        details: { email: payload.email, role: updated.role },
      }),
    }).catch(() => {});

    return renderHtmlPage(
      'Email Verified!',
      `Your ${updated.role === 'scorer' ? 'Ground Scorer' : 'Tournament Organizer'} account (${payload.email}) is now active. You can now sign in on the CricketMitra App or Website.`,
      true
    );
  } catch (err: unknown) {
    return serverError('auth/verify-email GET', err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const email = String(body?.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, error: 'Valid email is required.' }, { status: 400 });
    }
    if (!resendRateOk(email)) {
      return NextResponse.json({ success: false, error: 'Too many verification requests. Please wait a few minutes.' }, { status: 429 });
    }
    const cfg = getSupabaseAdminConfig();
    if (!cfg) return NextResponse.json({ success: false, error: 'Service unavailable.' }, { status: 503 });

    const lookupRes = await fetch(
      `${cfg.url}/rest/v1/organizer_managed_accounts?username=ilike.${encodeURIComponent(email)}&archived_at=is.null&select=id,name,username,role,status,tournament_name&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (lookupRes.ok) {
      const rows = await lookupRes.json();
      const acc = Array.isArray(rows) ? rows[0] : null;
      if (acc && acc.status === 'pending_verification') {
        await sendAccountVerificationEmail({
          id: String(acc.id),
          name: String(acc.name || ''),
          email: String(acc.username),
          role: String(acc.role || 'organizer'),
          tournamentName: String(acc.tournament_name || ''),
        });
      }
    }
    return NextResponse.json({
      success: true,
      message: 'If this email has a pending account, a fresh verification link has been sent.',
    });
  } catch (err: unknown) {
    return serverError('auth/verify-email POST', err);
  }
}
