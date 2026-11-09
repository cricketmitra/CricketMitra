/**
 * CricketMitra - Shared Constants
 * Brand, Geography Defaults, and Domain Enums
 */

export const BRAND_COLORS = {
  deepEmerald: '#102D24',
  actionGreen: '#16A36A',
  gold: '#F4B942',
  lightBg: '#F4F7F5',
  white: '#FFFFFF',
  darkText: '#17221D',
} as const;

export const BRAND_INFO = {
  name: 'CricketMitra',
  hindiName: 'CricketMitra',
  hindiTagline: 'Your Cricket, Your Community.',
  englishTagline: 'Your Cricket, Your Community.',
  defaultCountryCode: '+91',
} as const;

export const INITIAL_LOCATION = {
  locality: 'Sarotiya',
  block: 'Mahagama',
  district: 'Godda',
  state: 'Jharkhand',
  pincode: '814165',
  latitude: 25.0185,
  longitude: 87.3129,
} as const;

export const USER_ROLES = [
  'admin',
  'organizer',
  'scorer',
  'team_manager',
  'player',
  'visitor',
] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const TOURNAMENT_STATUSES = [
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
] as const;
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number];

export const TOURNAMENT_FORMATS = [
  'knockout',
  'league',
  'round_robin',
  'group_knockout',
] as const;
export type TournamentFormat = (typeof TOURNAMENT_FORMATS)[number];

export const MATCH_TYPES = ['T10', 'T20', 'CUSTOM'] as const;
export type MatchType = (typeof MATCH_TYPES)[number];

export const BALL_TYPES = [
  'red_tennis',
  'green_tennis',
  'leather_ball',
  'other',
] as const;
export type BallType = (typeof BALL_TYPES)[number];

export const MATCH_STATUSES = [
  'scheduled',
  'toss',
  'in_progress',
  'innings_break',
  'completed',
  'abandoned',
  'super_over',
] as const;
export type MatchStatus = (typeof MATCH_STATUSES)[number];

export const DISMISSAL_TYPES = [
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
] as const;
export type DismissalType = (typeof DISMISSAL_TYPES)[number];

export const EXTRA_TYPES = [
  'none',
  'wide',
  'no_ball',
  'bye',
  'leg_bye',
  'penalty',
] as const;
export type ExtraType = (typeof EXTRA_TYPES)[number];

export const NOTIFICATION_CHANNELS = ['email', 'whatsapp'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const NOTIFICATION_STATUSES = [
  'pending',
  'processing',
  'sent',
  'delivered',
  'read',
  'failed',
  'cancelled',
  'opted_out',
] as const;
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

export const DEFAULT_FEATURE_FLAGS = {
  enableExperimentalWhatsapp: false,
  enableSmsNotifications: false,
  enableAutoPointsTableSync: true,
  enablePublicRegistration: true,
  maintenanceMode: false,
} as const;
