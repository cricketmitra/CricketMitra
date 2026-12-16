import { NextResponse } from 'next/server';
import { getServerSession } from '../../../../lib/serverSession';
import { adminHeaders, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../../lib/apiAuth';

export async function POST(req: Request) {
  try {
    const session = getServerSession(req);
    if (!session) {
      return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
    }
    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json({ success: false, error: 'Notification service unavailable' }, { status: 500 });
    }
    const body = await req.json().catch(() => null);
    const token = String(body?.token || '').trim();
    const platform = String(body?.platform || 'android').trim().slice(0, 20);
    if (!token || token.length < 20 || token.length > 4096) {
      return NextResponse.json({ success: false, error: 'Invalid device token' }, { status: 400 });
    }
    const res = await fetch(`${cfg.url}/rest/v1/user_devices?on_conflict=user_id,push_token`, {
      method: 'POST',
      headers: adminHeaders(cfg, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      }),
      body: JSON.stringify([
        {
          user_id: session.sub,
          push_token: token,
          device_platform: platform,
          last_seen_at: new Date().toISOString(),
        },
      ]),
    });
    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: await readSupabaseError(res, 'notifications/device') },
        { status: 502 }
      );
    }
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return serverError('notifications/device', err);
  }
}
