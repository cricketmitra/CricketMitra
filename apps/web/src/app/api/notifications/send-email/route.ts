import { APP_BASE_URL } from '../../../../lib/appUrl';
import { NextResponse } from 'next/server';
import { sendEmailViaGoogleAppsScript } from '../../../../lib/notificationEngine';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  try {
    const apiSecret = process.env.ADMIN_API_SECRET;
    if (apiSecret && request.headers.get('x-api-secret') !== apiSecret) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { to, subject, title, message, matchUrl } = body;

    if (!to || typeof to !== 'string' || !EMAIL_REGEX.test(to.trim())) {
      return NextResponse.json(
        { error: "A valid recipient email ('to') is required" },
        { status: 400 }
      );
    }

    const safeUrl =
      typeof matchUrl === 'string' && /^https?:\/\//i.test(matchUrl.trim())
        ? matchUrl.trim()
        : APP_BASE_URL;

    const result = await sendEmailViaGoogleAppsScript({
      to: to.trim(),
      subject: String(subject || 'CricketMitra Official Alert 🏏').slice(0, 200),
      title: String(title || 'CricketMitra Tournament Notice').slice(0, 200),
      message: String(message || 'Official tournament update from CricketMitra.').slice(0, 5000),
      matchUrl: safeUrl,
    });

    return NextResponse.json(
      {
        success: result.success,
        sender: 'cricketmitraofficial@gmail.com',
        recipient: to.trim(),
        error: result.error,
      },
      { status: result.success ? 200 : 502 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to dispatch notification' },
      { status: 500 }
    );
  }
}
