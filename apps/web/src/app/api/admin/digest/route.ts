import { NextResponse } from 'next/server';
import { formatDateTimeDMY } from '@/lib/dateUtils';
import { getSupabaseAdminConfig, adminHeaders, isCronOrAdminVerified, serverError } from '@/lib/apiAuth';
import { getAdminNotificationEmail, getSiteUrl } from '@/lib/siteConfig';
import { sendEmailViaGoogleAppsScript } from '@/lib/notificationEngine';

export async function GET(req: Request) {
  return POST(req);
}

export async function POST(req: Request) {
  try {
    if (!(await isCronOrAdminVerified(req))) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json({ success: false, error: 'Supabase not configured' }, { status: 500 });
    }

    const headers = adminHeaders(cfg, { 'Content-Type': 'application/json' });

    const [tournamentsRes, matchesRes, regsRes, accountsRes] = await Promise.all([
      fetch(`${cfg.url}/rest/v1/tournaments?select=id,status&archived_at=is.null`, { headers, cache: 'no-store' }),
      fetch(`${cfg.url}/rest/v1/matches?select=id,status&archived_at=is.null`, { headers, cache: 'no-store' }),
      fetch(`${cfg.url}/rest/v1/tournament_registrations?select=id,payment_status&archived_at=is.null`, { headers, cache: 'no-store' }),
      fetch(`${cfg.url}/rest/v1/organizer_managed_accounts?select=id,status&archived_at=is.null`, { headers, cache: 'no-store' }),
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

    const tournamentCount = Array.isArray(tournaments) ? tournaments.length : 0;
    const matchCount = Array.isArray(matches) ? matches.length : 0;
    const accountCount = Array.isArray(accounts) ? accounts.length : 0;
    const mail = await sendEmailViaGoogleAppsScript({
      to: getAdminNotificationEmail(),
      subject: `CricketMitra Health Digest (${liveMatches} Live • ${pendingUtrs} Pending UTR)`,
      title: 'Daily Platform Health Digest',
      message: [
        `Generated on ${formatDateTimeDMY(new Date())}`,
        `Tournaments: ${tournamentCount}`,
        `Matches: ${matchCount} (${liveMatches} live)`,
        `Pending UTR verifications: ${pendingUtrs}`,
        `Official accounts: ${accountCount}`,
      ].join('\n\n'),
      matchUrl: `${getSiteUrl()}/download`,
    });
    if (!mail.success) {
      return NextResponse.json(
        { success: false, error: mail.error || 'Digest email dispatch failed' },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      summary: {
        tournaments: tournamentCount,
        matches: matchCount,
        liveMatches,
        pendingUtrs,
        accounts: accountCount,
      },
    });
  } catch (err: unknown) {
    return serverError('admin/digest', err);
  }
}
