/**
 * CricketMitra - Shared Constants
 * Brand, Geography Defaults, and Domain Enums
 */
export declare const BRAND_COLORS: {
    readonly deepEmerald: "#102D24";
    readonly actionGreen: "#16A36A";
    readonly gold: "#F4B942";
    readonly lightBg: "#F4F7F5";
    readonly white: "#FFFFFF";
    readonly darkText: "#17221D";
};
export declare const BRAND_INFO: {
    readonly name: "CricketMitra";
    readonly hindiName: "CricketMitra";
    readonly hindiTagline: "Your Cricket, Your Community.";
    readonly englishTagline: "Your Cricket, Your Community.";
    readonly defaultCountryCode: "+91";
};
export declare const INITIAL_LOCATION: {
    readonly locality: "Sarotiya";
    readonly block: "Mahagama";
    readonly district: "Godda";
    readonly state: "Jharkhand";
    readonly pincode: "814165";
    readonly latitude: 25.0185;
    readonly longitude: 87.3129;
};
export declare const USER_ROLES: readonly ["admin", "organizer", "scorer", "team_manager", "player", "visitor"];
export type UserRole = (typeof USER_ROLES)[number];
export declare const TOURNAMENT_STATUSES: readonly ["draft", "published", "registration_open", "registration_closed", "ongoing", "completed", "postponed", "cancelled", "hidden", "suspended"];
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number];
export declare const TOURNAMENT_FORMATS: readonly ["knockout", "league", "round_robin", "group_knockout"];
export type TournamentFormat = (typeof TOURNAMENT_FORMATS)[number];
export declare const MATCH_TYPES: readonly ["T10", "T20", "CUSTOM"];
export type MatchType = (typeof MATCH_TYPES)[number];
export declare const BALL_TYPES: readonly ["red_tennis", "green_tennis", "leather_ball", "other"];
export type BallType = (typeof BALL_TYPES)[number];
export declare const MATCH_STATUSES: readonly ["scheduled", "toss", "in_progress", "innings_break", "completed", "abandoned", "super_over"];
export type MatchStatus = (typeof MATCH_STATUSES)[number];
export declare const DISMISSAL_TYPES: readonly ["bowled", "caught", "lbw", "run_out", "stumped", "hit_wicket", "retired_hurt", "obstructing_field", "timed_out", "handled_ball"];
export type DismissalType = (typeof DISMISSAL_TYPES)[number];
export declare const EXTRA_TYPES: readonly ["none", "wide", "no_ball", "bye", "leg_bye", "penalty"];
export type ExtraType = (typeof EXTRA_TYPES)[number];
export declare const NOTIFICATION_CHANNELS: readonly ["email", "whatsapp"];
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];
export declare const NOTIFICATION_STATUSES: readonly ["pending", "processing", "sent", "delivered", "read", "failed", "cancelled", "opted_out"];
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];
export declare const DEFAULT_FEATURE_FLAGS: {
    readonly enableExperimentalWhatsapp: false;
    readonly enableSmsNotifications: false;
    readonly enableAutoPointsTableSync: true;
    readonly enablePublicRegistration: true;
    readonly maintenanceMode: false;
};
//# sourceMappingURL=index.d.ts.map