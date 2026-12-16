/**
 * CricketMitra - Unified Multi-Role Authentication Service
 * 
 * Provides unified authentication for all user roles:
 * - admin: Platform Administrator -> Redirects to /admin
 * - organizer: Tournament Organizer / Host -> Redirects to /dashboard
 * - scorer: Match Scorer -> Redirects to /dashboard/scorer
 * - team_manager: Team Captain / Manager -> Redirects to /dashboard/team
 * - player: Cricket Player -> Redirects to /dashboard/player
 */


export type UserRole = 'admin' | 'organizer' | 'scorer' | 'umpire' | 'team_manager' | 'player';

export interface UserSession {
  id: string;
  loginId: string;
  name: string;
  role: UserRole;
  phone?: string;
  email?: string;
  locality?: string;
  teamId?: string;
  teamName?: string;
  assignedMatch?: string;
  tournamentName?: string;
  avatarUrl?: string;
  authenticatedAt: string;
}

export interface SystemAccount {
  role: UserRole;
  name: string;
  loginId: string;
  username: string;
  password: string;
  phone: string;
  locality: string;
  description: string;
  targetDashboard: string;
}

export type DemoAccount = SystemAccount;

export interface ManagedAccount {
  id: string;
  organizer_id?: string;
  organizer_name?: string;
  tournament_id?: string;
  tournament_name?: string;
  role: UserRole;
  name: string;
  username: string;
  password: string;
  phone?: string;
  assigned_match?: string;
  status?: string;
  created_at?: string;
}

export const SYSTEM_ACCOUNTS: Partial<Record<UserRole, SystemAccount>> = {};
// Predefined demo/system credentials were removed from client source. All
// authentication now goes through the server-side /api/auth/login endpoint.

export const DEFAULT_MANAGED_ACCOUNTS: ManagedAccount[] = [];

const SESSION_STORAGE_KEY = 'cricketmitra_user_session';

/**
 * Returns all custom/managed accounts created by tournament organizers
 */
export function getManagedAccounts(): ManagedAccount[] {
  // Managed accounts are server-owned records; never trust localStorage copies.
  return [];
}

/**
 * Fetch managed accounts from Supabase and sync with localStorage
 */
export async function fetchRemoteManagedAccounts(): Promise<ManagedAccount[]> {
  if (typeof window === 'undefined') return [];
  try {
    const res = await fetch('/api/accounts/manage', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const data = await res.json().catch(() => null);
    return Array.isArray(data?.accounts) ? (data.accounts as ManagedAccount[]) : [];
  } catch {
    return [];
  }
}

/**
 * Save / Create a new Scorer or Organizer account with strict duplicate checking
 */
export async function saveManagedAccount(
  account: Omit<ManagedAccount, 'id'>
): Promise<{ success: boolean; account?: ManagedAccount; message?: string }> {
  try {
    const res = await fetch('/api/accounts/manage', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create',
        role: account.role,
        name: account.name,
        username: account.username,
        password: account.password,
        phone: account.phone || '',
        tournamentName: account.tournament_name || '',
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return { success: false, message: data?.error || data?.message || 'Could not create account.' };
    }
    return { success: true, account: data.data as ManagedAccount };
  } catch {
    return { success: false, message: 'Network error while creating account.' };
  }
}

/**
 * Find account by username, email or mobile number for password reset
 */
export async function findAccountByIdentifier(
  _identifier: string
): Promise<{ exists: boolean; account?: ManagedAccount; email?: string; phone?: string; name?: string }> {
  // Account enumeration is intentionally prevented. OTP requests use the
  // server-side request flow, which returns a generic response and derives the
  // destination email from the stored account record.
  return { exists: false };
}

/**
 * Reset Account Password in LocalStorage and Supabase PostgreSQL
 */
export async function resetPasswordAsync(
  loginIdOrPhone: string,
  newPassword: string,
  otpCode?: string
): Promise<{ success: boolean; message: string }> {
  if (!otpCode) {
    return { success: false, message: 'A verified Email OTP is required to reset your password.' };
  }
  try {
    const res = await fetch('/api/auth/otp', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'reset',
        identifier: loginIdOrPhone.trim().toLowerCase(),
        otp: otpCode.trim(),
        newPassword,
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return { success: false, message: data?.error || data?.message || 'Password reset failed.' };
    }
    return { success: true, message: data?.message || 'Password reset successfully!' };
  } catch {
    return { success: false, message: 'Network error while resetting password.' };
  }
}

/**
 * Delete a managed account
 */
export async function deleteManagedAccount(id: string): Promise<boolean> {
  try {
    const res = await fetch('/api/accounts/manage', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', id }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Returns the dashboard URL for a given role
 */
export function getRoleDashboardUrl(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '/admin';
    case 'organizer':
      return '/dashboard';
    case 'scorer':
    case 'umpire':
      return '/dashboard/scorer';
    case 'team_manager':
      return '/dashboard/team';
    case 'player':
      return '/dashboard/player';
    default:
      return '/';
  }
}

/**
 * Unified login verification with Login ID and Password
 * Checks both predefined system accounts AND accounts created by Tournament Organizers!
 */
export function loginWithCredentials(
  _loginIdInput: string,
  _passwordInput: string
): { success: boolean; session?: UserSession; message?: string } {
  return {
    success: false,
    message: 'Use secure sign-in. Client-side credential verification has been disabled.',
  };
}

/**
 * Async login checking remote Supabase database directly
 */
export async function loginWithCredentialsAsync(
  loginIdInput: string,
  passwordInput: string
): Promise<{ success: boolean; session?: UserSession; message?: string }> {
  const cleanId = loginIdInput.trim().toLowerCase();
  const cleanPass = passwordInput.trim();
  if (!cleanId || !cleanPass) {
    return { success: false, message: 'Please provide both Login ID and Password.' };
  }

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: cleanId, password: cleanPass }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.success && data?.user) {
      const u = data.user;
      const session: UserSession = {
        id: u.id,
        loginId: u.username,
        name: u.name,
        role: u.role,
        phone: u.phone,
        email: u.email,
        locality: u.tournament_name || 'Ground Location',
        assignedMatch: u.assigned_match,
        tournamentName: u.tournament_name,
        avatarUrl: u.avatar_url,
        authenticatedAt: new Date().toISOString(),
      };
      saveSession(session);
      return { success: true, session };
    }
    return {
      success: false,
      message: data?.message || 'Invalid credentials. Please check your Login ID and Password.',
    };
  } catch {
    return { success: false, message: 'Authentication service is unreachable. Please try again.' };
  }
}

/**
 * Email OTP login completion (called only after server-verified Email OTP via /api/auth/otp)
 */
export async function loginWithVerifiedEmailAsync(
  _emailInput: string
): Promise<{ success: boolean; session?: UserSession; message?: string }> {
  // OTP verification creates the signed server session. This helper only reads
  // the authenticated session from the server; it never trusts an email string.
  try {
    const res = await fetch('/api/auth/session', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.authenticated && data?.user) {
      const u = data.user;
      const session: UserSession = {
        id: String(u.id),
        loginId: u.username,
        name: u.name,
        role: u.role,
        phone: u.phone,
        email: u.email,
        locality: u.tournament_name || 'Ground Location',
        assignedMatch: u.assigned_match,
        tournamentName: u.tournament_name,
        avatarUrl: u.avatar_url,
        authenticatedAt: new Date().toISOString(),
      };
      saveSession(session);
      return { success: true, session };
    }
  } catch {
    // fall through
  }
  return { success: false, message: 'No verified session found. Please complete OTP verification.' };
}

export function saveSession(session: UserSession): void {
  // UI-only mirror for rendering. Authorization is enforced server-side using
  // the signed httpOnly cookie; localStorage is never trusted by API routes.
  if (typeof window !== 'undefined') {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  }
}

export function getCurrentSession(): UserSession | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(SESSION_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as UserSession;
  } catch {
    return null;
  }
}

export async function syncSessionFromDb(): Promise<UserSession | null> {
  if (typeof window === 'undefined') return null;
  try {
    const res = await fetch('/api/auth/session', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (res.status === 401 || res.status === 403) {
      clearSession();
      return null;
    }
    if (!res.ok) return getCurrentSession();
    const data = await res.json().catch(() => null);
    if (!data?.authenticated || !data?.user) {
      clearSession();
      return null;
    }
    const u = data.user;
    const session: UserSession = {
      id: String(u.id),
      loginId: u.username,
      name: u.name,
      role: u.role,
      phone: u.phone,
      email: u.email,
      locality: u.tournament_name || 'Ground Location',
      assignedMatch: u.assigned_match,
      tournamentName: u.tournament_name,
      avatarUrl: u.avatar_url,
      authenticatedAt: new Date().toISOString(),
    };
    saveSession(session);
    return session;
  } catch {
    return getCurrentSession();
  }
}

export function clearSession(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem('cricketmitra_admin_ui');
    fetch('/api/auth/session', { method: 'DELETE', credentials: 'same-origin' }).catch(() => {});
  }
}

export function isAuthenticated(): boolean {
  return getCurrentSession() !== null;
}
