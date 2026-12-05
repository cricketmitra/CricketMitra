import { NextResponse } from 'next/server';
import { sendEmailViaGoogleAppsScript } from '@/lib/notificationEngine';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const recipients: string[] = Array.isArray(body?.recipients)
      ? body.recipients.filter((e: unknown) => typeof e === 'string' && e.includes('@'))
      : [];
    const matchTitle = String(body?.matchTitle || 'Upcoming CricketMitra Match');
    const venue = String(body?.venue || 'Local Ground');
    const startTime = String(body?.startTime || 'In 1 Hour');
    const matchUrl = String(body?.matchUrl || 'https://cricketmitra.live/matches');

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
