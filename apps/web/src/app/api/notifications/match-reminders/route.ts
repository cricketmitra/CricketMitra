import { NextResponse } from 'next/server';
import { sendEmailViaGoogleAppsScript } from '@/lib/notificationEngine';
import { getSupabaseAdminConfig, adminHeaders, isCronOrAdminVerified, serverError } from '@/lib/apiAuth';
import { getSiteUrl } from '@/lib/siteConfig';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_RECIPIENTS = 25;

function safeMatchUrl(raw: unknown): string {
  const value = String(raw || '').trim();
  return /^https?:\/\//i.test(value) ? value : `${getSiteUrl()}/matches`;
}

/**
 * Vercel Cron invokes GET. Automatic recipient resolution is deliberately not
 * guessed from public data: the scheduler must invoke the authenticated POST
 * with explicit recipients, or a server-side recipient resolver must be added.
 */
export async function GET(req: Request) {
  try {
    if (!(await isCronOrAdminVerified(req))) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json({ success: false, error: 'Supabase service role not configured' }, { status: 500 });
    }
    const nowIso = new Date().toISOString();
    const soonIso = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const res = await fetch(
      `${cfg.url}/rest/v1/matches?status=eq.scheduled&match_date=gte.${encodeURIComponent(
        nowIso
      )}&match_date=lte.${encodeURIComponent(soonIso)}&select=id&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: 'Could not check upcoming matches' },
        { status: 502 }
      );
    }
    const due = ((await res.json()) as unknown[]).length;
    if (due > 0) {
      return NextResponse.json(
        {
          success: false,
          due,
          error: 'Automatic reminder recipient resolution is not configured. Trigger authenticated POST with explicit recipients.',
        },
        { status: 501 }
      );
    }
    return NextResponse.json({ success: true, due: 0, sentCount: 0, total: 0 });
  } catch (err: unknown) {
    return serverError('notifications/match-reminders GET', err);
  }
}

export async function POST(req: Request) {
  try {
    if (!(await isCronOrAdminVerified(req))) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, error: 'Invalid JSON body' }, { status: 400 });
    }
    const recipients: string[] = Array.isArray(body?.recipients)
      ? (Array.from(
          new Set<string>(
            (body.recipients as unknown[])
              .filter((e: unknown): e is string => typeof e === 'string' && EMAIL_REGEX.test(e.trim()))
              .map((e: string) => e.trim().toLowerCase())
          )
        ) as string[]).slice(0, MAX_RECIPIENTS)
      : [];
    const matchTitle = String(body?.matchTitle || 'Upcoming CricketMitra Match').slice(0, 150);
    const venue = String(body?.venue || 'Local Ground').slice(0, 150);
    const startTime = String(body?.startTime || 'In 1 Hour').slice(0, 100);
    const matchUrl = safeMatchUrl(body?.matchUrl);

    if (recipients.length === 0) {
      return NextResponse.json({ success: false, error: 'At least one valid recipient email is required.' }, { status: 400 });
    }

    const results = await Promise.all(
      recipients.map((to) =>
        sendEmailViaGoogleAppsScript({
          to,
          subject: `Match Reminder: ${matchTitle} (${startTime})`,
          title: `Match Starting Soon: ${matchTitle}`,
          message: `Hello Captain / Scorer,\n\nYour match "${matchTitle}" at ${venue} is scheduled to begin (${startTime}).\n\nPlease ensure your Playing XI and toss readiness at the ground 30 minutes before start time.`,
          matchUrl,
          templateId: 'match_reminder',
          templateData: {
            name: 'Captain / Scorer',
            teamA: matchTitle,
            teamB: venue,
            matchDate: startTime,
          },
        })
      )
    );

    const sentCount = results.filter((r) => r.success).length;
    return NextResponse.json(
      { success: sentCount > 0, sentCount, total: recipients.length },
      { status: sentCount > 0 ? 200 : 502 }
    );
  } catch (err: unknown) {
    return serverError('notifications/match-reminders POST', err);
  }
}
