import { NextResponse } from 'next/server';
import { hashPasswordSha256, verifyPasswordHash } from '@cricketmitra/shared';
import { adminHeaders, authorizeRequest, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../../lib/apiAuth';

async function loadOwnAccount(cfg: { url: string; key: string }, id: string, username: string) {
  const res = await fetch(
    `${cfg.url}/rest/v1/organizer_managed_accounts?or=(id.eq.${encodeURIComponent(id)},username.ilike.${encodeURIComponent(username)})&select=id,name,username,phone,password,role,tournament_name,assigned_match,avatar_url,status&limit=1`,
    { headers: adminHeaders(cfg), cache: 'no-store' }
  );
  if (!res.ok) throw new Error(await readSupabaseError(res, 'accounts/profile lookup'));
  const rows = await res.json();
  return Array.isArray(rows) ? rows[0] : null;
}

export async function GET(req: Request) {
  try {
    const auth = await authorizeRequest(req);
    if ('response' in auth) return auth.response;
    const session = auth.session;
    const cfg = getSupabaseAdminConfig();
    if (!cfg) return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 500 });
    const row = await loadOwnAccount(cfg, session.sub, session.username);
    if (!row) {
      return NextResponse.json({
        success: true,
        user: { id: session.sub, username: session.username, name: session.username, role: session.role },
      });
    }
    if (['disabled', 'suspended', 'deactivated'].includes(String(row.status))) {
      return NextResponse.json({ success: false, error: 'Account is disabled' }, { status: 403 });
    }
    return NextResponse.json({
      success: true,
      user: {
        id: row.id,
        username: row.username,
        loginId: row.username,
        name: row.name,
        phone: row.phone || '',
        role: row.role,
        tournamentName: row.tournament_name || '',
        assignedMatch: row.assigned_match || '',
        avatarUrl: row.avatar_url || null,
      },
    });
  } catch (err: unknown) {
    return serverError('accounts/profile GET', err);
  }
}

export async function PATCH(req: Request) {
  try {
    const auth = await authorizeRequest(req);
    if ('response' in auth) return auth.response;
    const session = auth.session;
    const cfg = getSupabaseAdminConfig();
    if (!cfg) return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 500 });
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, error: 'Invalid JSON body' }, { status: 400 });
    }
    const name = body.name !== undefined ? String(body.name).trim().slice(0, 120) : undefined;
    const phone = body.phone !== undefined ? String(body.phone).trim().slice(0, 30) : undefined;
    const avatarUrl = body.avatarUrl !== undefined ? String(body.avatarUrl || '').trim().slice(0, 1000) : undefined;
    if (name !== undefined && !name) {
      return NextResponse.json({ success: false, error: 'Name cannot be empty' }, { status: 400 });
    }
    if (avatarUrl && !/^https?:\/\//i.test(avatarUrl)) {
      return NextResponse.json({ success: false, error: 'Invalid avatar URL' }, { status: 400 });
    }
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (name !== undefined) patch.name = name;
    if (phone !== undefined) patch.phone = phone;
    if (avatarUrl !== undefined) patch.avatar_url = avatarUrl || null;
    const existing = await loadOwnAccount(cfg, session.sub, session.username);
    if (!existing && session.role === 'admin') {
      return NextResponse.json({ success: true, data: { id: session.sub, name, phone, avatarUrl } });
    }
    const targetId = existing?.id || session.sub;
    const res = await fetch(
      `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(targetId)}`,
      {
        method: 'PATCH',
        headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify(patch),
      }
    );
    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: await readSupabaseError(res, 'accounts/profile PATCH') },
        { status: 502 }
      );
    }
    return NextResponse.json({ success: true, data: true });
  } catch (err: unknown) {
    return serverError('accounts/profile PATCH', err);
  }
}

export async function POST(req: Request) {
  try {
    const auth = await authorizeRequest(req);
    if ('response' in auth) return auth.response;
    const session = auth.session;
    const cfg = getSupabaseAdminConfig();
    if (!cfg) return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 500 });
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || body.action !== 'change_password') {
      return NextResponse.json({ success: false, error: 'Unsupported profile action' }, { status: 400 });
    }
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');
    if (newPassword.length < 8) {
      return NextResponse.json({ success: false, error: 'New password must be at least 8 characters.' }, { status: 400 });
    }
    if (session.role === 'admin') {
      return NextResponse.json({ success: false, error: 'Admin password is managed through server configuration.' }, { status: 400 });
    }
    const row = await loadOwnAccount(cfg, session.sub, session.username);
    if (!row) return NextResponse.json({ success: false, error: 'Account not found' }, { status: 404 });
    const ok = await verifyPasswordHash(currentPassword, String(row.password || ''));
    if (!ok) return NextResponse.json({ success: false, error: 'Current password is incorrect.' }, { status: 401 });
    const res = await fetch(
      `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(session.sub)}`,
      {
        method: 'PATCH',
        headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify({ password: await hashPasswordSha256(newPassword), updated_at: new Date().toISOString() }),
      }
    );
    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: await readSupabaseError(res, 'accounts/profile change_password') },
        { status: 502 }
      );
    }
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return serverError('accounts/profile POST', err);
  }
}
