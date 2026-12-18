import { NextRequest, NextResponse } from 'next/server';
import { getServerSession, SESSION_COOKIE_NAME, sessionCookieOptions } from '../../../../lib/serverSession';
import { getSupabaseAdminConfig, adminHeaders } from '../../../../lib/apiAuth';
import { normalizeRole } from '@cricketmitra/shared';

export async function GET(req: NextRequest) {
  const session = getServerSession(req);
  if (!session) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }

  let profile: Record<string, any> | null = null;
  const cfg = getSupabaseAdminConfig();
  if (!cfg) {
    return NextResponse.json(
      { success: false, authenticated: false, error: 'Session verification unavailable' },
      { status: 503 }
    );
  }
  let res: Response;
  try {
    res = await fetch(
      `${cfg.url}/rest/v1/organizer_managed_accounts?or=(id.eq.${encodeURIComponent(
        session.sub
      )},username.ilike.${encodeURIComponent(
        session.username
      )})&select=id,name,username,role,phone,tournament_name,assigned_match,avatar_url,status,archived_at&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
  } catch (err: unknown) {
    console.error('[auth/session] profile lookup failed', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { success: false, authenticated: false, error: 'Session verification unavailable' },
      { status: 503 }
    );
  }
  if (!res.ok) {
    console.error('[auth/session] profile lookup status', res.status);
    return NextResponse.json(
      { success: false, authenticated: false, error: 'Session verification unavailable' },
      { status: 503 }
    );
  }
  const rows = await res.json();
  const profileRow = Array.isArray(rows) && rows[0] ? (rows[0] as Record<string, any>) : null;
  if (!profileRow && session.role !== 'admin') {
    return NextResponse.json(
      { success: false, authenticated: false, error: 'Account not found. Please sign in again.' },
      { status: 401 }
    );
  }
  if (profileRow) {
    profile = profileRow;
    const status = String(profileRow.status || 'active').toLowerCase();
    if (['disabled', 'suspended', 'deactivated'].includes(status) || profileRow.archived_at) {
      return NextResponse.json(
        { success: false, authenticated: false, error: 'Account is disabled' },
        { status: 403 }
      );
    }
    const currentRole = normalizeRole(profileRow.role);
    if (currentRole && currentRole !== session.role) {
      return NextResponse.json(
        { success: false, authenticated: false, error: 'Account role changed. Please sign in again.' },
        { status: 401 }
      );
    }
  }

  const user = {
    id: session.sub,
    username: profile?.username || session.username,
    name: profile?.name || session.username,
    role: session.role,
    phone: profile?.phone || '',
    email: (profile?.username || session.username || '').includes('@') ? profile?.username || session.username : undefined,
    tournament_name: profile?.tournament_name || '',
    assigned_match: profile?.assigned_match || '',
    avatar_url: profile?.avatar_url || null,
  };

  return NextResponse.json({ success: true, authenticated: true, user }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.set(SESSION_COOKIE_NAME, '', { ...sessionCookieOptions(0), maxAge: 0 });
  return response;
}
