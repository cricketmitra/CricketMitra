/**
 * CricketMitra - Shared Zod Validation Schemas
 * English Validation Messages
 */
import { z } from 'zod';
export declare const phoneRegex: RegExp;
export declare const phoneSchema: z.ZodString;
export declare const emailSchema: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
export declare const tournamentSchema: z.ZodObject<{
    name: z.ZodString;
    locality_id: z.ZodString;
    venue_name: z.ZodString;
    start_date: z.ZodString;
    end_date: z.ZodString;
    registration_start_date: z.ZodString;
    registration_end_date: z.ZodString;
    entry_fee: z.ZodDefault<z.ZodNumber>;
    prize_first: z.ZodNumber;
    prize_second: z.ZodOptional<z.ZodNumber>;
    prize_third: z.ZodOptional<z.ZodNumber>;
    format: z.ZodEnum<["knockout", "league", "round_robin", "group_knockout"]>;
    match_type: z.ZodEnum<["T10", "T20", "CUSTOM"]>;
    overs: z.ZodNumber;
    ball_type: z.ZodEnum<["red_tennis", "green_tennis", "leather_ball", "other"]>;
    team_limit: z.ZodDefault<z.ZodNumber>;
    description: z.ZodDefault<z.ZodOptional<z.ZodString>>;
    contact_number: z.ZodString;
    rules: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
}, "strip", z.ZodTypeAny, {
    overs: number;
    name: string;
    locality_id: string;
    venue_name: string;
    start_date: string;
    end_date: string;
    registration_start_date: string;
    registration_end_date: string;
    entry_fee: number;
    prize_first: number;
    format: "knockout" | "league" | "round_robin" | "group_knockout";
    match_type: "T10" | "T20" | "CUSTOM";
    ball_type: "red_tennis" | "green_tennis" | "leather_ball" | "other";
    team_limit: number;
    description: string;
    contact_number: string;
    rules: string[];
    prize_second?: number | undefined;
    prize_third?: number | undefined;
}, {
    overs: number;
    name: string;
    locality_id: string;
    venue_name: string;
    start_date: string;
    end_date: string;
    registration_start_date: string;
    registration_end_date: string;
    prize_first: number;
    format: "knockout" | "league" | "round_robin" | "group_knockout";
    match_type: "T10" | "T20" | "CUSTOM";
    ball_type: "red_tennis" | "green_tennis" | "leather_ball" | "other";
    contact_number: string;
    entry_fee?: number | undefined;
    prize_second?: number | undefined;
    prize_third?: number | undefined;
    team_limit?: number | undefined;
    description?: string | undefined;
    rules?: string[] | undefined;
}>;
export declare const teamSchema: z.ZodObject<{
    name: z.ZodString;
    short_name: z.ZodString;
    city: z.ZodString;
    district: z.ZodDefault<z.ZodString>;
    contact_number: z.ZodString;
}, "strip", z.ZodTypeAny, {
    name: string;
    contact_number: string;
    short_name: string;
    city: string;
    district: string;
}, {
    name: string;
    contact_number: string;
    short_name: string;
    city: string;
    district?: string | undefined;
}>;
export declare const playerSchema: z.ZodObject<{
    full_name: z.ZodString;
    phone: z.ZodOptional<z.ZodString>;
    batting_style: z.ZodEnum<["Right-hand bat", "Left-hand bat"]>;
    bowling_style: z.ZodEnum<["Right-arm medium", "Right-arm fast", "Right-arm spin", "Left-arm spin", "Left-arm fast", "None"]>;
    playing_role: z.ZodEnum<["Top-order Batsman", "Middle-order Batsman", "Wicketkeeper Batsman", "Batsman", "Top-order Batter", "Middle-order Batter", "Wicketkeeper Batter", "All-rounder", "Bowler"]>;
    city: z.ZodString;
}, "strip", z.ZodTypeAny, {
    city: string;
    full_name: string;
    batting_style: "Right-hand bat" | "Left-hand bat";
    bowling_style: "Right-arm medium" | "Right-arm fast" | "Right-arm spin" | "Left-arm spin" | "Left-arm fast" | "None";
    playing_role: "Top-order Batsman" | "Middle-order Batsman" | "Wicketkeeper Batsman" | "Batsman" | "Top-order Batter" | "Middle-order Batter" | "Wicketkeeper Batter" | "All-rounder" | "Bowler";
    phone?: string | undefined;
}, {
    city: string;
    full_name: string;
    batting_style: "Right-hand bat" | "Left-hand bat";
    bowling_style: "Right-arm medium" | "Right-arm fast" | "Right-arm spin" | "Left-arm spin" | "Left-arm fast" | "None";
    playing_role: "Top-order Batsman" | "Middle-order Batsman" | "Wicketkeeper Batsman" | "Batsman" | "Top-order Batter" | "Middle-order Batter" | "Wicketkeeper Batter" | "All-rounder" | "Bowler";
    phone?: string | undefined;
}>;
export declare const ballEventInputSchema: z.ZodObject<{
    id: z.ZodString;
    match_id: z.ZodString;
    innings: z.ZodUnion<[z.ZodLiteral<1>, z.ZodLiteral<2>]>;
    over_number: z.ZodNumber;
    ball_number_in_over: z.ZodNumber;
    bowler_id: z.ZodString;
    striker_id: z.ZodString;
    non_striker_id: z.ZodString;
    runs_bat: z.ZodNumber;
    extra_type: z.ZodEnum<["none", "wide", "no_ball", "bye", "leg_bye", "penalty"]>;
    extra_runs: z.ZodDefault<z.ZodNumber>;
    is_wicket: z.ZodDefault<z.ZodBoolean>;
    dismissal_type: z.ZodOptional<z.ZodEnum<["bowled", "caught", "lbw", "run_out", "stumped", "hit_wicket", "retired_hurt", "obstructing_field", "timed_out", "handled_ball"]>>;
    dismissed_player_id: z.ZodOptional<z.ZodString>;
    assisted_by_player_id: z.ZodOptional<z.ZodString>;
    is_legal_delivery: z.ZodBoolean;
    commentary: z.ZodOptional<z.ZodString>;
    timestamp: z.ZodString;
    idempotency_key: z.ZodString;
}, "strip", z.ZodTypeAny, {
    id: string;
    match_id: string;
    innings: 2 | 1;
    over_number: number;
    ball_number_in_over: number;
    bowler_id: string;
    striker_id: string;
    non_striker_id: string;
    runs_bat: number;
    extra_type: "none" | "wide" | "no_ball" | "bye" | "leg_bye" | "penalty";
    extra_runs: number;
    is_wicket: boolean;
    is_legal_delivery: boolean;
    timestamp: string;
    idempotency_key: string;
    dismissal_type?: "bowled" | "caught" | "lbw" | "run_out" | "stumped" | "hit_wicket" | "retired_hurt" | "obstructing_field" | "timed_out" | "handled_ball" | undefined;
    dismissed_player_id?: string | undefined;
    assisted_by_player_id?: string | undefined;
    commentary?: string | undefined;
}, {
    id: string;
    match_id: string;
    innings: 2 | 1;
    over_number: number;
    ball_number_in_over: number;
    bowler_id: string;
    striker_id: string;
    non_striker_id: string;
    runs_bat: number;
    extra_type: "none" | "wide" | "no_ball" | "bye" | "leg_bye" | "penalty";
    is_legal_delivery: boolean;
    timestamp: string;
    idempotency_key: string;
    extra_runs?: number | undefined;
    is_wicket?: boolean | undefined;
    dismissal_type?: "bowled" | "caught" | "lbw" | "run_out" | "stumped" | "hit_wicket" | "retired_hurt" | "obstructing_field" | "timed_out" | "handled_ball" | undefined;
    dismissed_player_id?: string | undefined;
    assisted_by_player_id?: string | undefined;
    commentary?: string | undefined;
}>;
export declare const notificationPreferenceSchema: z.ZodObject<{
    email_notifications: z.ZodDefault<z.ZodBoolean>;
    whatsapp_notifications: z.ZodDefault<z.ZodBoolean>;
    notify_match_reminders: z.ZodDefault<z.ZodBoolean>;
    notify_results: z.ZodDefault<z.ZodBoolean>;
    notify_tournament_news: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    email_notifications: boolean;
    whatsapp_notifications: boolean;
    notify_match_reminders: boolean;
    notify_results: boolean;
    notify_tournament_news: boolean;
}, {
    email_notifications?: boolean | undefined;
    whatsapp_notifications?: boolean | undefined;
    notify_match_reminders?: boolean | undefined;
    notify_results?: boolean | undefined;
    notify_tournament_news?: boolean | undefined;
}>;
export declare const adminLoginSchema: z.ZodObject<{
    loginId: z.ZodString;
    password: z.ZodString;
}, "strip", z.ZodTypeAny, {
    loginId: string;
    password: string;
}, {
    loginId: string;
    password: string;
}>;
//# sourceMappingURL=index.d.ts.map