/**
 * CricketMitra Mobile - Role & Auth Management
 * Provides role-based access control, active profile state,
 * and quick-switcher for field testing across all actor roles.
 */

export type UserRole =
  | 'spectator'
  | 'captain'
  | 'scorer'
  | 'host'
  | 'admin';

export interface MobileUserProfile {
  id: string;
  name: string;
  phone: string;
  role: UserRole;
  locality: string;
  baseGround: string;
  digitalId: string;
  inaamTokens: number;
  teams: string[];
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
  private listeners: Array<(user: MobileUserProfile) => void> = [];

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
    this.currentUser = SAMPLE_USERS[role];
    this.notify();
  }

  public setUserProfile(profile: MobileUserProfile): void {
    this.currentUser = profile;
    this.notify();
  }

  public logout(): void {
    this.currentUser = SAMPLE_USERS.spectator;
    this.notify();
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
