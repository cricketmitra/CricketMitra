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
    format: z.ZodEnum<{
        knockout: "knockout";
        league: "league";
        round_robin: "round_robin";
        group_knockout: "group_knockout";
    }>;
    match_type: z.ZodEnum<{
        T10: "T10";
        T20: "T20";
        CUSTOM: "CUSTOM";
    }>;
    overs: z.ZodNumber;
    ball_type: z.ZodEnum<{
        red_tennis: "red_tennis";
        green_tennis: "green_tennis";
        leather_ball: "leather_ball";
        other: "other";
    }>;
    team_limit: z.ZodDefault<z.ZodNumber>;
    description: z.ZodDefault<z.ZodOptional<z.ZodString>>;
    contact_number: z.ZodString;
    rules: z.ZodDefault<z.ZodArray<z.ZodString>>;
}, z.core.$strip>;
export declare const teamSchema: z.ZodObject<{
    name: z.ZodString;
    short_name: z.ZodString;
    city: z.ZodString;
    district: z.ZodDefault<z.ZodString>;
    contact_number: z.ZodString;
}, z.core.$strip>;
export declare const playerSchema: z.ZodObject<{
    full_name: z.ZodString;
    phone: z.ZodUnion<[z.ZodOptional<z.ZodString>, z.ZodLiteral<"">]>;
    batting_style: z.ZodEnum<{
        "Right-hand bat": "Right-hand bat";
        "Left-hand bat": "Left-hand bat";
    }>;
    bowling_style: z.ZodEnum<{
        "Right-arm medium": "Right-arm medium";
        "Right-arm fast": "Right-arm fast";
        "Right-arm spin": "Right-arm spin";
        "Left-arm spin": "Left-arm spin";
        "Left-arm fast": "Left-arm fast";
        None: "None";
    }>;
    playing_role: z.ZodEnum<{
        "Top-order Batsman": "Top-order Batsman";
        "Middle-order Batsman": "Middle-order Batsman";
        "Wicketkeeper Batsman": "Wicketkeeper Batsman";
        Batsman: "Batsman";
        "Top-order Batter": "Top-order Batter";
        "Middle-order Batter": "Middle-order Batter";
        "Wicketkeeper Batter": "Wicketkeeper Batter";
        "All-rounder": "All-rounder";
        Bowler: "Bowler";
    }>;
    city: z.ZodString;
}, z.core.$strip>;
export declare const ballEventInputSchema: z.ZodObject<{
    id: z.ZodString;
    match_id: z.ZodString;
    innings: z.ZodUnion<readonly [z.ZodLiteral<1>, z.ZodLiteral<2>]>;
    over_number: z.ZodNumber;
    ball_number_in_over: z.ZodNumber;
    bowler_id: z.ZodString;
    striker_id: z.ZodString;
    non_striker_id: z.ZodString;
    runs_bat: z.ZodNumber;
    extra_type: z.ZodEnum<{
        none: "none";
        wide: "wide";
        no_ball: "no_ball";
        bye: "bye";
        leg_bye: "leg_bye";
        penalty: "penalty";
    }>;
    extra_runs: z.ZodDefault<z.ZodNumber>;
    is_wicket: z.ZodDefault<z.ZodBoolean>;
    dismissal_type: z.ZodOptional<z.ZodEnum<{
        bowled: "bowled";
        caught: "caught";
        lbw: "lbw";
        run_out: "run_out";
        stumped: "stumped";
        hit_wicket: "hit_wicket";
        retired_hurt: "retired_hurt";
        obstructing_field: "obstructing_field";
        timed_out: "timed_out";
        handled_ball: "handled_ball";
    }>>;
    dismissed_player_id: z.ZodOptional<z.ZodString>;
    assisted_by_player_id: z.ZodOptional<z.ZodString>;
    is_legal_delivery: z.ZodBoolean;
    commentary: z.ZodOptional<z.ZodString>;
    timestamp: z.ZodString;
    idempotency_key: z.ZodString;
}, z.core.$strip>;
export declare const notificationPreferenceSchema: z.ZodObject<{
    email_notifications: z.ZodDefault<z.ZodBoolean>;
    whatsapp_notifications: z.ZodDefault<z.ZodBoolean>;
    notify_match_reminders: z.ZodDefault<z.ZodBoolean>;
    notify_results: z.ZodDefault<z.ZodBoolean>;
    notify_tournament_news: z.ZodDefault<z.ZodBoolean>;
}, z.core.$strip>;
export declare const adminLoginSchema: z.ZodObject<{
    loginId: z.ZodString;
    password: z.ZodString;
}, z.core.$strip>;
//# sourceMappingURL=index.d.ts.map