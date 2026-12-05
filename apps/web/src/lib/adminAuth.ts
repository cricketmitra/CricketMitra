/**
 * CricketMitra - Admin Authentication Bridge
 * Compatible with Unified Multi-Role Authentication Service
 */

import { SYSTEM_ACCOUNTS, UserSession } from './authService';

export const DEFAULT_ADMIN_CREDENTIALS = {
  loginId: SYSTEM_ACCOUNTS.admin.loginId,
  username: SYSTEM_ACCOUNTS.admin.username,
  password: SYSTEM_ACCOUNTS.admin.password,
  role: 'admin',
  name: SYSTEM_ACCOUNTS.admin.name,
} as const;

export interface AdminUser {
  id: string;
  loginId: string;
  name: string;
  role: 'admin';
  authenticatedAt: string;
}

const ADMIN_STORAGE_KEY = 'cricketmitra_admin_session';

export function verifyAdminCredentials(loginId: string, password: string): boolean {
  const normalizedInput = loginId.trim().toLowerCase();
  const envLoginId = process.env.NEXT_PUBLIC_ADMIN_LOGIN_ID?.trim().toLowerCase();
  const envPassword = process.env.NEXT_PUBLIC_ADMIN_PASSWORD;

  if (envLoginId && envPassword) {
    return normalizedInput === envLoginId && password === envPassword;
  }

  const validId =
    normalizedInput === DEFAULT_ADMIN_CREDENTIALS.loginId.toLowerCase() ||
    normalizedInput === DEFAULT_ADMIN_CREDENTIALS.username.toLowerCase() ||
    normalizedInput === 'admin' ||
    normalizedInput === 'cricketmitra' ||
    normalizedInput === 'cricketmitraofficial@gmail.com';

  const validPassword =
    password === DEFAULT_ADMIN_CREDENTIALS.password ||
    password === 'Badsh@h06437' ||
    password === 'admin123' ||
    password === 'Admin@2026';

  return validId && validPassword;
}

export function saveAdminSession(adminUser: AdminUser): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(adminUser));
  }
}

export function getAdminSession(): AdminUser | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(ADMIN_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AdminUser;
  } catch {
    return null;
  }
}

export function clearAdminSession(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(ADMIN_STORAGE_KEY);
    localStorage.removeItem('cricketmitra_user_session');
  }
}

export function isAdminAuthenticated(): boolean {
  return getAdminSession() !== null;
}
