import { NextResponse } from 'next/server';
import { sendFcmPush } from '../../../../lib/fcmPush';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const title = String(body?.title || '').trim();
    const message = String(body?.body || '').trim();
    const topic = body?.topic ? String(body.topic) : 'all_users';
    const token = body?.token ? String(body.token) : undefined;

    if (!title || !message) {
      return NextResponse.json(
        { success: false, error: 'title and body are required' },
        { status: 400 }
      );
    }

    const result = await sendFcmPush({
      title,
      body: message,
      topic: token ? undefined : topic,
      token,
      data: typeof body?.data === 'object' && body.data ? body.data : undefined,
    });

    if (!result.ok) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 500 }
      );
    }
    return NextResponse.json({ success: true, messageId: result.id });
  } catch (e: any) {
    return NextResponse.json(
      { success: false, error: e?.message || 'Internal error' },
      { status: 500 }
    );
  }
}
