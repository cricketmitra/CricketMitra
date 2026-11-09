import { NextResponse } from 'next/server';
import { sendEmailViaGoogleAppsScript } from '../../../../lib/notificationEngine';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { to, subject, title, message, matchUrl } = body;

    if (!to) {
      return NextResponse.json(
        { error: "Recipient email ('to') is required" },
        { status: 400 }
      );
    }

    const result = await sendEmailViaGoogleAppsScript({
      to,
      subject: subject || 'CricketMitra Official Alert 🏏',
      title: title || 'CricketMitra Tournament Notice',
      message: message || 'Official tournament update from CricketMitra.',
      matchUrl: matchUrl || 'https://cricketmitra.live',
    });

    return NextResponse.json({
      success: result.success,
      sender: 'cricketmitraofficial@gmail.com',
      recipient: to,
      error: result.error,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Failed to dispatch notification' },
      { status: 500 }
    );
  }
}
