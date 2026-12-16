"use strict";
/**
 * CricketMitra – Shared Role, Permission & Section Matrix (Web, API & Android Parity)
 *
 * This module is the single source of truth for least-privilege authorization.
 * Server APIs and RLS remain the enforcement boundary; UI navigation mirrors
 * these definitions only as a usability layer.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ROLE_SECTIONS = exports.ROLE_PERMISSIONS = exports.ALLOWED_LOGIN_ROLES = void 0;
exports.isAllowedLoginRole = isAllowedLoginRole;
exports.normalizeRole = normalizeRole;
exports.hasPermission = hasPermission;
exports.getRoleSections = getRoleSections;
exports.canAccessAppSection = canAccessAppSection;
exports.canPerformAction = canPerformAction;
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
function hasPermission(role, permission) {
    const canonical = normalizeRole(role);
    return exports.ROLE_PERMISSIONS[canonical].includes(permission);
}
exports.ROLE_SECTIONS = {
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
function getRoleSections(role) {
    return exports.ROLE_SECTIONS[normalizeRole(role)];
}
function canAccessAppSection(role, section) {
    return exports.ROLE_SECTIONS[normalizeRole(role)].includes(section);
}
function canPerformAction(role, action, context = {}) {
    const canonical = normalizeRole(role);
    const actorId = String(context.actorId || '');
    const ownerId = String(context.resourceOwnerId || '');
    const scorerId = String(context.assignedScorerId || context.matchAssignedScorerId || '');
    if (canonical === 'admin')
        return true;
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
            if (canonical !== 'team_manager')
                return false;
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