/**
 * CricketMitra – Shared Role & Permission Matrix (Web & Android Parity)
 */

export type CanonicalRole =
  | 'admin'
  | 'organizer'
  | 'scorer'
  | 'team_manager'
  | 'player'
  | 'spectator';

export type AnyRoleInput =
  | CanonicalRole
  | 'host'
  | 'captain'
  | 'umpire'
  | string
  | null
  | undefined;

export type Permission =
  | 'manage_platform'
  | 'manage_users'
  | 'view_audit_logs'
  | 'approve_tournaments'
  | 'manage_all_teams'
  | 'manage_all_players'
  | 'host_tournament'
  | 'edit_own_tournament'
  | 'approve_team_registrations'
  | 'manage_fixtures'
  | 'assign_scorers'
  | 'manage_rules_and_ledger'
  | 'score_assigned_matches'
  | 'manage_own_squad'
  | 'register_for_tournament'
  | 'edit_own_profile';

export const ALLOWED_LOGIN_ROLES = ['admin', 'organizer', 'team_manager', 'scorer', 'player'] as const;

export function isAllowedLoginRole(role: AnyRoleInput): boolean {
  const canonical = normalizeRole(role);
  return (ALLOWED_LOGIN_ROLES as ReadonlyArray<string>).includes(canonical);
}

export function normalizeRole(role: AnyRoleInput): CanonicalRole {
  const r = String(role || 'spectator').trim().toLowerCase();
  if (r === 'admin') return 'admin';
  if (r === 'organizer' || r === 'host') return 'organizer';
  if (r === 'scorer') return 'scorer';
  if (r === 'team_manager' || r === 'captain') return 'team_manager';
  if (r === 'player') return 'player';
  return 'spectator';
}

export const ROLE_PERMISSIONS: Record<CanonicalRole, ReadonlyArray<Permission>> = {
  admin: [
    'manage_platform',
    'manage_users',
    'view_audit_logs',
    'approve_tournaments',
    'manage_all_teams',
    'manage_all_players',
    'host_tournament',
    'edit_own_tournament',
    'approve_team_registrations',
    'manage_fixtures',
    'assign_scorers',
    'manage_rules_and_ledger',
    'score_assigned_matches',
    'manage_own_squad',
    'register_for_tournament',
    'edit_own_profile',
  ],
  organizer: [
    'host_tournament',
    'edit_own_tournament',
    'approve_team_registrations',
    'manage_fixtures',
    'assign_scorers',
    'manage_rules_and_ledger',
    'edit_own_profile',
  ],
  scorer: [
    'score_assigned_matches',
    'edit_own_profile',
  ],
  team_manager: [
    'manage_own_squad',
    'register_for_tournament',
    'edit_own_profile',
  ],
  player: [
    'edit_own_profile',
  ],
  spectator: [],
};

export function hasPermission(role: AnyRoleInput, permission: Permission): boolean {
  const canonical = normalizeRole(role);
  return ROLE_PERMISSIONS[canonical].includes(permission);
}

export type SharedDashboardSection =
  | 'dashboard'
  | 'tournaments'
  | 'teams'
  | 'players'
  | 'matches'
  | 'registrations'
  | 'accounts'
  | 'audit'
  | 'rules'
  | 'ledger'
  | 'settings'
  | 'branding'
  | 'database'
  | 'scorer'
  | 'captain_team'
  | 'player_profile'
  | 'edit_profile';

export function canAccessSection(role: AnyRoleInput, section: SharedDashboardSection): boolean {
  const canonical = normalizeRole(role);
  if (canonical === 'admin') return true;
  switch (section) {
    case 'teams':
    case 'players':
    case 'audit':
    case 'branding':
    case 'database':
      return false;
    case 'dashboard':
    case 'tournaments':
    case 'matches':
    case 'registrations':
    case 'accounts':
    case 'rules':
    case 'ledger':
    case 'settings':
      return canonical === 'organizer';
    case 'scorer':
      return canonical === 'scorer';
    case 'captain_team':
      return canonical === 'team_manager';
    case 'player_profile':
      return canonical === 'player';
    case 'edit_profile':
      return canonical !== 'spectator';
    default:
      return false;
  }
}
