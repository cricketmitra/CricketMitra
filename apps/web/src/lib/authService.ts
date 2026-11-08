/**
 * CricketMitra - Unified Multi-Role Authentication Service
 * 
 * Provides unified authentication for all user roles:
 * - admin: Platform Administrator -> Redirects to /admin
 * - organizer: Tournament Organizer -> Redirects to /dashboard
 * - scorer: Match Scorer -> Redirects to /dashboard/scorer
 * - team_manager: Team Captain / Manager -> Redirects to /dashboard/team
 * - player: Cricket Player -> Redirects to /dashboard/player
 */

export type UserRole = 'admin' | 'organizer' | 'scorer' | 'team_manager' | 'player';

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
  authenticatedAt: string;
}

export interface DemoAccount {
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

export const DEMO_ACCOUNTS: Record<UserRole, DemoAccount> = {
  admin: {
    role: 'admin',
    name: 'Platform Administrator',
    loginId: 'admin@cricketmitra.in',
    username: 'admin',
    password: 'Admin@CricketMitra2026',
    phone: '+91 98765 43210',
    locality: 'Godda, Jharkhand (814133)',
    description: 'Master administrative backend to manage tournaments, users, roles, localities, feature flags, and system limits.',
    targetDashboard: '/admin',
  },
  organizer: {
    role: 'organizer',
    name: 'Sarotiya Youth Club Admin',
    loginId: 'organizer@sarotiya.com',
    username: 'organizer',
    password: 'Organizer@2026',
    phone: '+91 98765 43211',
    locality: 'Sarotiya, Mahagama (814165)',
    description: 'Host tournaments, approve teams, schedule matches, assign scorers, and manage optional WhatsApp updates.',
    targetDashboard: '/dashboard',
  },
  scorer: {
    role: 'scorer',
    name: 'Md. Imran (Official Scorer)',
    loginId: 'scorer@cricketmitra.in',
    username: 'scorer',
    password: 'Scorer@2026',
    phone: '+91 98765 43212',
    locality: 'Mahagama, Godda (814154)',
    description: 'Ground scoring console, live ball-by-ball entry, strike rotation, and offline SQLite synchronization.',
    targetDashboard: '/dashboard/scorer',
  },
  team_manager: {
    role: 'team_manager',
    name: 'Aman Verma (SSK Captain)',
    loginId: 'manager@sarotiya.in',
    username: 'manager',
    password: 'Manager@2026',
    phone: '+91 98765 43213',
    locality: 'Sarotiya, Mahagama (814165)',
    description: 'Manage Sarotiya Super Kings squad, register for tournaments, and view match schedules.',
    targetDashboard: '/dashboard/team',
  },
  player: {
    role: 'player',
    name: 'Vicky Singh (Top Batsman)',
    loginId: 'player@cricketmitra.in',
    username: 'player',
    password: 'Player@2026',
    phone: '+91 98765 43214',
    locality: 'Sarotiya, Mahagama (814165)',
    description: 'Player profile, career statistics (Runs, Wickets, Average, Strike Rate), team history, and achievements.',
    targetDashboard: '/dashboard/player',
  },
};

const SESSION_STORAGE_KEY = 'cricketmitra_user_session';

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
 */
export function loginWithCredentials(
  loginIdInput: string,
  passwordInput: string
): { success: boolean; session?: UserSession; message?: string } {
  const cleanId = loginIdInput.trim().toLowerCase();
  const cleanPass = passwordInput.trim();

  // Check across all defined demo accounts
  for (const account of Object.values(DEMO_ACCOUNTS)) {
    const idMatches =
      cleanId === account.loginId.toLowerCase() ||
      cleanId === account.username.toLowerCase() ||
      cleanId === account.phone.replace(/\s+/g, '');

    if (idMatches && cleanPass === account.password) {
      const session: UserSession = {
        id: `usr-${account.role}-${Date.now()}`,
        loginId: account.loginId,
        name: account.name,
        role: account.role,
        phone: account.phone,
        email: account.loginId,
        locality: account.locality,
        teamName: account.role === 'team_manager' ? 'Sarotiya Super Kings' : undefined,
        authenticatedAt: new Date().toISOString(),
      };

      saveSession(session);
      return { success: true, session };
    }
  }

  return {
    success: false,
    message: 'Invalid credentials. Please check your Login ID and Password.',
  };
}

/**
 * Mobile OTP login verification (resolves to account by phone number)
 */
export function loginWithOtp(
  phoneInput: string,
  otpInput: string
): { success: boolean; session?: UserSession; message?: string } {
  const cleanPhone = phoneInput.replace(/[\s-]/g, '');

  if (otpInput.trim() !== '123456' && otpInput.trim().length !== 6) {
    return {
      success: false,
      message: 'Invalid OTP code. Please enter the 6-digit verification code.',
    };
  }

  // Find matching account or default to player
  let matchedAccount = Object.values(DEMO_ACCOUNTS).find((acc) =>
    acc.phone.replace(/[\s-]/g, '') === cleanPhone
  );

  if (!matchedAccount) {
    matchedAccount = DEMO_ACCOUNTS.player;
  }

  const session: UserSession = {
    id: `usr-${matchedAccount.role}-${Date.now()}`,
    loginId: cleanPhone,
    name: matchedAccount.name,
    role: matchedAccount.role,
    phone: cleanPhone,
    locality: matchedAccount.locality,
    authenticatedAt: new Date().toISOString(),
  };

  saveSession(session);
  return { success: true, session };
}

export function saveSession(session: UserSession): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    // Also save admin session if admin for backward compatibility with admin page
    if (session.role === 'admin') {
      localStorage.setItem('cricketmitra_admin_session', JSON.stringify({
        id: session.id,
        loginId: session.loginId,
        name: session.name,
        role: 'admin',
        authenticatedAt: session.authenticatedAt,
      }));
    }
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

export function clearSession(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem('cricketmitra_admin_session');
  }
}

export function isAuthenticated(): boolean {
  return getCurrentSession() !== null;
}
