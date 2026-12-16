/**
 * CricketMitra – Shared Role & Permission Matrix (Web & Android Parity)
 */
export type CanonicalRole = 'admin' | 'organizer' | 'scorer' | 'team_manager' | 'player' | 'spectator';
export type AnyRoleInput = CanonicalRole | 'host' | 'captain' | 'umpire' | string | null | undefined;
export type Permission = 'manage_platform' | 'manage_users' | 'view_audit_logs' | 'approve_tournaments' | 'manage_all_teams' | 'manage_all_players' | 'host_tournament' | 'edit_own_tournament' | 'approve_team_registrations' | 'manage_fixtures' | 'assign_scorers' | 'manage_rules_and_ledger' | 'score_assigned_matches' | 'manage_own_squad' | 'register_for_tournament' | 'edit_own_profile';
export declare const ALLOWED_LOGIN_ROLES: readonly ["admin", "organizer", "team_manager", "scorer", "player"];
export declare function isAllowedLoginRole(role: AnyRoleInput): boolean;
export declare function normalizeRole(role: AnyRoleInput): CanonicalRole;
export declare const ROLE_PERMISSIONS: Record<CanonicalRole, ReadonlyArray<Permission>>;
export declare function hasPermission(role: AnyRoleInput, permission: Permission): boolean;
export type SharedDashboardSection = 'dashboard' | 'tournaments' | 'teams' | 'players' | 'matches' | 'registrations' | 'accounts' | 'audit' | 'rules' | 'ledger' | 'settings' | 'branding' | 'database' | 'scorer' | 'captain_team' | 'player_profile' | 'edit_profile';
export declare function canAccessSection(role: AnyRoleInput, section: SharedDashboardSection): boolean;
//# sourceMappingURL=index.d.ts.map