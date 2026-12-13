import { NextResponse } from 'next/server';
import { verifyPasswordHash } from '../../../../shared/validation/passwordHash';
import { createServerSession } from '../../../../lib/serverSession';

const failedLoginMap = new Map<string, { count: number; blockedUntil: number }>();
const MAX_LOGIN_FAILS = 5;
const BLOCK_DURATION_MS = 5 * 60 * 1000;

function recordLoginFailure(id: string) {
  const curr = failedLoginMap.get(id) || { count: 0, blockedUntil: 0 };
  const nextCount = curr.count + 1;
  failedLoginMap.set(id, {
    count: nextCount,
    blockedUntil: nextCount >= MAX_LOGIN_FAILS ? Date.now() + BLOCK_DURATION_MS : 0,
  });
}

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url, key };
}

const ALLOWED_LOGIN_ROLES = new Set(['admin', 'organizer', 'host', 'team_manager', 'captain', 'scorer', 'player']);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const identifier = String(body?.identifier || '').trim().toLowerCase();
    const password = String(body?.password || '').trim();

    if (!identifier || !password) {
      return NextResponse.json(
        { success: false, message: 'Please provide both Email ID / Mobile Number and Password.' },
        { status: 400 }
      );
    }

    const cfg = getSupabaseConfig();
    if (!cfg) {
      return NextResponse.json(
        { success: false, notFound: true, message: 'Database not configured.' },
        { status: 404 }
      );
    }

    const safeId = identifier.replace(/[,()*%]/g, '');
    if (!safeId) {
      return NextResponse.json(
        { success: false, message: 'Invalid Email ID or Mobile Number format.' },
        { status: 400 }
      );
    }

    const headers = {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
    };

    const failState = failedLoginMap.get(safeId);
    if (failState && failState.blockedUntil > Date.now()) {
      const waitMin = Math.ceil((failState.blockedUntil - Date.now()) / 60000);
      fetch(`${cfg.url}/rest/v1/audit_logs`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'LOGIN_LOCKED_BRUTE_FORCE',
          entity_type: 'auth',
          entity_id: safeId.slice(0, 90),
          details: { actor: safeId, target: '5 failed password attempts', platform: 'web' },
        }),
      }).catch(() => {});
      return NextResponse.json(
        { success: false, message: `Too many failed attempts. Try again in ${waitMin} min(s) or use Email & OTP.` },
        { status: 429 }
      );
    }

    // 1. Check organizer_managed_accounts on server (never return password hash to client)
    const digits = identifier.replace(/\D/g, '');
    const phoneFilter = digits.length >= 10 ? digits.slice(-10) : safeId;
    const managedRes = await fetch(
      `${cfg.url}/rest/v1/organizer_managed_accounts?or=(username.ilike.${encodeURIComponent(
        safeId
      )},phone.ilike.*${encodeURIComponent(phoneFilter)}*)&select=id,organizer_name,tournament_name,role,name,username,password,phone,assigned_match,status&limit=1`,
      { headers, cache: 'no-store' }
    );

    if (managedRes.ok) {
      const rows = await managedRes.json();
      const acc = Array.isArray(rows) ? rows[0] : null;
      if (acc) {
        if (acc.status === 'suspended' || acc.status === 'disabled' || acc.status === 'deactivated') {
          return NextResponse.json(
            { success: false, message: 'This account is currently disabled.' },
            { status: 403 }
          );
        }
        const passOk = await verifyPasswordHash(password, acc.password || '');
        if (!passOk) {
          recordLoginFailure(safeId);
          return NextResponse.json(
            { success: false, message: 'Invalid credentials. Please check your Email ID / Mobile Number and Password.' },
            { status: 401 }
          );
        }
        const accRole = String(acc.role || '').trim().toLowerCase();
        if (!ALLOWED_LOGIN_ROLES.has(accRole)) {
          return NextResponse.json(
            { success: false, message: 'Only Admin, Organizer, Team Captain, and Scorer accounts can log in.' },
            { status: 403 }
          );
        }
        failedLoginMap.delete(safeId);
        fetch(`${cfg.url}/rest/v1/audit_logs`, {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'USER_LOGIN',
            entity_type: 'auth',
            entity_id: String(acc.username || safeId).slice(0, 90),
            details: { actor: acc.username, role: acc.role, target: 'Signed In', platform: 'web' },
          }),
        }).catch(() => {});
        const sessionToken = createServerSession({ id: acc.id, username: acc.username, role: acc.role });
        const response = NextResponse.json({
          success: true,
          sessionToken,
          user: {
            id: acc.id,
            username: acc.username,
            name: acc.name,
            role: acc.role,
            phone: acc.phone || '',
            email: acc.username?.includes('@') ? acc.username : undefined,
            tournament_name: acc.tournament_name || '',
            assigned_match: acc.assigned_match || '',
            avatar_url: acc.avatar_url || undefined,
          },
        });
        response.cookies.set('cricketmitra_session', sessionToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          path: '/',
          maxAge: 12 * 60 * 60,
        });
        return response;
      }
    }

    // 2. Check users table on server
    const usersRes = await fetch(
      `${cfg.url}/rest/v1/users?or=(email.ilike.${encodeURIComponent(
        safeId
      )},phone.ilike.*${encodeURIComponent(safeId)}*)&select=id,name,email,phone,role,password_hash&limit=1`,
      { headers, cache: 'no-store' }
    );

    if (usersRes.ok) {
      const userRows = await usersRes.json();
      const u = Array.isArray(userRows) ? userRows[0] : null;
      if (u && u.password_hash) {
        const passOk = await verifyPasswordHash(password, u.password_hash);
        if (!passOk) {
          return NextResponse.json(
            { success: false, message: 'Invalid credentials. Please check your Email ID / Mobile Number and Password.' },
            { status: 401 }
          );
        }
        const uRole = String(u.role || '').trim().toLowerCase();
        if (!ALLOWED_LOGIN_ROLES.has(uRole)) {
          return NextResponse.json(
            { success: false, message: 'Only Admin, Organizer, Team Captain, and Scorer accounts can log in.' },
            { status: 403 }
          );
        }
        const sessionToken = createServerSession({ id: u.id, username: u.email || u.phone || safeId, role: u.role });
        const response = NextResponse.json({
          success: true,
          sessionToken,
          user: {
            id: u.id,
            username: u.email || u.phone || safeId,
            name: u.name || safeId,
            role: u.role,
            phone: u.phone || '',
            email: u.email || undefined,
            tournament_name: '',
            assigned_match: '',
          },
        });
        response.cookies.set('cricketmitra_session', sessionToken, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          path: '/',
          maxAge: 12 * 60 * 60,
        });
        return response;
      }
    }

    return NextResponse.json(
      { success: false, notFound: true, message: 'Invalid credentials. Please check your Login ID and Password.' },
      { status: 401 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Authentication error.' },
      { status: 500 }
    );
  }
}
