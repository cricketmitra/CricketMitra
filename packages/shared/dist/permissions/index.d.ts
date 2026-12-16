/**
 * CricketMitra – Shared Role, Permission & Section Matrix (Web, API & Android Parity)
 *
 * This module is the single source of truth for least-privilege authorization.
 * Server APIs and RLS remain the enforcement boundary; UI navigation mirrors
 * these definitions only as a usability layer.
 */
export type CanonicalRole = 'admin' | 'organizer' | 'scorer' | 'team_manager' | 'player' | 'spectator';
export type AnyRoleInput = CanonicalRole | 'host' | 'captain' | 'umpire' | string | null | undefined;
export type Permission = 'manage_platform' | 'manage_users' | 'view_audit_logs' | 'approve_tournaments' | 'manage_all_teams' | 'manage_all_players' | 'host_tournament' | 'edit_own_tournament' | 'approve_team_registrations' | 'manage_fixtures' | 'assign_scorers' | 'manage_rules_and_ledger' | 'score_assigned_matches' | 'manage_own_squad' | 'register_for_tournament' | 'edit_own_profile' | 'record_match_toss' | 'undo_last_ball' | 'complete_assigned_match' | 'publish_match_result' | 'archive_records' | 'view_reports' | 'manage_notifications' | 'preview_email_templates' | 'manage_tournament_finance';
export declare const ALLOWED_LOGIN_ROLES: readonly ["admin", "organizer", "team_manager", "scorer", "player"];
export declare function isAllowedLoginRole(role: AnyRoleInput): boolean;
export declare function normalizeRole(role: AnyRoleInput): CanonicalRole;
export declare const ROLE_PERMISSIONS: Record<CanonicalRole, ReadonlyArray<Permission>>;
export declare function hasPermission(role: AnyRoleInput, permission: Permission): boolean;
/**
 * Role-specific app sections from the CricketMitra role scope contract.
 * Public/spectator users can only access read-only public discovery sections.
 */
export type AppSection = 'overview' | 'tournaments' | 'matches' | 'organizers' | 'users' | 'teams' | 'players' | 'registrations' | 'finance' | 'reports' | 'alerts' | 'audit' | 'settings' | 'fixtures' | 'points' | 'assigned' | 'upcoming' | 'live' | 'scorecard' | 'toss' | 'playing_xi' | 'ball_log' | 'results' | 'my_team' | 'squad' | 'home' | 'contact';
export declare const ROLE_SECTIONS: Record<CanonicalRole, ReadonlyArray<AppSection>>;
export declare function getRoleSections(role: AnyRoleInput): ReadonlyArray<AppSection>;
export declare function canAccessAppSection(role: AnyRoleInput, section: AppSection): boolean;
/**
 * Ownership-aware action authorization for API handlers and clients.
 * Missing ownership fields fail closed for scoped roles.
 */
export type ScopedAction = 'manage_tournament' | 'manage_registration' | 'manage_fixture' | 'assign_scorer' | 'manage_finance' | 'manage_team' | 'manage_squad' | 'score_ball' | 'record_toss' | 'undo_ball' | 'complete_match' | 'publish_result' | 'archive_record' | 'view_audit' | 'manage_account' | 'manage_alerts' | 'preview_email';
export interface OwnershipContext {
    actorId?: string | null;
    resourceOwnerId?: string | null;
    assignedScorerId?: string | null;
    actorTeamIds?: ReadonlyArray<string>;
    resourceTeamId?: string | null;
    matchAssignedScorerId?: string | null;
}
export declare function canPerformAction(role: AnyRoleInput, action: ScopedAction, context?: OwnershipContext): boolean;
export type SharedDashboardSection = 'dashboard' | 'tournaments' | 'teams' | 'players' | 'matches' | 'registrations' | 'accounts' | 'audit' | 'rules' | 'ledger' | 'settings' | 'branding' | 'database' | 'scorer' | 'captain_team' | 'player_profile' | 'edit_profile';
export declare function canAccessSection(role: AnyRoleInput, section: SharedDashboardSection): boolean;
//# sourceMappingURL=index.d.ts.map