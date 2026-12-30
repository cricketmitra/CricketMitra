import { NextRequest, NextResponse } from 'next/server';
import { createServerSession, getServerSession, SESSION_COOKIE_NAME, sessionCookieOptions } from '../../../../lib/serverSession';
import { adminHeaders, fetchActiveAccountState, getSupabaseAdminConfig } from '../../../../lib/apiAuth';

export async function GET(req: NextRequest) {
  const session = getServerSession(req);
  if (!session) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }

  const cfg = getSupabaseAdminConfig();
  if (!cfg) {
    return NextResponse.json(
      { success: false, authenticated: false, error: 'Session verification unavailable' },
      { status: 503 }
    );
  }

  // Fail closed for every role (including admin): the account must still exist
  // and be active with the same role in the database.
  const state = await fetchActiveAccountState(cfg, session);
  if (!state.ok) {
    return NextResponse.json(
      { success: false, authenticated: false, error: state.error },
      { status: state.status }
    );
  }

  let profile: Record<string, any> | null = null;
  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(
        session.sub
      )}&select=id,name,username,role,phone,tournament_name,assigned_match,avatar_url,status,archived_at&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!res.ok) {
      console.error('[auth/session] profile lookup status', res.status);
      return NextResponse.json(
        { success: false, authenticated: false, error: 'Session verification unavailable' },
        { status: 503 }
      );
    }
    const rows = await res.json();
    const managedRow = Array.isArray(rows) && rows[0] ? (rows[0] as Record<string, any>) : null;
    if (managedRow) {
      profile = managedRow;
    } else {
      const profileRes = await fetch(
        `${cfg.url}/rest/v1/profiles?id=eq.${encodeURIComponent(
          session.sub
        )}&select=full_name,email,phone,avatar_url&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!profileRes.ok) {
        console.error('[auth/session] fallback profile lookup status', profileRes.status);
        return NextResponse.json(
          { success: false, authenticated: false, error: 'Session verification unavailable' },
          { status: 503 }
        );
      }
      const profileRows = await profileRes.json();
      const profileRow = Array.isArray(profileRows) && profileRows[0] ? profileRows[0] : null;
      if (profileRow) {
        profile = {
          name: profileRow.full_name || session.username,
          username: profileRow.email || profileRow.phone || session.username,
          phone: profileRow.phone || '',
          avatar_url: profileRow.avatar_url || null,
        };
      }
    }
  } catch (err: unknown) {
    console.error('[auth/session] profile lookup failed', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      { success: false, authenticated: false, error: 'Session verification unavailable' },
      { status: 503 }
    );
  }

  const username = profile?.username || session.username;
  const user = {
    id: session.sub,
    username,
    name: profile?.name || username,
    role: state.account.role,
    phone: profile?.phone || '',
    email: username?.includes('@') ? username : undefined,
    tournament_name: profile?.tournament_name || '',
    assigned_match: profile?.assigned_match || '',
    avatar_url: profile?.avatar_url || null,
  };

  // Sliding refresh: active users automatically receive a fresh 30-day session.
  const refreshedToken = createServerSession({ id: session.sub, username, role: state.account.role });
  const response = NextResponse.json(
    { success: true, authenticated: true, sessionToken: refreshedToken, user },
    { headers: { 'Cache-Control': 'no-store' } }
  );
  response.cookies.set(SESSION_COOKIE_NAME, refreshedToken, sessionCookieOptions());
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ success: true });
  response.cookies.set(SESSION_COOKIE_NAME, '', { ...sessionCookieOptions(0), maxAge: 0 });
  return response;
}
