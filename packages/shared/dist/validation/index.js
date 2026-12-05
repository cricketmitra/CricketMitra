"use strict";
/**
 * CricketMitra - Shared Zod Validation Schemas
 * English Validation Messages
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminLoginSchema = exports.notificationPreferenceSchema = exports.ballEventInputSchema = exports.playerSchema = exports.teamSchema = exports.tournamentSchema = exports.emailSchema = exports.phoneSchema = exports.phoneRegex = void 0;
const zod_1 = require("zod");
const index_1 = require("../constants/index");
// E.164 Indian phone format regex: +91 followed by 10 digits starting with 6, 7, 8, or 9
exports.phoneRegex = /^\+91[6-9]\d{9}$/;
exports.phoneSchema = zod_1.z
    .string()
    .trim()
    .regex(exports.phoneRegex, 'Please enter a valid Indian mobile number (e.g. +919876543210)');
exports.emailSchema = zod_1.z
    .string()
    .trim()
    .email('Please enter a valid email address')
    .optional()
    .or(zod_1.z.literal(''));
exports.tournamentSchema = zod_1.z.object({
    name: zod_1.z.string().min(3, 'Tournament name must be at least 3 characters').max(100),
    locality_id: zod_1.z.string().uuid('Please select a valid locality'),
    venue_name: zod_1.z.string().min(2, 'Please enter the venue/ground name').max(100),
    start_date: zod_1.z.string().min(10, 'Start date is required'),
    end_date: zod_1.z.string().min(10, 'End date is required'),
    registration_start_date: zod_1.z.string().min(10, 'Registration start date is required'),
    registration_end_date: zod_1.z.string().min(10, 'Registration end date is required'),
    entry_fee: zod_1.z.number().nonnegative('Entry fee cannot be negative').default(0),
    prize_first: zod_1.z.number().positive('First prize amount is required'),
    prize_second: zod_1.z.number().nonnegative().optional(),
    prize_third: zod_1.z.number().nonnegative().optional(),
    format: zod_1.z.enum(index_1.TOURNAMENT_FORMATS),
    match_type: zod_1.z.enum(index_1.MATCH_TYPES),
    overs: zod_1.z.number().int().min(1, 'Minimum 1 over required').max(50, 'Maximum 50 overs allowed'),
    ball_type: zod_1.z.enum(index_1.BALL_TYPES),
    team_limit: zod_1.z.number().int().min(2, 'Minimum 2 teams').max(64, 'Maximum 64 teams').default(16),
    description: zod_1.z.string().max(2000).optional().default(''),
    contact_number: exports.phoneSchema,
    rules: zod_1.z.array(zod_1.z.string()).default([]),
}).refine((data) => data.end_date >= data.start_date, {
    message: 'End date must be on or after start date',
    path: ['end_date'],
}).refine((data) => data.registration_end_date >= data.registration_start_date, {
    message: 'Registration end date must be on or after registration start date',
    path: ['registration_end_date'],
});
exports.teamSchema = zod_1.z.object({
    name: zod_1.z.string().min(2, 'Team name is required').max(60),
    short_name: zod_1.z.string().min(2, 'Short code (e.g. SSK)').max(6).toUpperCase(),
    city: zod_1.z.string().min(2, 'City/village name is required'),
    district: zod_1.z.string().default('Godda'),
    contact_number: exports.phoneSchema,
});
exports.playerSchema = zod_1.z.object({
    full_name: zod_1.z.string().min(2, 'Player full name is required').max(60),
    phone: exports.phoneSchema.optional().or(zod_1.z.literal('')),
    batting_style: zod_1.z.enum(['Right-hand bat', 'Left-hand bat']),
    bowling_style: zod_1.z.enum([
        'Right-arm medium',
        'Right-arm fast',
        'Right-arm spin',
        'Left-arm spin',
        'Left-arm fast',
        'None',
    ]),
    playing_role: zod_1.z.enum([
        'Top-order Batsman',
        'Middle-order Batsman',
        'Wicketkeeper Batsman',
        'Batsman',
        'Top-order Batter',
        'Middle-order Batter',
        'Wicketkeeper Batter',
        'All-rounder',
        'Bowler',
    ]),
    city: zod_1.z.string().min(2, 'Town/village is required'),
});
exports.ballEventInputSchema = zod_1.z.object({
    id: zod_1.z.string().uuid(),
    match_id: zod_1.z.string().uuid(),
    innings: zod_1.z.union([zod_1.z.literal(1), zod_1.z.literal(2)]),
    over_number: zod_1.z.number().int().nonnegative(),
    ball_number_in_over: zod_1.z.number().int().min(1).max(6),
    bowler_id: zod_1.z.string().uuid(),
    striker_id: zod_1.z.string().uuid(),
    non_striker_id: zod_1.z.string().uuid(),
    runs_bat: zod_1.z.number().int().min(0).max(6),
    extra_type: zod_1.z.enum(index_1.EXTRA_TYPES),
    extra_runs: zod_1.z.number().int().nonnegative().default(0),
    is_wicket: zod_1.z.boolean().default(false),
    dismissal_type: zod_1.z.enum(index_1.DISMISSAL_TYPES).optional(),
    dismissed_player_id: zod_1.z.string().uuid().optional(),
    assisted_by_player_id: zod_1.z.string().uuid().optional(),
    is_legal_delivery: zod_1.z.boolean(),
    commentary: zod_1.z.string().max(300).optional(),
    timestamp: zod_1.z.string(),
    idempotency_key: zod_1.z.string().min(8),
});
exports.notificationPreferenceSchema = zod_1.z.object({
    email_notifications: zod_1.z.boolean().default(true),
    whatsapp_notifications: zod_1.z.boolean().default(false),
    notify_match_reminders: zod_1.z.boolean().default(true),
    notify_results: zod_1.z.boolean().default(true),
    notify_tournament_news: zod_1.z.boolean().default(true),
});
exports.adminLoginSchema = zod_1.z.object({
    loginId: zod_1.z.string().trim().min(3, 'Admin Login ID or Email is required'),
    password: zod_1.z.string().trim().min(6, 'Admin password must be at least 6 characters'),
});
//# sourceMappingURL=index.js.map