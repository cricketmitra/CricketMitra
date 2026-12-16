"use strict";
/**
 * CricketMitra – Shared Role & Permission Matrix (Web & Android Parity)
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ROLE_PERMISSIONS = exports.ALLOWED_LOGIN_ROLES = void 0;
exports.isAllowedLoginRole = isAllowedLoginRole;
exports.normalizeRole = normalizeRole;
exports.hasPermission = hasPermission;
exports.canAccessSection = canAccessSection;
exports.ALLOWED_LOGIN_ROLES = ['admin', 'organizer', 'team_manager', 'scorer', 'player'];
function isAllowedLoginRole(role) {
    const canonical = normalizeRole(role);
    return exports.ALLOWED_LOGIN_ROLES.includes(canonical);
}
function normalizeRole(role) {
    const r = String(role || 'spectator').trim().toLowerCase();
    if (r === 'admin')
        return 'admin';
    if (r === 'organizer' || r === 'host')
        return 'organizer';
    if (r === 'scorer')
        return 'scorer';
    if (r === 'team_manager' || r === 'captain')
        return 'team_manager';
    if (r === 'player')
        return 'player';
    return 'spectator';
}
exports.ROLE_PERMISSIONS = {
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
function hasPermission(role, permission) {
    const canonical = normalizeRole(role);
    return exports.ROLE_PERMISSIONS[canonical].includes(permission);
}
function canAccessSection(role, section) {
    const canonical = normalizeRole(role);
    if (canonical === 'admin')
        return true;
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
//# sourceMappingURL=index.js.map