import { NextResponse } from 'next/server';
import { adminHeaders, authorizeRequest, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../../lib/apiAuth';
import { isPerBallNoiseEvent } from '../../../../lib/notificationEngine';

const DEFAULT_PREFERENCES = {
  email_notifications: true,
  whatsapp_notifications: false,
  notify_match_reminders: true,
  notify_results: true,
  notify_tournament_news: true,
  quiet_hours_start: null as number | null,
  quiet_hours_end: null as number | null,
  digest_enabled: false,
  push_notifications: true,
  timezone: 'Asia/Kolkata',
};

function validateQuietHour(raw: unknown): { ok: true; value: number | null } | { ok: false } {
  if (raw === null || raw === '' || raw === undefined) return { ok: true, value: null };
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 0 || num > 23) return { ok: false };
  return { ok: true, value: num };
}

export async function GET(req: Request) {
  try {
    const auth = await authorizeRequest(req);
    if ('response' in auth) return auth.response;
    const session = auth.session;
    const cfg = getSupabaseAdminConfig();
    if (!cfg) return NextResponse.json({ success: false, error: 'Notification service unavailable' }, { status: 500 });
    const res = await fetch(
      `${cfg.url}/rest/v1/user_preferences?user_id=eq.${encodeURIComponent(session.sub)}&select=*&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: await readSupabaseError(res, 'notifications/preferences GET') },
        { status: 502 }
      );
    }
    const rows = await res.json();
    const preferences = Array.isArray(rows) && rows[0] ? rows[0] : DEFAULT_PREFERENCES;
    return NextResponse.json({
      success: true,
      preferences,
      policy: { perBallEmailsDisabled: isPerBallNoiseEvent('ball_event') },
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    return serverError('notifications/preferences GET', err);
  }
}

export async function PATCH(req: Request) {
  try {
    const auth = await authorizeRequest(req);
    if ('response' in auth) return auth.response;
    const session = auth.session;
    const cfg = getSupabaseAdminConfig();
    if (!cfg) return NextResponse.json({ success: false, error: 'Notification service unavailable' }, { status: 500 });
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, error: 'Invalid JSON body' }, { status: 400 });
    }
    const b = body as Record<string, unknown>;
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };

    for (const key of [
      'email_notifications',
      'whatsapp_notifications',
      'notify_match_reminders',
      'notify_results',
      'notify_tournament_news',
      'digest_enabled',
      'push_notifications',
    ]) {
      if (key in b) {
        if (typeof b[key] !== 'boolean') {
          return NextResponse.json({ success: false, error: `${key} must be boolean` }, { status: 400 });
        }
        patch[key] = b[key];
      }
    }

    for (const key of ['quiet_hours_start', 'quiet_hours_end']) {
      if (key in b) {
        const validated = validateQuietHour(b[key]);
        if (!validated.ok) {
          return NextResponse.json({ success: false, error: `${key} must be 0-23 or null` }, { status: 400 });
        }
        patch[key] = validated.value;
      }
    }

    if ('timezone' in b) {
      const tz = String(b.timezone || '').trim();
      if (!tz || tz.length > 64 || !/^[A-Za-z0-9_+\-/]+$/.test(tz)) {
        return NextResponse.json({ success: false, error: 'Invalid timezone' }, { status: 400 });
      }
      patch.timezone = tz;
    }

    if ((patch.quiet_hours_start ?? null) !== null && (patch.quiet_hours_end ?? null) === null) {
      return NextResponse.json(
        { success: false, error: 'quiet_hours_end is required when quiet_hours_start is set' },
        { status: 400 }
      );
    }

    const upsertRes = await fetch(`${cfg.url}/rest/v1/user_preferences?on_conflict=user_id`, {
      method: 'POST',
      headers: adminHeaders(cfg, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=representation',
      }),
      body: JSON.stringify([{ user_id: session.sub, ...patch }]),
    });
    if (!upsertRes.ok) {
      return NextResponse.json(
        { success: false, error: await readSupabaseError(upsertRes, 'notifications/preferences PATCH') },
        { status: 502 }
      );
    }
    const rows = await upsertRes.json();
    const preferences = Array.isArray(rows) && rows[0] ? rows[0] : null;
    return NextResponse.json({ success: true, preferences });
  } catch (err: unknown) {
    return serverError('notifications/preferences PATCH', err);
  }
}
