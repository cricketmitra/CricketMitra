/**
 * CricketMitra – Shared Role, Permission & Section Matrix (Web, API & Android Parity)
 *
 * This module is the single source of truth for least-privilege authorization.
 * Server APIs and RLS remain the enforcement boundary; UI navigation mirrors
 * these definitions only as a usability layer.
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
  | 'edit_own_profile'
  | 'record_match_toss'
  | 'undo_last_ball'
  | 'complete_assigned_match'
  | 'publish_match_result'
  | 'archive_records'
  | 'view_reports'
  | 'manage_notifications'
  | 'preview_email_templates'
  | 'manage_tournament_finance';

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
    'record_match_toss',
    'undo_last_ball',
    'complete_assigned_match',
    'publish_match_result',
    'archive_records',
    'view_reports',
    'manage_notifications',
    'preview_email_templates',
    'manage_tournament_finance',
  ],
  organizer: [
    'host_tournament',
    'edit_own_tournament',
    'approve_team_registrations',
    'manage_fixtures',
    'assign_scorers',
    'manage_rules_and_ledger',
    'edit_own_profile',
    'archive_records',
    'view_reports',
    'manage_notifications',
    'manage_tournament_finance',
  ],
  scorer: [
    'score_assigned_matches',
    'edit_own_profile',
    'record_match_toss',
    'undo_last_ball',
    'complete_assigned_match',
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

/**
 * Role-specific app sections from the CricketMitra role scope contract.
 * Public/spectator users can only access read-only public discovery sections.
 */
export type AppSection =
  // admin
  | 'overview'
  | 'tournaments'
  | 'matches'
  | 'organizers'
  | 'users'
  | 'teams'
  | 'players'
  | 'registrations'
  | 'finance'
  | 'reports'
  | 'alerts'
  | 'audit'
  | 'settings'
  // organizer
  | 'fixtures'
  | 'points'
  // scorer
  | 'assigned'
  | 'upcoming'
  | 'live'
  | 'scorecard'
  | 'toss'
  | 'playing_xi'
  | 'ball_log'
  | 'results'
  // captain
  | 'my_team'
  | 'squad'
  // public
  | 'home'
  | 'contact';

export const ROLE_SECTIONS: Record<CanonicalRole, ReadonlyArray<AppSection>> = {
  admin: [
    'overview',
    'tournaments',
    'matches',
    'organizers',
    'users',
    'teams',
    'players',
    'registrations',
    'finance',
    'reports',
    'alerts',
    'audit',
    'settings',
  ],
  organizer: [
    'overview',
    'tournaments',
    'matches',
    'teams',
    'players',
    'registrations',
    'fixtures',
    'points',
    'finance',
    'reports',
    'alerts',
    'settings',
  ],
  scorer: [
    'assigned',
    'upcoming',
    'live',
    'scorecard',
    'toss',
    'playing_xi',
    'ball_log',
    'results',
  ],
  team_manager: [
    'my_team',
    'squad',
    'fixtures',
    'playing_xi',
    'scorecard',
    'points',
    'alerts',
  ],
  player: [
    'my_team',
    'squad',
    'fixtures',
    'playing_xi',
    'scorecard',
    'points',
    'alerts',
  ],
  spectator: [
    'home',
    'tournaments',
    'live',
    'matches',
    'teams',
    'points',
    'results',
    'contact',
  ],
};

export function getRoleSections(role: AnyRoleInput): ReadonlyArray<AppSection> {
  return ROLE_SECTIONS[normalizeRole(role)];
}

export function canAccessAppSection(role: AnyRoleInput, section: AppSection): boolean {
  return ROLE_SECTIONS[normalizeRole(role)].includes(section);
}

/**
 * Ownership-aware action authorization for API handlers and clients.
 * Missing ownership fields fail closed for scoped roles.
 */
export type ScopedAction =
  | 'manage_tournament'
  | 'manage_registration'
  | 'manage_fixture'
  | 'assign_scorer'
  | 'manage_finance'
  | 'manage_team'
  | 'manage_squad'
  | 'score_ball'
  | 'record_toss'
  | 'undo_ball'
  | 'complete_match'
  | 'publish_result'
  | 'archive_record'
  | 'view_audit'
  | 'manage_account'
  | 'manage_alerts'
  | 'preview_email';

export interface OwnershipContext {
  actorId?: string | null;
  resourceOwnerId?: string | null;
  assignedScorerId?: string | null;
  actorTeamIds?: ReadonlyArray<string>;
  resourceTeamId?: string | null;
  matchAssignedScorerId?: string | null;
}

export function canPerformAction(
  role: AnyRoleInput,
  action: ScopedAction,
  context: OwnershipContext = {}
): boolean {
  const canonical = normalizeRole(role);
  const actorId = String(context.actorId || '');
  const ownerId = String(context.resourceOwnerId || '');
  const scorerId = String(context.assignedScorerId || context.matchAssignedScorerId || '');

  if (canonical === 'admin') return true;

  switch (action) {
    case 'manage_tournament':
    case 'manage_registration':
    case 'manage_fixture':
    case 'manage_finance':
      return canonical === 'organizer' && Boolean(actorId && ownerId && actorId === ownerId);
    case 'assign_scorer':
      return canonical === 'organizer' && Boolean(actorId && ownerId && actorId === ownerId);
    case 'manage_alerts':
      return canonical === 'organizer' && Boolean(actorId && ownerId && actorId === ownerId);
    case 'manage_team':
    case 'manage_squad': {
      if (canonical !== 'team_manager') return false;
      const teamId = String(context.resourceTeamId || '');
      return Boolean(teamId && (context.actorTeamIds || []).includes(teamId));
    }
    case 'score_ball':
    case 'record_toss':
    case 'undo_ball':
    case 'complete_match':
      // Scorers must be explicitly assigned. Unassigned matches fail closed.
      return canonical === 'scorer' && Boolean(actorId && scorerId && actorId === scorerId);
    case 'publish_result':
      return false;
    case 'archive_record':
    case 'view_audit':
    case 'preview_email':
      return false;
    case 'manage_account':
      return canonical === 'organizer' && Boolean(actorId && ownerId && actorId === ownerId);
    default:
      return false;
  }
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
