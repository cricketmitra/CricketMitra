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

import { supabase, isSupabaseConfigured } from './supabaseClient';
import { hashPasswordSha256, verifyPasswordHash } from '@cricketmitra/shared';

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

export const SYSTEM_ACCOUNTS: Record<UserRole, SystemAccount> = {
  admin: {
    role: 'admin',
    name: 'Platform Administrator',
    loginId: 'cricketmitraofficial@gmail.com',
    username: 'admin',
    password: 'Badsh@h06437',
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
  umpire: {
    role: 'umpire',
    name: 'Virendra Paswan (Field Umpire)',
    loginId: 'umpire@cricketmitra.in',
    username: 'umpire_virendra',
    password: 'Umpire@2026',
    phone: '+91 98765 43290',
    locality: 'Mahagama, Godda (814154)',
    description: 'Ground umpire officiating matches, digital toss verification, and dispute resolution.',
    targetDashboard: '/dashboard/scorer',
  },
};


export const DEFAULT_MANAGED_ACCOUNTS: ManagedAccount[] = [
  {
    id: 'acc-scorer-1',
    organizer_name: 'Sarotiya Youth Cricket Club',
    tournament_name: 'Sarotiya Premier League 2026',
    role: 'scorer',
    name: 'Md. Imran',
    username: 'scorer',
    password: 'Scorer@2026',
    phone: '+91 98765 43212',
    assigned_match: 'SPL Match 7 (SSK vs MR)',
    status: 'active',
  },
  {
    id: 'acc-scorer-2',
    organizer_name: 'Sarotiya Youth Cricket Club',
    tournament_name: 'Sarotiya Premier League 2026',
    role: 'scorer',
    name: 'Rajesh Kumar',
    username: 'scorer_rajesh',
    password: 'Rajesh@2026',
    phone: '+91 98765 43215',
    assigned_match: 'SPL Match 8 (UB vs GW)',
    status: 'active',
  },
  {
    id: 'acc-org-1',
    organizer_name: 'Sarotiya Youth Cricket Club',
    tournament_name: 'Sarotiya Premier League 2026',
    role: 'organizer',
    name: 'Sanjay Kumar (SPL Host)',
    username: 'organizer',
    password: 'Organizer@2026',
    phone: '+91 98765 43211',
    assigned_match: 'Tournament Director',
    status: 'active',
  },
];

const SESSION_STORAGE_KEY = 'cricketmitra_user_session';
const MANAGED_ACCOUNTS_KEY = 'cricketmitra_managed_accounts';

/**
 * Returns all custom/managed accounts created by tournament organizers
 */
export function getManagedAccounts(): ManagedAccount[] {
  if (typeof window === 'undefined') return DEFAULT_MANAGED_ACCOUNTS;
  try {
    const raw = localStorage.getItem(MANAGED_ACCOUNTS_KEY);
    if (!raw) {
      localStorage.setItem(MANAGED_ACCOUNTS_KEY, JSON.stringify(DEFAULT_MANAGED_ACCOUNTS));
      return DEFAULT_MANAGED_ACCOUNTS;
    }
    const parsed = JSON.parse(raw) as ManagedAccount[];
    return parsed.length > 0 ? parsed : DEFAULT_MANAGED_ACCOUNTS;
  } catch {
    return DEFAULT_MANAGED_ACCOUNTS;
  }
}

/**
 * Fetch managed accounts from Supabase and sync with localStorage
 */
export async function fetchRemoteManagedAccounts(): Promise<ManagedAccount[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('organizer_managed_accounts')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0) {
        if (typeof window !== 'undefined') {
          localStorage.setItem(MANAGED_ACCOUNTS_KEY, JSON.stringify(data));
        }
        return data as ManagedAccount[];
      }
    } catch (err) {
      console.warn('Supabase fetchRemoteManagedAccounts fallback:', err);
    }
  }
  return getManagedAccounts();
}

/**
 * Save / Create a new Scorer or Organizer account with strict duplicate checking
 */
export async function saveManagedAccount(
  account: Omit<ManagedAccount, 'id'>
): Promise<{ success: boolean; account?: ManagedAccount; message?: string }> {
  const current = getManagedAccounts();
  const cleanUsername = account.username.trim().toLowerCase();
  const cleanPhone = account.phone ? account.phone.replace(/\D/g, '') : '';

  // 1. Check local unique username & phone
  if (current.some((a) => a.username.trim().toLowerCase() === cleanUsername)) {
    return { success: false, message: 'This Login ID / Username is already taken. Please choose another or sign in.' };
  }
  if (cleanPhone.length >= 10 && current.some((a) => a.phone?.replace(/\D/g, '').endsWith(cleanPhone.slice(-10)))) {
    return { success: false, message: 'An account with this mobile number is already registered. Please sign in instead.' };
  }

  // 2. Check remote Supabase PostgreSQL for duplicate user
  if (isSupabaseConfigured && supabase) {
    try {
      const { data: userMatches } = await supabase
        .from('organizer_managed_accounts')
        .select('id, username')
        .eq('username', cleanUsername)
        .limit(1);

      if (userMatches && userMatches.length > 0) {
        return { success: false, message: 'This Login ID / Username is already registered on CricketMitra. Please sign in.' };
      }

      if (cleanPhone.length >= 10) {
        const { data: phoneMatches } = await supabase
          .from('organizer_managed_accounts')
          .select('id, phone')
          .ilike('phone', `%${cleanPhone.slice(-10)}%`)
          .limit(1);

        if (phoneMatches && phoneMatches.length > 0) {
          return { success: false, message: 'An account with this mobile number is already registered. Please sign in instead.' };
        }
      }
    } catch (err) {
      console.warn('Supabase duplicate verification check error:', err);
    }
  }

  const hashedPassword = await hashPasswordSha256(account.password);
  const newAccount: ManagedAccount = {
    ...account,
    id: `acc-${Date.now()}`,
    username: cleanUsername,
    password: hashedPassword,
    status: 'active',
    created_at: new Date().toISOString(),
  };

  // 1. Update LocalStorage (with hashed password)
  const updated = [newAccount, ...current];
  if (typeof window !== 'undefined') {
    localStorage.setItem(MANAGED_ACCOUNTS_KEY, JSON.stringify(updated));
  }

  // 2. Persist to Supabase PostgreSQL with SHA-256 password hash
  if (isSupabaseConfigured && supabase) {
    try {
      const { error } = await supabase.from('organizer_managed_accounts').insert([
        {
          organizer_name: account.organizer_name || 'Tournament Organizer',
          tournament_name: account.tournament_name || 'Tournament',
          role: account.role,
          name: account.name,
          username: cleanUsername,
          password: hashedPassword,
          phone: account.phone,
          assigned_match: account.assigned_match || 'All Tournament Matches',
          status: 'active',
        },
      ]);
      if (error) {
        console.warn('Could not insert managed account to remote DB:', error.message);
      }
    } catch (err) {
      console.warn('Could not insert managed account to remote DB:', err);
    }
  }

  return { success: true, account: newAccount };
}

/**
 * Find account by username, email or mobile number for password reset
 */
export async function findAccountByIdentifier(
  identifier: string
): Promise<{ exists: boolean; account?: ManagedAccount; email?: string; phone?: string; name?: string }> {
  const clean = identifier.trim().toLowerCase();
  const cleanPhone = identifier.replace(/\D/g, '');

  // Check admin
  if (clean === SYSTEM_ACCOUNTS.admin.loginId.toLowerCase() || clean === 'admin') {
    return {
      exists: true,
      email: SYSTEM_ACCOUNTS.admin.loginId,
      phone: SYSTEM_ACCOUNTS.admin.phone,
      name: 'Platform Administrator',
      account: {
        id: 'acc-admin',
        role: 'admin',
        name: 'Platform Administrator',
        username: 'admin',
        password: '',
        phone: SYSTEM_ACCOUNTS.admin.phone,
      },
    };
  }

  // Check remote Supabase
  if (isSupabaseConfigured && supabase) {
    try {
      const safeClean = clean.replace(/[,().*%]/g, '');
      const filterParts: string[] = [];
      if (safeClean) {
        filterParts.push(`username.eq.${safeClean}`);
      }
      if (cleanPhone.length >= 10) {
        filterParts.push(`phone.ilike.%${cleanPhone.slice(-10)}%`);
      }

      if (filterParts.length > 0) {
        const { data } = await supabase
          .from('organizer_managed_accounts')
          .select('id, organizer_name, tournament_name, role, name, username, phone, assigned_match, status, created_at')
          .or(filterParts.join(','))
          .limit(1);

        if (data && data.length > 0) {
          const acc = data[0] as ManagedAccount;
          const email = acc.username.includes('@') ? acc.username : undefined;
          return { exists: true, account: { ...acc, password: '' }, email, phone: acc.phone, name: acc.name };
        }
      }
    } catch (e) {
      console.warn('Supabase account search error:', e);
    }
  }

  // Check local accounts
  const current = getManagedAccounts();
  const localMatch = current.find(
    (a) =>
      a.username.trim().toLowerCase() === clean ||
      (cleanPhone.length >= 10 && a.phone?.replace(/\D/g, '').endsWith(cleanPhone.slice(-10)))
  );

  if (localMatch) {
    return {
      exists: true,
      account: localMatch,
      email: localMatch.username.includes('@') ? localMatch.username : undefined,
      phone: localMatch.phone,
      name: localMatch.name,
    };
  }

  return { exists: false };
}

/**
 * Reset Account Password in LocalStorage and Supabase PostgreSQL
 */
export async function resetPasswordAsync(
  loginIdOrPhone: string,
  newPassword: string
): Promise<{ success: boolean; message: string }> {
  const cleanId = loginIdOrPhone.trim().toLowerCase();
  const cleanPhone = loginIdOrPhone.replace(/\D/g, '');
  const hashedPassword = await hashPasswordSha256(newPassword);
  if (!hashedPassword) {
    return { success: false, message: 'A valid new password is required.' };
  }

  const current = getManagedAccounts();
  let found = false;

  // 1. Update in LocalStorage (hashed)
  const updated = current.map((a) => {
    if (
      a.username.trim().toLowerCase() === cleanId ||
      (cleanPhone.length >= 10 && a.phone?.replace(/\D/g, '').endsWith(cleanPhone.slice(-10)))
    ) {
      found = true;
      return { ...a, password: hashedPassword };
    }
    return a;
  });

  if (typeof window !== 'undefined') {
    localStorage.setItem(MANAGED_ACCOUNTS_KEY, JSON.stringify(updated));
  }

  // 2. Update in Supabase (hashed)
  if (isSupabaseConfigured && supabase) {
    try {
      if (cleanId) {
        const { data: byUser, error: userErr } = await supabase
          .from('organizer_managed_accounts')
          .update({ password: hashedPassword })
          .eq('username', cleanId)
          .select('id');
        if (!userErr && byUser && byUser.length > 0) {
          found = true;
        }
      }

      if (cleanPhone.length >= 10) {
        const { data: byPhone, error: phoneErr } = await supabase
          .from('organizer_managed_accounts')
          .update({ password: hashedPassword })
          .ilike('phone', `%${cleanPhone.slice(-10)}%`)
          .select('id');
        if (!phoneErr && byPhone && byPhone.length > 0) {
          found = true;
        }
      }
    } catch (err) {
      console.warn('Supabase password reset error:', err);
    }
  }

  return {
    success: found,
    message: found ? 'Password reset successfully!' : 'Account was not found.',
  };
}

/**
 * Delete a managed account
 */
export async function deleteManagedAccount(id: string): Promise<boolean> {
  const current = getManagedAccounts();
  const filtered = current.filter((a) => a.id !== id);
  if (typeof window !== 'undefined') {
    localStorage.setItem(MANAGED_ACCOUNTS_KEY, JSON.stringify(filtered));
  }

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from('organizer_managed_accounts').delete().eq('id', id);
    } catch (err) {
      console.warn('Could not delete managed account from remote DB:', err);
    }
  }
  return true;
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
  loginIdInput: string,
  passwordInput: string
): { success: boolean; session?: UserSession; message?: string } {
  const cleanId = loginIdInput.trim().toLowerCase();
  const cleanPass = passwordInput.trim();

  // 1. Check predefined system accounts
  for (const account of Object.values(SYSTEM_ACCOUNTS)) {
    const idMatches =
      cleanId === account.loginId.toLowerCase() ||
      cleanId === account.username.toLowerCase() ||
      cleanId === account.phone.replace(/\s+/g, '');

    const validPass = cleanPass === account.password;

    if (idMatches && validPass) {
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

  // 2. Check Organizer-Managed Accounts (Scorers, Umpires, Hosts)
  const managedAccounts = getManagedAccounts();
  for (const acc of managedAccounts) {
    const idMatches =
      cleanId === acc.username.toLowerCase() ||
      (acc.phone && cleanId === acc.phone.replace(/\s+/g, '')) ||
      (acc.phone && cleanId === acc.phone.replace(/[\s+-]/g, ''));

    if (idMatches && cleanPass === acc.password) {
      const session: UserSession = {
        id: acc.id,
        loginId: acc.username,
        name: acc.name,
        role: acc.role,
        phone: acc.phone,
        email: acc.username.includes('@') ? acc.username : undefined,
        locality: acc.tournament_name || 'Ground Location',
        assignedMatch: acc.assigned_match,
        tournamentName: acc.tournament_name,
        authenticatedAt: new Date().toISOString(),
      };

      saveSession(session);
      return { success: true, session };
    }
  }

  return {
    success: false,
    message: 'Invalid credentials. Please verify your Login ID and Password.',
  };
}

/**
 * Async login checking remote Supabase database directly
 */
export async function loginWithCredentialsAsync(
  loginIdInput: string,
  passwordInput: string
): Promise<{ success: boolean; session?: UserSession; message?: string }> {
  // First check local system accounts
  const localRes = loginWithCredentials(loginIdInput, passwordInput);
  if (localRes.success) return localRes;

  const cleanId = loginIdInput.trim().toLowerCase();
  const cleanPass = passwordInput.trim();

  // Check locally cached managed accounts with async SHA-256 hash verification
  const managedAccounts = getManagedAccounts();
  for (const acc of managedAccounts) {
    const idMatches =
      cleanId === acc.username.toLowerCase() ||
      (acc.phone && cleanId === acc.phone.replace(/\s+/g, '')) ||
      (acc.phone && cleanId === acc.phone.replace(/[\s+-]/g, ''));
    if (idMatches && (await verifyPasswordHash(cleanPass, acc.password))) {
      const session: UserSession = {
        id: acc.id,
        loginId: acc.username,
        name: acc.name,
        role: acc.role,
        phone: acc.phone,
        email: acc.username.includes('@') ? acc.username : undefined,
        locality: acc.tournament_name || 'Ground Location',
        assignedMatch: acc.assigned_match,
        tournamentName: acc.tournament_name,
        authenticatedAt: new Date().toISOString(),
      };
      saveSession(session);
      return { success: true, session };
    }
  }

  // Query Supabase directly for dynamic accounts
  if (isSupabaseConfigured && supabase) {
    try {
      const safeCleanId = cleanId.replace(/[,().*%]/g, '');
      if (safeCleanId) {
        const { data, error } = await supabase
          .from('organizer_managed_accounts')
          .select('*')
          .or(`username.ilike.${safeCleanId},phone.ilike.%${safeCleanId}%`)
          .limit(1);

      if (!error && data && data.length > 0) {
        const acc = data[0] as ManagedAccount;
        const passOk = await verifyPasswordHash(cleanPass, acc.password);
        if (!passOk) {
          return {
            success: false,
            message: 'Invalid credentials. Please check your Login ID and Password.',
          };
        }
        const session: UserSession = {
          id: acc.id,
          loginId: acc.username,
          name: acc.name,
          role: acc.role,
          phone: acc.phone,
          email: acc.username.includes('@') ? acc.username : undefined,
          locality: acc.tournament_name,
          assignedMatch: acc.assigned_match,
          tournamentName: acc.tournament_name,
          authenticatedAt: new Date().toISOString(),
        };

        // Cache in local managed accounts
        const current = getManagedAccounts();
        if (!current.some((a) => a.id === acc.id)) {
          localStorage.setItem(MANAGED_ACCOUNTS_KEY, JSON.stringify([acc, ...current]));
        }

        saveSession(session);
        return { success: true, session };
      }
      }
    } catch (err) {
      console.warn('Supabase direct login check error:', err);
    }
  }

  return {
    success: false,
    message: 'Invalid credentials. Please check your Login ID and Password.',
  };
}

/**
 * Email OTP login completion (called only after server-verified Email OTP via /api/auth/otp)
 */
export async function loginWithVerifiedEmailAsync(
  emailInput: string
): Promise<{ success: boolean; session?: UserSession; message?: string }> {
  const cleanEmail = emailInput.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { success: false, message: 'Please enter a valid registered Email ID.' };
  }

  for (const account of Object.values(SYSTEM_ACCOUNTS)) {
    if (account.loginId.toLowerCase() === cleanEmail) {
      const session: UserSession = {
        id: account.loginId,
        loginId: account.loginId,
        name: account.name,
        role: account.role,
        phone: account.phone,
        email: account.loginId,
        locality: account.locality,
        authenticatedAt: new Date().toISOString(),
      };
      saveSession(session);
      return { success: true, session };
    }
  }

  const managedAccounts = getManagedAccounts();
  const localMatch = managedAccounts.find((a) => a.username.toLowerCase() === cleanEmail);
  if (localMatch) {
    const session: UserSession = {
      id: localMatch.id,
      loginId: localMatch.username,
      name: localMatch.name,
      role: localMatch.role,
      phone: localMatch.phone,
      email: cleanEmail,
      locality: localMatch.tournament_name || 'Ground Location',
      assignedMatch: localMatch.assigned_match,
      tournamentName: localMatch.tournament_name,
      authenticatedAt: new Date().toISOString(),
    };
    saveSession(session);
    return { success: true, session };
  }

  if (isSupabaseConfigured && supabase) {
    try {
      const safeEmail = cleanEmail.replace(/[,().*%]/g, '');
      const { data } = await supabase
        .from('organizer_managed_accounts')
        .select('*')
        .ilike('username', safeEmail)
        .limit(1);

      if (data && data.length > 0) {
        const acc = data[0] as ManagedAccount;
        const session: UserSession = {
          id: acc.id,
          loginId: acc.username,
          name: acc.name,
          role: acc.role,
          phone: acc.phone,
          email: cleanEmail,
          locality: acc.tournament_name,
          assignedMatch: acc.assigned_match,
          tournamentName: acc.tournament_name,
          authenticatedAt: new Date().toISOString(),
        };
        saveSession(session);
        return { success: true, session };
      }

      const { data: usersData } = await supabase
        .from('users')
        .select('id, name, email, phone, role')
        .ilike('email', safeEmail)
        .limit(1);

      if (usersData && usersData.length > 0) {
        const u = usersData[0] as { id: string; name?: string; email?: string; phone?: string; role?: UserRole };
        const session: UserSession = {
          id: u.id,
          loginId: u.email || cleanEmail,
          name: u.name || cleanEmail.split('@')[0],
          role: u.role || 'player',
          phone: u.phone,
          email: u.email || cleanEmail,
          authenticatedAt: new Date().toISOString(),
        };
        saveSession(session);
        return { success: true, session };
      }
    } catch (err) {
      console.warn('Supabase email OTP login lookup error:', err);
    }
  }

  return {
    success: false,
    message: 'No CricketMitra account found with this Email ID.',
  };
}

export function saveSession(session: UserSession): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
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
