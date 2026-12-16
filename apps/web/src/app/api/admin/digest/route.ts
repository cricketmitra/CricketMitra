import { NextResponse } from 'next/server';
import { formatDateTimeDMY } from '@/lib/dateUtils';
import { getSupabaseAdminConfig, adminHeaders, isCronOrAdmin, serverError } from '@/lib/apiAuth';
import { getAdminNotificationEmail } from '@/lib/siteConfig';

export async function GET(req: Request) {
  return POST(req);
}

export async function POST(req: Request) {
  try {
    if (!isCronOrAdmin(req)) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json({ success: false, error: 'Supabase not configured' }, { status: 500 });
    }

    const headers = adminHeaders(cfg, { 'Content-Type': 'application/json' });

    const [tournamentsRes, matchesRes, regsRes, accountsRes] = await Promise.all([
      fetch(`${cfg.url}/rest/v1/tournaments?select=id,status`, { headers, cache: 'no-store' }),
      fetch(`${cfg.url}/rest/v1/matches?select=id,status`, { headers, cache: 'no-store' }),
      fetch(`${cfg.url}/rest/v1/tournament_registrations?select=id,payment_status`, { headers, cache: 'no-store' }),
      fetch(`${cfg.url}/rest/v1/organizer_managed_accounts?select=id,status`, { headers, cache: 'no-store' }),
    ]);

    const failedSources = [
      ['tournaments', tournamentsRes],
      ['matches', matchesRes],
      ['tournament_registrations', regsRes],
      ['organizer_managed_accounts', accountsRes],
    ]
      .filter(([, res]) => !(res as Response).ok)
      .map(([name, res]) => `${name} HTTP ${(res as Response).status}`);
    if (failedSources.length > 0) {
      return NextResponse.json(
        { success: false, error: 'Could not load all digest metrics', failedSources },
        { status: 502 }
      );
    }
    const tournaments = await tournamentsRes.json();
    const matches = await matchesRes.json();
    const regs = await regsRes.json();
    const accounts = await accountsRes.json();

    const liveMatches = Array.isArray(matches) ? matches.filter((m: any) => m.status === 'in_progress').length : 0;
    const pendingUtrs = Array.isArray(regs) ? regs.filter((r: any) => r.payment_status === 'pending').length : 0;

    const scriptUrl = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL;
    const scriptSecret = process.env.GOOGLE_APPS_SCRIPT_SECRET;
    if (!scriptUrl || !scriptSecret) {
      return NextResponse.json({
        success: false,
        error: 'Script.new webhook credentials missing.',
      }, { status: 500 });
    }

    const html = `<div style="font-family:sans-serif;padding:20px;color:#0f172a">
      <h2 style="color:#102D24">CricketMitra Daily Platform Health Digest</h2>
      <p>Generated on ${formatDateTimeDMY(new Date())}</p>
      <ul>
        <li><strong>Total Tournaments:</strong> ${Array.isArray(tournaments) ? tournaments.length : 0}</li>
        <li><strong>Total Matches:</strong> ${Array.isArray(matches) ? matches.length : 0} (${liveMatches} Live)</li>
        <li><strong>Pending UTR Verifications:</strong> ${pendingUtrs}</li>
        <li><strong>Official Accounts:</strong> ${Array.isArray(accounts) ? accounts.length : 0}</li>
      </ul>
    </div>`;

    const mailRes = await fetch(scriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: scriptSecret,
        action: 'send_email',
        to: getAdminNotificationEmail(),
        subject: `CricketMitra Health Digest (${liveMatches} Live • ${pendingUtrs} Pending UTR)`,
        html,
      }),
    });

    if (!mailRes.ok) {
      return NextResponse.json({ success: false, error: 'Script.new email dispatch failed' }, { status: 502 });
    }

    return NextResponse.json({
      success: true,
      summary: {
        tournaments: Array.isArray(tournaments) ? tournaments.length : 0,
        matches: Array.isArray(matches) ? matches.length : 0,
        liveMatches,
        pendingUtrs,
        accounts: Array.isArray(accounts) ? accounts.length : 0,
      },
    });
  } catch (err: unknown) {
    return serverError('admin/digest', err);
  }
}
