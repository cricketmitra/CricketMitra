import { NextResponse } from 'next/server';
import { sendFcmPush } from '../../../../lib/fcmPush';
import { isAdminOrServerSecretVerified, serverError } from '../../../../lib/apiAuth';

export async function POST(req: Request) {
  try {
    if (!(await isAdminOrServerSecretVerified(req))) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, error: 'Invalid JSON body' }, { status: 400 });
    }
    const title = String(body?.title || '').trim().slice(0, 150);
    const message = String(body?.body || '').trim().slice(0, 1000);
    const topic = body?.topic ? String(body.topic).trim().slice(0, 100) : 'all_users';
    const token = body?.token ? String(body.token).trim().slice(0, 512) : undefined;

    if (!title || !message) {
      return NextResponse.json({ success: false, error: 'title and body are required' }, { status: 400 });
    }
    if (!/^[A-Za-z0-9_.-]+$/.test(topic) && !token) {
      return NextResponse.json({ success: false, error: 'Invalid topic name' }, { status: 400 });
    }

    const result = await sendFcmPush({
      title,
      body: message,
      topic: token ? undefined : topic,
      token,
      data: typeof body?.data === 'object' && body.data ? body.data : undefined,
    });

    if (!result.ok) {
      return NextResponse.json({ success: false, error: result.error || 'Push send failed' }, { status: 502 });
    }
    return NextResponse.json({ success: true, messageId: result.id });
  } catch (err: unknown) {
    return serverError('notifications/push', err);
  }
}
