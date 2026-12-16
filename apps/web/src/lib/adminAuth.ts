/**
 * CricketMitra - Admin session helpers.
 *
 * Authentication is performed exclusively by the server (/api/auth/login) and
 * the signed httpOnly session cookie is verified by middleware and API routes.
 * Client-side localStorage flags are never trusted for authorization.
 */

export interface AdminUser {
  id: string;
  loginId: string;
  name: string;
  role: 'admin';
  authenticatedAt: string;
}

const ADMIN_UI_KEY = 'cricketmitra_admin_ui';

/** @deprecated Hardcoded credentials were removed. Use the server login endpoint. */
export async function verifyAdminCredentials(loginId: string, password: string): Promise<boolean> {
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ identifier: loginId, password }),
    });
    const data = await res.json().catch(() => null);
    return Boolean(res.ok && data?.success && String(data?.user?.role || '').toLowerCase() === 'admin');
  } catch {
    return false;
  }
}

/** UI-only display cache; never used for server authorization. */
export function saveAdminSession(adminUser: AdminUser): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(ADMIN_UI_KEY, JSON.stringify(adminUser));
  }
}

export function getAdminSession(): AdminUser | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(ADMIN_UI_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AdminUser;
  } catch {
    return null;
  }
}

export function clearAdminSession(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(ADMIN_UI_KEY);
    localStorage.removeItem('cricketmitra_user_session');
  }
}

export function isAdminAuthenticated(): boolean {
  // Actual authorization is enforced by /api/auth/session and middleware.
  return getAdminSession() !== null;
}
