/**
 * CricketMitra Mobile - Role & Auth Management
 * Provides role-based access control, active profile state,
 * and quick-switcher for field testing across all actor roles.
 */

import * as SQLite from 'expo-sqlite';
import {
  getMobileSessionToken,
  setMobileSessionToken,
  syncMobileProfileFromSupabase,
} from './supabaseMobile';

export type UserRole =
  | 'spectator'
  | 'player'
  | 'captain'
  | 'scorer'
  | 'host'
  | 'admin';

export interface MobileUserProfile {
  id: string;
  username?: string;
  name: string;
  phone: string;
  role: UserRole;
  locality: string;
  baseGround: string;
  digitalId: string;
  inaamTokens: number;
  teams: string[];
  avatarUrl?: string;
  hasDualRole?: boolean;
}

export const SAMPLE_USERS: Record<UserRole, MobileUserProfile> = {
  spectator: {
    id: 'u-spec-01',
    name: 'Guest Viewer',
    phone: '',
    role: 'spectator',
    locality: 'Godda, Jharkhand',
    baseGround: 'Gandhi Stadium, Godda',
    digitalId: 'GUEST-VIEWER',
    inaamTokens: 0,
    teams: [],
  },
  player: {
    id: 'u-ply-01',
    name: 'Cricket Player',
    phone: '',
    role: 'player',
    locality: 'Godda, Jharkhand',
    baseGround: 'Gandhi Stadium, Godda',
    digitalId: 'CM-PLY-0001',
    inaamTokens: 0,
    teams: [],
  },
  captain: {
    id: 'u-cap-01',
    name: 'Md. Arbaaz',
    phone: '+91 97711 22334',
    role: 'captain',
    locality: 'Mahagama, Godda',
    baseGround: 'High School Ground, Mahagama',
    digitalId: 'CM-CAP-814154-0012',
    inaamTokens: 310,
    teams: ['Mahagama Royals'],
  },
  scorer: {
    id: 'u-scr-01',
    name: 'Rahul Ansari (Official Scorer)',
    phone: '+91 99341 55667',
    role: 'scorer',
    locality: 'Mahagama, Godda',
    baseGround: 'Gandhi Maidan, Sarotiya',
    digitalId: 'CM-SCR-814154-0005',
    inaamTokens: 850,
    teams: [],
  },
  host: {
    id: 'u-hst-01',
    name: 'Pramod Kumar (SPL Organizer)',
    phone: '+91 91234 56789',
    role: 'host',
    locality: 'Sarotiya, Godda',
    baseGround: 'Gandhi Maidan, Sarotiya',
    digitalId: 'CM-HST-814165-0001',
    inaamTokens: 1200,
    teams: [],
  },
  admin: {
    id: 'u-adm-01',
    name: 'Super Admin',
    phone: '+91 98000 11223',
    role: 'admin',
    locality: 'Godda, Jharkhand',
    baseGround: 'CricketMitra HQ',
    digitalId: 'CM-ADM-HQ-0001',
    inaamTokens: 9999,
    teams: [],
  },
};

class AuthStore {
  private static instance: AuthStore;
  private currentUser: MobileUserProfile = SAMPLE_USERS.spectator;
  private avatarMap: Record<string, string> = {};
  private listeners: Array<(user: MobileUserProfile) => void> = [];

  private getAvatarKeys(profile: Partial<MobileUserProfile>): string[] {
    return Array.from(
      new Set(
        [profile.username, profile.id, profile.digitalId, profile.phone]
          .map((v) => (v || '').trim().toLowerCase())
          .filter(Boolean)
      )
    );
  }

  private lookupAvatar(profile: Partial<MobileUserProfile>): string | undefined {
    for (const k of this.getAvatarKeys(profile)) {
      if (this.avatarMap[k]) return this.avatarMap[k];
    }
    return undefined;
  }

  private constructor() {}

  public static getInstance(): AuthStore {
    if (!AuthStore.instance) {
      AuthStore.instance = new AuthStore();
    }
    return AuthStore.instance;
  }

  public getCurrentUser(): MobileUserProfile {
    return this.currentUser;
  }

  public setRole(role: UserRole): void {
    if (!(globalThis as any).__DEV__ && role !== 'spectator') {
      this.logout();
      return;
    }
    const base = SAMPLE_USERS[role];
    const saved = !base.avatarUrl ? this.lookupAvatar(base) : undefined;
    this.currentUser = saved ? { ...base, avatarUrl: saved } : base;
    void this.persistSession(this.currentUser);
    this.notify();
  }

  public setUserProfile(profile: MobileUserProfile): void {
    const keys = this.getAvatarKeys(profile);
    if (profile.avatarUrl && keys.length > 0) {
      for (const k of keys) {
        this.avatarMap[k] = profile.avatarUrl;
      }
      void this.persistAvatars();
    } else if (!profile.avatarUrl) {
      const saved = this.lookupAvatar(profile);
      if (saved) {
        profile = { ...profile, avatarUrl: saved };
      }
    }
    this.currentUser = profile;
    void this.persistMobileSessionToken(getMobileSessionToken());
    void this.persistSession(profile);
    this.notify();
  }

  public logout(): void {
    this.currentUser = SAMPLE_USERS.spectator;
    setMobileSessionToken('');
    void this.persistMobileSessionToken('');
    void this.persistSession(null);
    this.notify();
  }

  public async hydrateFromStorage(): Promise<void> {
    try {
      const db = await SQLite.openDatabaseAsync('cricketmitra_auth.db');
      await db.execAsync(
        'CREATE TABLE IF NOT EXISTS auth_session (key TEXT PRIMARY KEY, value TEXT);'
      );
      const avatarRow = await db.getFirstAsync<{ value: string }>(
        'SELECT value FROM auth_session WHERE key = ?',
        ['user_avatars']
      );
      if (avatarRow?.value) {
        this.avatarMap = JSON.parse(avatarRow.value) as Record<string, string>;
      }
      const row = await db.getFirstAsync<{ value: string }>(
        'SELECT value FROM auth_session WHERE key = ?',
        ['current_user']
      );
      const tokenRow = await db.getFirstAsync<{ value: string }>(
        'SELECT value FROM auth_session WHERE key = ?',
        ['mobile_session_token']
      );
      if (tokenRow?.value) {
        setMobileSessionToken(tokenRow.value);
      }
      if (row?.value) {
        const parsed = JSON.parse(row.value) as MobileUserProfile;
        if (
          parsed &&
          parsed.role &&
          ['spectator', 'player', 'captain', 'scorer', 'host', 'admin'].includes(parsed.role)
        ) {
          if (!parsed.avatarUrl) {
            const saved = this.lookupAvatar(parsed);
            if (saved) parsed.avatarUrl = saved;
          }
          this.currentUser = parsed;
          this.notify();
          if (parsed.username && parsed.role !== 'spectator') {
            syncMobileProfileFromSupabase(parsed.username)
              .then((remote) => {
                if (!remote || remote.status === 'disabled' || remote.status === 'suspended') return;
                const nextName = remote.name || parsed.name;
                const nextPhone = remote.phone ?? parsed.phone;
                const nextAvatar = remote.avatar_url || parsed.avatarUrl;
                if (nextName !== parsed.name || nextPhone !== parsed.phone || nextAvatar !== parsed.avatarUrl) {
                  this.setUserProfile({
                    ...parsed,
                    name: nextName,
                    phone: nextPhone,
                    avatarUrl: nextAvatar,
                  });
                }
              })
              .catch(() => {});
          }
        }
      }
    } catch {
      // Headless/non-SQLite fallback: keep in-memory session
    }
  }

  private async persistAvatars(): Promise<void> {
    try {
      const db = await SQLite.openDatabaseAsync('cricketmitra_auth.db');
      await db.execAsync(
        'CREATE TABLE IF NOT EXISTS auth_session (key TEXT PRIMARY KEY, value TEXT);'
      );
      await db.runAsync(
        'INSERT OR REPLACE INTO auth_session (key, value) VALUES (?, ?)',
        ['user_avatars', JSON.stringify(this.avatarMap)]
      );
    } catch {
      // Ignore storage write errors
    }
  }

  private async persistSession(profile: MobileUserProfile | null): Promise<void> {
    try {
      const db = await SQLite.openDatabaseAsync('cricketmitra_auth.db');
      await db.execAsync(
        'CREATE TABLE IF NOT EXISTS auth_session (key TEXT PRIMARY KEY, value TEXT);'
      );
      if (!profile || profile.role === 'spectator') {
        await db.runAsync('DELETE FROM auth_session WHERE key = ?', ['current_user']);
      } else {
        await db.runAsync(
          'INSERT OR REPLACE INTO auth_session (key, value) VALUES (?, ?)',
          ['current_user', JSON.stringify(profile)]
        );
      }
    } catch {
      // Ignore storage write errors in non-native environments
    }
  }

  private async persistMobileSessionToken(token: string): Promise<void> {
    try {
      const db = await SQLite.openDatabaseAsync('cricketmitra_auth.db');
      await db.execAsync(
        'CREATE TABLE IF NOT EXISTS auth_session (key TEXT PRIMARY KEY, value TEXT);'
      );
      if (!token) {
        await db.runAsync('DELETE FROM auth_session WHERE key = ?', ['mobile_session_token']);
      } else {
        await db.runAsync(
          'INSERT OR REPLACE INTO auth_session (key, value) VALUES (?, ?)',
          ['mobile_session_token', token]
        );
      }
    } catch {
      // Ignore storage write errors in non-native environments
    }
  }

  public subscribe(listener: (user: MobileUserProfile) => void): () => void {
    this.listeners.push(listener);
    listener(this.currentUser);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((listener) => listener(this.currentUser));
  }

  public isAuthorizedForScorer(): boolean {
    return this.currentUser.role === 'scorer' || this.currentUser.role === 'admin';
  }

  public isAuthorizedForHost(): boolean {
    return this.currentUser.role === 'host' || this.currentUser.role === 'admin';
  }
}

export const authStore = AuthStore.getInstance();
