import { NextResponse } from 'next/server';
import { formatDateTimeDMY } from '@/lib/dateUtils';

function getSupabaseAdminConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url, key };
}

export async function GET() {
  return POST();
}

export async function POST() {
  try {
    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json({ success: false, error: 'Supabase not configured' }, { status: 500 });
    }

    const headers = {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
    };

    const [tournamentsRes, matchesRes, regsRes, accountsRes] = await Promise.all([
      fetch(`${cfg.url}/rest/v1/tournaments?select=id,status`, { headers, cache: 'no-store' }),
      fetch(`${cfg.url}/rest/v1/matches?select=id,status`, { headers, cache: 'no-store' }),
      fetch(`${cfg.url}/rest/v1/tournament_registrations?select=id,payment_status`, { headers, cache: 'no-store' }),
      fetch(`${cfg.url}/rest/v1/organizer_managed_accounts?select=id,status`, { headers, cache: 'no-store' }),
    ]);

    const tournaments = tournamentsRes.ok ? await tournamentsRes.json() : [];
    const matches = matchesRes.ok ? await matchesRes.json() : [];
    const regs = regsRes.ok ? await regsRes.json() : [];
    const accounts = accountsRes.ok ? await accountsRes.json() : [];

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
        to: 'cricketmitraofficial@gmail.com',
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
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Digest failed' }, { status: 500 });
  }
}
