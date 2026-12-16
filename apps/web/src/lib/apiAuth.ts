import { timingSafeEqual } from 'node:crypto';
import { getServerSession, ServerSession } from './serverSession';
import { hasPermission, normalizeRole, Permission } from '@cricketmitra/shared';

export interface SupabaseAdminConfig {
  url: string;
  key: string;
}

/**
 * Server-only Supabase service-role configuration.
 * Never falls back to the public anon key: privileged API routes must not use
 * anon credentials to bypass RLS.
 */
export function getSupabaseAdminConfig(): SupabaseAdminConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || (anon && key === anon)) return null;
  return { url, key };
}

export function adminHeaders(cfg: SupabaseAdminConfig, extra: Record<string, string> = {}): Record<string, string> {
  return {
    apikey: cfg.key,
    Authorization: `Bearer ${cfg.key}`,
    ...extra,
  };
}

function constantTimeEquals(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

function extractSecret(req: Request): string {
  const xApi = req.headers.get('x-api-secret') || '';
  if (xApi) return xApi;
  const xCron = req.headers.get('x-cron-secret') || '';
  if (xCron) return xCron;
  const auth = req.headers.get('authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  return '';
}

/** Validates a presented API/cron secret against the configured server secret. */
export function hasValidServerSecret(req: Request, secretEnvNames: string[] = ['ADMIN_API_SECRET']): boolean {
  const presented = extractSecret(req);
  if (!presented) return false;
  for (const name of secretEnvNames) {
    const configured = process.env[name];
    if (configured && configured.length >= 16 && constantTimeEquals(presented, configured)) {
      return true;
    }
  }
  return false;
}

export function requireRoles(
  req: Request,
  roles: string[]
): { session: ServerSession } | { response: Response } {
  const session = getServerSession(req);
  if (!session) {
    return {
      response: Response.json({ success: false, error: 'Authentication required' }, { status: 401 }),
    };
  }
  if (!roles.includes(session.role)) {
    return {
      response: Response.json({ success: false, error: 'Insufficient permissions' }, { status: 403 }),
    };
  }
  return { session };
}

export function requireAdmin(req: Request): { session: ServerSession } | { response: Response } {
  return requireRoles(req, ['admin']);
}

export function isAdminOrServerSecret(
  req: Request,
  secretEnvNames: string[] = ['ADMIN_API_SECRET']
): boolean {
  const session = getServerSession(req);
  if (session && session.role === 'admin') return true;
  return hasValidServerSecret(req, secretEnvNames);
}

export function isCronOrAdmin(req: Request): boolean {
  const session = getServerSession(req);
  if (session && session.role === 'admin') return true;
  return hasValidServerSecret(req, ['CRON_SECRET', 'ADMIN_API_SECRET']);
}

export function serverError(context: string, error: unknown): Response {
  console.error(`[${context}]`, error instanceof Error ? error.message : 'Unexpected error');
  return Response.json({ success: false, error: 'Internal server error' }, { status: 500 });
}

export async function readSupabaseError(res: Response, context: string): Promise<string> {
  let detail = '';
  try {
    detail = (await res.text()).slice(0, 500);
  } catch {
    // ignore body parse error
  }
  console.error(`[${context}] upstream status ${res.status}`, detail);
  return res.status === 404 ? 'Resource not found' : 'Upstream service request failed';
}


export interface ActiveAccountState {
  id: string;
  role: string;
  status: string;
  username?: string;
}

/**
 * Re-checks the live account row on privileged API requests so role changes
 * and suspensions take effect immediately rather than waiting for JWT expiry.
 */
export async function fetchActiveAccountState(
  cfg: SupabaseAdminConfig,
  session: ServerSession
): Promise<{ ok: true; account: ActiveAccountState } | { ok: false; status: number; error: string }> {
  if (normalizeRole(session.role) === 'admin') {
    return {
      ok: true,
      account: { id: String(session.sub), role: 'admin', status: 'active', username: session.username },
    };
  }
  try {
    const managedRes = await fetch(
      `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(
        session.sub
      )}&select=id,username,role,status&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!managedRes.ok) {
      console.error('[apiAuth] managed account verification failed', managedRes.status);
      return { ok: false, status: 503, error: 'Session verification unavailable' };
    }
    const managedRows = await managedRes.json();
    const managed = Array.isArray(managedRows) ? managedRows[0] : null;
    if (managed) {
      const status = String(managed.status || 'active').trim().toLowerCase();
      if (['suspended', 'disabled', 'deactivated', 'blocked'].includes(status)) {
        return { ok: false, status: 403, error: 'Account is disabled or suspended' };
      }
      if (normalizeRole(managed.role) !== normalizeRole(session.role)) {
        return { ok: false, status: 401, error: 'Account role changed. Please sign in again.' };
      }
      return {
        ok: true,
        account: {
          id: String(managed.id),
          role: normalizeRole(managed.role),
          status,
          username: managed.username ? String(managed.username) : undefined,
        },
      };
    }

    const profileRes = await fetch(
      `${cfg.url}/rest/v1/profiles?id=eq.${encodeURIComponent(session.sub)}&select=id,role&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!profileRes.ok) {
      console.error('[apiAuth] profile verification failed', profileRes.status);
      return { ok: false, status: 503, error: 'Session verification unavailable' };
    }
    const profileRows = await profileRes.json();
    const profile = Array.isArray(profileRows) ? profileRows[0] : null;
    if (!profile) {
      return { ok: false, status: 401, error: 'Account not found. Please sign in again.' };
    }
    if (normalizeRole(profile.role) !== normalizeRole(session.role)) {
      return { ok: false, status: 401, error: 'Account role changed. Please sign in again.' };
    }
    return {
      ok: true,
      account: { id: String(profile.id), role: normalizeRole(profile.role), status: 'active' },
    };
  } catch (err: unknown) {
    console.error('[apiAuth] session verification error', err instanceof Error ? err.message : 'unknown');
    return { ok: false, status: 503, error: 'Session verification unavailable' };
  }
}

export async function authorizeRequest(
  req: Request,
  options: { roles?: string[]; permissions?: Permission[] } = {}
): Promise<{ session: ServerSession; account: ActiveAccountState } | { response: Response }> {
  const session = getServerSession(req);
  if (!session) {
    return {
      response: Response.json({ success: false, error: 'Authentication required' }, { status: 401 }),
    };
  }
  const normalizedRole = normalizeRole(session.role);
  if (normalizedRole === 'spectator') {
    return {
      response: Response.json({ success: false, error: 'Insufficient permissions' }, { status: 403 }),
    };
  }
  if (options.roles && !options.roles.map(normalizeRole).includes(normalizedRole)) {
    return {
      response: Response.json({ success: false, error: 'Insufficient permissions' }, { status: 403 }),
    };
  }
  if (options.permissions) {
    for (const permission of options.permissions) {
      if (!hasPermission(normalizedRole, permission)) {
        return {
          response: Response.json({ success: false, error: 'Insufficient permissions' }, { status: 403 }),
        };
      }
    }
  }
  const cfg = getSupabaseAdminConfig();
  if (!cfg) {
    return {
      response: Response.json({ success: false, error: 'Authentication service unavailable' }, { status: 503 }),
    };
  }
  const state = await fetchActiveAccountState(cfg, session);
  if (!state.ok) {
    return {
      response: Response.json({ success: false, error: state.error }, { status: state.status }),
    };
  }
  return {
    session: { ...session, role: state.account.role, username: state.account.username || session.username },
    account: state.account,
  };
}

export async function isAdminOrServerSecretVerified(req: Request): Promise<boolean> {
  if (hasValidServerSecret(req, ['ADMIN_API_SECRET', 'CRON_SECRET'])) return true;
  const auth = await authorizeRequest(req, { roles: ['admin'] });
  return 'session' in auth;
}

export async function isCronOrAdminVerified(req: Request): Promise<boolean> {
  if (hasValidServerSecret(req, ['CRON_SECRET', 'ADMIN_API_SECRET'])) return true;
  const auth = await authorizeRequest(req, { roles: ['admin'] });
  return 'session' in auth;
}
