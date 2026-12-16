import { NextResponse } from 'next/server';
import { adminHeaders, authorizeRequest, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../../lib/apiAuth';

export async function GET(req: Request) {
  try {
    const auth = await authorizeRequest(req, { roles: ['admin'] });
    if ('response' in auth) return auth.response;
    const session = auth.session;
    const cfg = getSupabaseAdminConfig();
    if (!cfg) return NextResponse.json({ success: false, error: 'Supabase service role not configured' }, { status: 500 });
    const res = await fetch(
      `${cfg.url}/rest/v1/platform_settings?key=eq.youtube_blocked_organizers&select=value&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!res.ok) return NextResponse.json({ success: false, error: await readSupabaseError(res, 'youtube/permissions GET') }, { status: 502 });
    const rows = await res.json();
    const blocked = Array.isArray(rows) && Array.isArray(rows[0]?.value?.blocked) ? rows[0].value.blocked : [];
    return NextResponse.json({ success: true, blocked });
  } catch (err: unknown) {
    return serverError('youtube/permissions GET', err);
  }
}

export async function POST(req: Request) {
  try {
    const auth = await authorizeRequest(req, { roles: ['admin'] });
    if ('response' in auth) return auth.response;
    const session = auth.session;
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, error: 'Invalid JSON body' }, { status: 400 });
    }
    const username = String(body?.username || '').trim().toLowerCase().slice(0, 160);
    const allowed = Boolean(body?.allowed);
    if (!username || !/^[a-z0-9@._+-]+$/.test(username)) {
      return NextResponse.json({ success: false, error: 'A valid username is required' }, { status: 400 });
    }
    const cfg = getSupabaseAdminConfig();
    if (!cfg) return NextResponse.json({ success: false, error: 'Supabase service role not configured' }, { status: 500 });

    const headers = adminHeaders(cfg, { 'Content-Type': 'application/json' });
    const res = await fetch(
      `${cfg.url}/rest/v1/platform_settings?key=eq.youtube_blocked_organizers&select=value&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!res.ok) return NextResponse.json({ success: false, error: await readSupabaseError(res, 'youtube/permissions read') }, { status: 502 });
    const rows = await res.json();
    const current: string[] = Array.isArray(rows) && Array.isArray(rows[0]?.value?.blocked)
      ? rows[0].value.blocked.map((x: unknown) => String(x).toLowerCase())
      : [];

    const next = allowed ? current.filter((x) => x !== username) : Array.from(new Set([...current, username]));

    const save = await fetch(`${cfg.url}/rest/v1/platform_settings?on_conflict=key`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([
        { key: 'youtube_blocked_organizers', value: { blocked: next, updated_at: new Date().toISOString() } },
      ]),
    });
    if (!save.ok) return NextResponse.json({ success: false, error: await readSupabaseError(save, 'youtube/permissions save') }, { status: 502 });
    try {
      await fetch(`${cfg.url}/rest/v1/audit_logs`, {
        method: 'POST',
        headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify({
          action: 'YOUTUBE_PERMISSION_CHANGED',
          entity_type: 'platform_settings',
          entity_id: 'youtube_blocked_organizers',
          details: { actor: session.username, role: session.role, username, allowed },
        }),
      });
    } catch (auditErr) {
      console.error('[youtube/permissions] audit failed', auditErr instanceof Error ? auditErr.message : 'unknown');
    }

    return NextResponse.json({ success: true, blocked: next });
  } catch (err: unknown) {
    return serverError('youtube/permissions POST', err);
  }
}
