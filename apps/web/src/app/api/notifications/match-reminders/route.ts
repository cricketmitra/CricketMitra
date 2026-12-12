import { APP_BASE_URL } from '../../../../lib/appUrl';
import { NextResponse } from 'next/server';
import { sendEmailViaGoogleAppsScript } from '@/lib/notificationEngine';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_RECIPIENTS = 25;

export async function POST(req: Request) {
  try {
    const apiSecret = process.env.ADMIN_API_SECRET;
    if (apiSecret && req.headers.get('x-api-secret') !== apiSecret) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const recipients: string[] = Array.isArray(body?.recipients)
      ? body.recipients
          .filter((e: unknown): e is string => typeof e === 'string' && EMAIL_REGEX.test(e.trim()))
          .map((e: string) => e.trim())
          .slice(0, MAX_RECIPIENTS)
      : [];
    const matchTitle = String(body?.matchTitle || 'Upcoming CricketMitra Match').slice(0, 150);
    const venue = String(body?.venue || 'Local Ground').slice(0, 150);
    const startTime = String(body?.startTime || 'In 1 Hour').slice(0, 100);
    const rawUrl = String(body?.matchUrl || '${APP_BASE_URL}/matches');
    const matchUrl = /^https?:\/\//i.test(rawUrl.trim())
      ? rawUrl.trim()
      : '${APP_BASE_URL}/matches';

    if (recipients.length === 0) {
      return NextResponse.json(
        { success: false, error: 'At least one valid recipient email is required.' },
        { status: 400 }
      );
    }

    const results = await Promise.all(
      recipients.map((to) =>
        sendEmailViaGoogleAppsScript({
          to,
          subject: `Match Reminder: ${matchTitle} (${startTime})`,
          title: `Match Starting Soon: ${matchTitle}`,
          message: `Hello Captain / Scorer,\n\nYour match "${matchTitle}" at ${venue} is scheduled to begin (${startTime}).\n\nPlease ensure your Playing XI and toss readiness at the ground 30 minutes before start time.`,
          matchUrl,
        })
      )
    );

    const sentCount = results.filter((r) => r.success).length;
    return NextResponse.json({
      success: sentCount > 0,
      sentCount,
      total: recipients.length,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Reminder dispatch failed' },
      { status: 500 }
    );
  }
}
