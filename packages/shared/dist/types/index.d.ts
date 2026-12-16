/**
 * CricketMitra - Shared TypeScript Domain Types
 */
import { UserRole, TournamentStatus, TournamentFormat, MatchType, BallType, MatchStatus, DismissalType, ExtraType, NotificationChannel, NotificationStatus } from '../constants/index';
export interface Profile {
    id: string;
    phone: string;
    email: string | null;
    full_name: string;
    avatar_url: string | null;
    role: UserRole;
    is_phone_verified: boolean;
    is_email_verified: boolean;
    preferred_language: 'hi' | 'en';
    created_at: string;
    updated_at: string;
}
export interface UserPreferences {
    user_id: string;
    email_notifications: boolean;
    whatsapp_notifications: boolean;
    notify_match_reminders: boolean;
    notify_results: boolean;
    notify_tournament_news: boolean;
    created_at: string;
    updated_at: string;
}
export interface GeographicLocality {
    id: string;
    name: string;
    block: string;
    district: string;
    state: string;
    pincode: string;
    is_active: boolean;
    created_at: string;
}
export interface Venue {
    id: string;
    name: string;
    locality_id: string;
    address: string;
    pitch_type: 'matting' | 'turf' | 'soil' | 'cement';
    boundary_distance_meters?: number;
    latitude?: number;
    longitude?: number;
    is_verified: boolean;
    created_at: string;
}
export interface Tournament {
    id: string;
    name: string;
    slug: string;
    logo_url: string | null;
    banner_url: string | null;
    organizer_id: string;
    organizer_name?: string;
    locality_id: string;
    venue_name: string;
    start_date: string;
    end_date: string;
    registration_start_date: string;
    registration_end_date: string;
    entry_fee: number;
    advance_deposit_fee?: number;
    organizer_upi_id?: string;
    prize_first: number;
    prize_second?: number;
    prize_third?: number;
    prize_details: {
        first_prize: number;
        second_prize?: number;
        third_prize?: number;
        man_of_the_series?: string;
        winner_trophy?: string;
        best_batsman?: string;
        best_bowler?: string;
        organizer_upi_id?: string;
        organizer_upi_name?: string;
        advance_deposit_fee?: number;
        approval_state?: 'pending_approval' | 'approved' | 'rejected';
        lbw_rule?: string;
        free_hit_rule?: string;
        locality_rule?: string;
        other_awards?: string[];
    };
    format: TournamentFormat;
    match_type: MatchType;
    overs: number;
    ball_type: BallType;
    rules: string[];
    rules_hindi?: string[];
    allow_team_reentry?: boolean;
    team_reentry_fee?: number;
    allow_multi_team_player_in_same_tournament?: boolean;
    allow_player_multiple_tournaments?: boolean;
    team_limit: number;
    registered_teams_count: number;
    description: string;
    contact_number: string;
    status: TournamentStatus;
    created_at: string;
    updated_at: string;
}
export interface Team {
    id: string;
    name: string;
    short_name: string;
    slug: string;
    logo_url: string | null;
    city: string;
    district: string;
    captain_id: string | null;
    captain_name?: string;
    manager_id: string | null;
    manager_name?: string;
    matches_played: number;
    matches_won: number;
    matches_lost: number;
    matches_tied: number;
    created_at: string;
    updated_at: string;
}
export interface Player {
    id: string;
    user_id: string | null;
    full_name: string;
    slug: string;
    profile_photo_url: string | null;
    batting_style: 'Right-hand bat' | 'Left-hand bat';
    bowling_style: 'Right-arm medium' | 'Right-arm fast' | 'Right-arm spin' | 'Left-arm spin' | 'Left-arm fast' | 'None';
    playing_role: 'Top-order Batsman' | 'Middle-order Batsman' | 'Wicketkeeper Batsman' | 'Batsman' | 'Top-order Batter' | 'Middle-order Batter' | 'Wicketkeeper Batter' | 'All-rounder' | 'Bowler';
    city: string;
    phone?: string;
    whatsapp_number?: string;
    matches: number;
    innings: number;
    runs: number;
    highest_score: number;
    highest_score_not_out: boolean;
    batting_average: number;
    batting_strike_rate: number;
    fifties: number;
    hundreds: number;
    fours: number;
    sixes: number;
    wickets: number;
    overs_bowled: number;
    runs_conceded: number;
    bowling_average: number;
    bowling_economy: number;
    best_bowling_figures: string;
    catches: number;
    run_outs: number;
    stumpings: number;
    last_match_date?: string;
    last_match_opponent?: string;
    last_match_venue?: string;
    last_match_performance?: string;
    teams_played_for?: string[];
    venues_played_at?: string[];
    recent_matches?: {
        match_id: string;
        date: string;
        tournament: string;
        vs_team: string;
        venue: string;
        runs: number;
        balls: number;
        wickets: number;
        overs: number;
        runs_conceded: number;
        result: string;
    }[];
    created_at: string;
    updated_at: string;
}
export interface Match {
    id: string;
    tournament_id: string;
    tournament_name?: string;
    match_number: number;
    round_name?: string;
    team_a_id: string;
    team_a_name: string;
    team_a_logo?: string | null;
    team_b_id: string;
    team_b_name: string;
    team_b_logo?: string | null;
    venue: string;
    match_date: string;
    overs: number;
    match_type: MatchType;
    ball_type: BallType;
    toss_winner_team_id: string | null;
    toss_decision: 'bat' | 'bowl' | null;
    status: MatchStatus;
    current_innings: 1 | 2;
    winner_team_id: string | null;
    win_margin?: string;
    player_of_the_match_id: string | null;
    scorer_id: string | null;
    scorer_name?: string;
    youtube_stream_url?: string | null;
    created_at: string;
    updated_at: string;
}
export interface MatchScoreSnapshot {
    match_id: string;
    current_innings: 1 | 2;
    batting_team_id: string;
    batting_team_name: string;
    bowling_team_id: string;
    bowling_team_name: string;
    total_runs: number;
    total_wickets: number;
    legal_balls: number;
    overs_formatted: string;
    max_overs: number;
    target_runs?: number;
    runs_needed?: number;
    balls_remaining?: number;
    current_run_rate: number;
    required_run_rate?: number;
    current_striker: {
        player_id: string;
        player_name: string;
        runs: number;
        balls: number;
        fours: number;
        sixes: number;
        strike_rate: number;
    };
    current_non_striker: {
        player_id: string;
        player_name: string;
        runs: number;
        balls: number;
        fours: number;
        sixes: number;
        strike_rate: number;
    };
    current_bowler: {
        player_id: string;
        player_name: string;
        overs_formatted: string;
        legal_balls: number;
        maidens: number;
        runs_conceded: number;
        wickets: number;
        economy: number;
    };
    partnership: {
        runs: number;
        balls: number;
    };
    recent_balls: string[];
    is_free_hit?: boolean;
    current_over_runs?: number;
    status: MatchStatus;
    last_updated: string;
}
export interface BallEventInput {
    id: string;
    match_id: string;
    innings: 1 | 2;
    over_number: number;
    ball_number_in_over: number;
    bowler_id: string;
    striker_id: string;
    non_striker_id: string;
    runs_bat: number;
    extra_type: ExtraType;
    extra_runs: number;
    is_wicket: boolean;
    dismissal_type?: DismissalType;
    dismissed_player_id?: string;
    assisted_by_player_id?: string;
    is_legal_delivery: boolean;
    commentary?: string;
    timestamp: string;
    idempotency_key: string;
}
export interface StandingsRow {
    team_id: string;
    team_name: string;
    team_short_name: string;
    team_logo_url: string | null;
    played: number;
    won: number;
    lost: number;
    tied: number;
    no_result: number;
    points: number;
    runs_scored: number;
    overs_faced: number;
    runs_conceded: number;
    overs_bowled: number;
    net_run_rate: number;
    rank: number;
}
export interface NotificationEvent {
    id: string;
    tournament_id?: string;
    match_id?: string;
    event_type: 'tournament_published' | 'registration_opened' | 'registration_closed' | 'fixture_announced' | 'match_reminder' | 'match_started' | 'innings_break' | 'match_completed' | 'scorer_assigned' | 'tournament_alert';
    title: string;
    message_hi: string;
    message_en: string;
    metadata?: Record<string, unknown>;
    created_at: string;
}
export interface NotificationJob {
    id: string;
    event_id: string;
    recipient_user_id: string;
    recipient_phone?: string;
    recipient_email?: string;
    channel: NotificationChannel;
    status: NotificationStatus;
    retry_count: number;
    error_message?: string;
    idempotency_key: string;
    created_at: string;
    updated_at: string;
}
export interface OrganizerWhatsAppConnection {
    organizer_id: string;
    phone_number: string;
    session_id: string;
    status: 'disconnected' | 'connecting' | 'connected' | 'expired' | 'banned';
    last_connected_at: string | null;
    risk_accepted_at: string | null;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}
//# sourceMappingURL=index.d.ts.map