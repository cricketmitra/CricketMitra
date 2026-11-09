"use strict";
/**
 * CricketMitra - Shared Constants
 * Brand, Geography Defaults, and Domain Enums
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_FEATURE_FLAGS = exports.NOTIFICATION_STATUSES = exports.NOTIFICATION_CHANNELS = exports.EXTRA_TYPES = exports.DISMISSAL_TYPES = exports.MATCH_STATUSES = exports.BALL_TYPES = exports.MATCH_TYPES = exports.TOURNAMENT_FORMATS = exports.TOURNAMENT_STATUSES = exports.USER_ROLES = exports.INITIAL_LOCATION = exports.BRAND_INFO = exports.BRAND_COLORS = void 0;
exports.BRAND_COLORS = {
    deepEmerald: '#102D24',
    actionGreen: '#16A36A',
    gold: '#F4B942',
    lightBg: '#F4F7F5',
    white: '#FFFFFF',
    darkText: '#17221D',
};
exports.BRAND_INFO = {
    name: 'CricketMitra',
    hindiName: 'CricketMitra',
    hindiTagline: 'Your Cricket, Your Community.',
    englishTagline: 'Your Cricket, Your Community.',
    defaultCountryCode: '+91',
};
exports.INITIAL_LOCATION = {
    locality: 'Sarotiya',
    block: 'Mahagama',
    district: 'Godda',
    state: 'Jharkhand',
    pincode: '814165',
    latitude: 25.0185,
    longitude: 87.3129,
};
exports.USER_ROLES = [
    'admin',
    'organizer',
    'scorer',
    'team_manager',
    'player',
    'visitor',
];
exports.TOURNAMENT_STATUSES = [
    'draft',
    'published',
    'registration_open',
    'registration_closed',
    'ongoing',
    'completed',
    'postponed',
    'cancelled',
    'hidden',
    'suspended',
];
exports.TOURNAMENT_FORMATS = [
    'knockout',
    'league',
    'round_robin',
    'group_knockout',
];
exports.MATCH_TYPES = ['T10', 'T20', 'CUSTOM'];
exports.BALL_TYPES = [
    'red_tennis',
    'green_tennis',
    'leather_ball',
    'other',
];
exports.MATCH_STATUSES = [
    'scheduled',
    'toss',
    'in_progress',
    'innings_break',
    'completed',
    'abandoned',
    'super_over',
];
exports.DISMISSAL_TYPES = [
    'bowled',
    'caught',
    'lbw',
    'run_out',
    'stumped',
    'hit_wicket',
    'retired_hurt',
    'obstructing_field',
    'timed_out',
    'handled_ball',
];
exports.EXTRA_TYPES = [
    'none',
    'wide',
    'no_ball',
    'bye',
    'leg_bye',
    'penalty',
];
exports.NOTIFICATION_CHANNELS = ['email', 'whatsapp'];
exports.NOTIFICATION_STATUSES = [
    'pending',
    'processing',
    'sent',
    'delivered',
    'read',
    'failed',
    'cancelled',
    'opted_out',
];
exports.DEFAULT_FEATURE_FLAGS = {
    enableExperimentalWhatsapp: false,
    enableSmsNotifications: false,
    enableAutoPointsTableSync: true,
    enablePublicRegistration: true,
    maintenanceMode: false,
};
//# sourceMappingURL=index.js.map