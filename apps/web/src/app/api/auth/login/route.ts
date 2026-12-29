import { NextResponse } from 'next/server';
import { hashPasswordSha256, verifyPasswordHash } from '../../../../shared/validation/passwordHash';
import { normalizeRole, isAllowedLoginRole } from '@cricketmitra/shared';
import {
  createServerSession,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from '../../../../lib/serverSession';
import { adminHeaders, getSupabaseAdminConfig, serverError } from '../../../../lib/apiAuth';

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

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, message: 'Invalid request body.' }, { status: 400 });
    }
    const identifier = String(body?.identifier || '').trim().toLowerCase();
    const password = String(body?.password || '');
    const invalid = NextResponse.json(
      { success: false, message: 'Invalid credentials. Please check your Login ID and Password.' },
      { status: 401 }
    );

    if (!identifier || !password) {
      return NextResponse.json(
        { success: false, message: 'Please provide both Email ID / Mobile Number and Password.' },
        { status: 400 }
      );
    }

    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      console.error('[auth/login] Supabase service role configuration missing');
      return NextResponse.json({ success: false, message: 'Authentication service unavailable.' }, { status: 503 });
    }

    const safeId = identifier.replace(/[,()*%\\]/g, '');
    if (!safeId) {
      return NextResponse.json({ success: false, message: 'Invalid Login ID format.' }, { status: 400 });
    }

    const headers = adminHeaders(cfg, { 'Content-Type': 'application/json' });

    const failState = failedLoginMap.get(safeId);
    if (failState && failState.blockedUntil > Date.now()) {
      const waitMin = Math.ceil((failState.blockedUntil - Date.now()) / 60000);
      fetch(`${cfg.url}/rest/v1/audit_logs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'LOGIN_LOCKED_BRUTE_FORCE',
          entity_type: 'auth',
          entity_id: safeId.slice(0, 90),
          details: { actor: safeId, target: '5 failed password attempts', platform: 'web' },
        }),
      })
        .then((auditRes) => {
          if (!auditRes.ok) console.error('[auth/login] lockout audit failed', auditRes.status);
        })
        .catch((auditErr) => console.error('[auth/login] lockout audit failed', auditErr instanceof Error ? auditErr.message : 'unknown'));
      return NextResponse.json(
        { success: false, message: `Too many failed attempts. Try again in ${waitMin} min(s).` },
        { status: 429 }
      );
    }

    const isEmail = safeId.includes('@');
    const digits = identifier.replace(/\D/g, '');
    const phoneFilter = digits.length >= 10 ? digits.slice(-10) : '';
    const managedQuery = isEmail
      ? `username=ilike.${encodeURIComponent(safeId)}`
      : phoneFilter
      ? `or=(username.ilike.${encodeURIComponent(safeId)},phone.ilike.*${encodeURIComponent(phoneFilter)}*)`
      : `username=ilike.${encodeURIComponent(safeId)}`;
    const managedRes = await fetch(
      `${cfg.url}/rest/v1/organizer_managed_accounts?${managedQuery}&archived_at=is.null&select=id,organizer_name,tournament_name,role,name,username,password,phone,assigned_match,avatar_url,status&limit=5`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );

    if (managedRes.ok) {
      const rows = (await managedRes.json()) as any[];
      const candidates = Array.isArray(rows) ? rows : [];
      if (candidates.length > 0) {
        let acc: any = null;
        let sawDisabled = false;
        let sawPendingVerify = false;
        for (const row of candidates) {
          const rowUsername = String(row.username || '').toLowerCase().trim();
          const rowPhoneDigits = String(row.phone || '').replace(/\D/g, '');
          const matched = isEmail
            ? rowUsername === safeId
            : rowUsername === safeId || (phoneFilter && rowPhoneDigits.endsWith(phoneFilter));
          if (!matched) continue;
          if (row.status === 'pending_verification') {
            sawPendingVerify = true;
            continue;
          }
          if (row.status === 'suspended' || row.status === 'disabled' || row.status === 'deactivated') {
            sawDisabled = true;
            continue;
          }
          if (await verifyPasswordHash(password, row.password || '')) {
            acc = row;
            break;
          }
        }
        if (!acc) {
          if (sawPendingVerify && !sawDisabled) {
            return NextResponse.json(
              {
                success: false,
                requiresVerification: true,
                message: 'Please verify your email address first using the 6-digit OTP sent to your email.',
              },
              { status: 403 }
            );
          }
          if (sawDisabled && candidates.length === 1) {
            return NextResponse.json({ success: false, message: 'This account is currently disabled.' }, { status: 403 });
          }
          recordLoginFailure(safeId);
          return invalid;
        }
        // Seamlessly upgrade legacy unsalted sha256: hashes to salted pbkdf2-sha256 on successful login.
        if (typeof acc.password === 'string' && acc.password.startsWith('sha256:')) {
          hashPasswordSha256(password)
            .then((upgraded) =>
              fetch(`${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(acc.id)}`, {
                method: 'PATCH',
                headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
                body: JSON.stringify({ password: upgraded, updated_at: new Date().toISOString() }),
              })
            )
            .catch(() => {});
        }
        const canonicalRole = normalizeRole(acc.role);
        if (!isAllowedLoginRole(canonicalRole)) {
          return NextResponse.json({ success: false, message: 'This account role cannot sign in.' }, { status: 403 });
        }
        failedLoginMap.delete(safeId);
        const sessionToken = createServerSession({ id: acc.id, username: acc.username, role: canonicalRole });
        fetch(`${cfg.url}/rest/v1/audit_logs`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            action: 'USER_LOGIN',
            entity_type: 'auth',
            entity_id: String(acc.username || safeId).slice(0, 90),
            details: { actor: acc.username, role: canonicalRole, target: 'Signed In', platform: 'web' },
          }),
        })
          .then((auditRes) => {
            if (!auditRes.ok) console.error('[auth/login] login audit failed', auditRes.status);
          })
          .catch((auditErr) => console.error('[auth/login] login audit failed', auditErr instanceof Error ? auditErr.message : 'unknown'));
        const response = NextResponse.json({
          success: true,
          sessionToken,
          user: {
            id: acc.id,
            username: acc.username,
            name: acc.name,
            role: canonicalRole,
            phone: acc.phone || '',
            email: String(acc.username || '').includes('@') ? acc.username : undefined,
            tournament_name: acc.tournament_name || '',
            assigned_match: acc.assigned_match || '',
            avatar_url: acc.avatar_url || undefined,
          },
        });
        response.cookies.set(SESSION_COOKIE_NAME, sessionToken, sessionCookieOptions());
        return response;
      }
    } else {
      console.error('[auth/login] managed account lookup failed', managedRes.status);
    }

    const userFilter = phoneFilter
      ? `or=(email.eq.${encodeURIComponent(safeId)},phone.ilike.*${encodeURIComponent(phoneFilter)}*)`
      : `email=eq.${encodeURIComponent(safeId)}`;
    const usersRes = await fetch(
      `${cfg.url}/rest/v1/users?${userFilter}&select=id,name,email,phone,role,password_hash&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );

    if (usersRes.ok) {
      const userRows = await usersRes.json();
      const u = Array.isArray(userRows) ? userRows[0] : null;
      if (u && u.password_hash) {
        const passOk = await verifyPasswordHash(password, u.password_hash);
        if (!passOk) {
          recordLoginFailure(safeId);
          return invalid;
        }
        const canonicalRole = normalizeRole(u.role);
        if (!isAllowedLoginRole(canonicalRole)) {
          return NextResponse.json({ success: false, message: 'This account role cannot sign in.' }, { status: 403 });
        }
        failedLoginMap.delete(safeId);
        const sessionToken = createServerSession({ id: u.id, username: u.email || u.phone || safeId, role: canonicalRole });
        const response = NextResponse.json({
          success: true,
          sessionToken,
          user: {
            id: u.id,
            username: u.email || u.phone || safeId,
            name: u.name || safeId,
            role: canonicalRole,
            phone: u.phone || '',
            email: u.email || undefined,
            tournament_name: '',
            assigned_match: '',
          },
        });
        response.cookies.set(SESSION_COOKIE_NAME, sessionToken, sessionCookieOptions());
        return response;
      }
    }

    return invalid;
  } catch (err: unknown) {
    return serverError('auth/login', err);
  }
}
