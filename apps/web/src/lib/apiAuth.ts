import { timingSafeEqual } from 'node:crypto';
import { getServerSession, ServerSession } from './serverSession';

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
