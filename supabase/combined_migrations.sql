-- ====================================================================
-- CricketMitra (क्रिकेट का अपना साथी) – 001_initial_schema.sql
-- Complete Normalized PostgreSQL Schema with Cost & Index Optimizations
-- ====================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- --------------------------------------------------------------------
-- ENUM TYPES
-- --------------------------------------------------------------------
CREATE TYPE user_role AS ENUM (
  'admin',
  'organizer',
  'scorer',
  'team_manager',
  'player',
  'visitor'
);

CREATE TYPE tournament_status AS ENUM (
  'draft',
  'published',
  'registration_open',
  'registration_closed',
  'ongoing',
  'completed',
  'postponed',
  'cancelled',
  'hidden',
  'suspended'
);

CREATE TYPE tournament_format AS ENUM (
  'knockout',
  'league',
  'round_robin',
  'group_knockout'
);

CREATE TYPE match_type AS ENUM ('T10', 'T20', 'CUSTOM');

CREATE TYPE ball_type AS ENUM (
  'red_tennis',
  'green_tennis',
  'leather_ball',
  'other'
);

CREATE TYPE match_status AS ENUM (
  'scheduled',
  'toss',
  'in_progress',
  'innings_break',
  'completed',
  'abandoned',
  'super_over'
);

CREATE TYPE dismissal_type AS ENUM (
  'bowled',
  'caught',
  'lbw',
  'run_out',
  'stumped',
  'hit_wicket',
  'retired_hurt',
  'obstructing_field',
  'timed_out',
  'handled_ball'
);

CREATE TYPE extra_type AS ENUM (
  'none',
  'wide',
  'no_ball',
  'bye',
  'leg_bye',
  'penalty'
);

CREATE TYPE notification_channel AS ENUM ('email', 'whatsapp');

CREATE TYPE notification_status AS ENUM (
  'pending',
  'processing',
  'sent',
  'delivered',
  'read',
  'failed',
  'cancelled',
  'opted_out'
);

-- --------------------------------------------------------------------
-- 1. AUTHENTICATION & PROFILES
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  phone VARCHAR(20) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE,
  full_name VARCHAR(100) NOT NULL,
  avatar_url TEXT,
  role user_role DEFAULT 'visitor'::user_role NOT NULL,
  is_phone_verified BOOLEAN DEFAULT FALSE NOT NULL,
  is_email_verified BOOLEAN DEFAULT FALSE NOT NULL,
  preferred_language VARCHAR(5) DEFAULT 'hi' NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role user_role NOT NULL,
  granted_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  granted_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  UNIQUE(user_id, role)
);

CREATE TABLE IF NOT EXISTS verified_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  contact_type VARCHAR(10) NOT NULL CHECK (contact_type IN ('phone', 'email')),
  contact_value VARCHAR(255) NOT NULL,
  verified_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(user_id, contact_type, contact_value)
);

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  email_notifications BOOLEAN DEFAULT TRUE NOT NULL,
  whatsapp_notifications BOOLEAN DEFAULT FALSE NOT NULL,
  notify_match_reminders BOOLEAN DEFAULT TRUE NOT NULL,
  notify_results BOOLEAN DEFAULT TRUE NOT NULL,
  notify_tournament_news BOOLEAN DEFAULT TRUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS user_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  push_token TEXT NOT NULL,
  device_platform VARCHAR(20) DEFAULT 'android' NOT NULL,
  last_seen_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(user_id, push_token)
);

-- --------------------------------------------------------------------
-- 2. GEOGRAPHY & VENUES (Initialized with Godda, Mahagama, Sarotiya)
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS districts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(name, state)
);

CREATE TABLE IF NOT EXISTS blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  district_id UUID NOT NULL REFERENCES districts(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(district_id, name)
);

CREATE TABLE IF NOT EXISTS localities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  block_id UUID NOT NULL REFERENCES blocks(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  pincode VARCHAR(10) NOT NULL,
  latitude DECIMAL(9, 6),
  longitude DECIMAL(9, 6),
  is_active BOOLEAN DEFAULT TRUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(block_id, name, pincode)
);

CREATE TABLE IF NOT EXISTS venues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  locality_id UUID NOT NULL REFERENCES localities(id) ON DELETE CASCADE,
  name VARCHAR(150) NOT NULL,
  address TEXT NOT NULL,
  pitch_type VARCHAR(50) DEFAULT 'soil' NOT NULL,
  boundary_distance_meters INT DEFAULT 65,
  latitude DECIMAL(9, 6),
  longitude DECIMAL(9, 6),
  is_verified BOOLEAN DEFAULT TRUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- --------------------------------------------------------------------
-- 3. ORGANIZERS
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS organizer_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  organization_name VARCHAR(150) NOT NULL,
  contact_phone VARCHAR(20) NOT NULL,
  contact_email VARCHAR(255),
  address TEXT,
  is_verified BOOLEAN DEFAULT FALSE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS organizer_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id UUID NOT NULL REFERENCES organizer_profiles(id) ON DELETE CASCADE,
  status VARCHAR(20) DEFAULT 'pending' NOT NULL,
  reviewed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- --------------------------------------------------------------------
-- 4. CRICKET: TOURNAMENTS, TEAMS, PLAYERS
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tournaments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(150) NOT NULL,
  slug VARCHAR(180) UNIQUE NOT NULL,
  logo_url TEXT,
  banner_url TEXT,
  organizer_id UUID NOT NULL REFERENCES organizer_profiles(id) ON DELETE CASCADE,
  locality_id UUID NOT NULL REFERENCES localities(id) ON DELETE RESTRICT,
  venue_name VARCHAR(150) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  registration_start_date DATE NOT NULL,
  registration_end_date DATE NOT NULL,
  entry_fee NUMERIC(10, 2) DEFAULT 0.00 NOT NULL,
  prize_first NUMERIC(10, 2) NOT NULL,
  prize_second NUMERIC(10, 2) DEFAULT 0.00,
  prize_third NUMERIC(10, 2) DEFAULT 0.00,
  prize_details JSONB DEFAULT '{}'::JSONB NOT NULL,
  format tournament_format DEFAULT 'knockout'::tournament_format NOT NULL,
  match_type match_type DEFAULT 'T20'::match_type NOT NULL,
  overs INT DEFAULT 20 NOT NULL,
  ball_type ball_type DEFAULT 'green_tennis'::ball_type NOT NULL,
  rules JSONB DEFAULT '[]'::JSONB NOT NULL,
  team_limit INT DEFAULT 16 NOT NULL,
  registered_teams_count INT DEFAULT 0 NOT NULL,
  description TEXT DEFAULT '' NOT NULL,
  contact_number VARCHAR(20) NOT NULL,
  status tournament_status DEFAULT 'published'::tournament_status NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS tournament_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  rule_text TEXT NOT NULL,
  rule_order INT DEFAULT 0 NOT NULL
);

CREATE TABLE IF NOT EXISTS teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  short_name VARCHAR(6) NOT NULL,
  slug VARCHAR(120) UNIQUE NOT NULL,
  logo_url TEXT,
  city VARCHAR(100) NOT NULL,
  district VARCHAR(100) DEFAULT 'Godda' NOT NULL,
  captain_id UUID,
  manager_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  contact_phone VARCHAR(20),
  matches_played INT DEFAULT 0 NOT NULL,
  matches_won INT DEFAULT 0 NOT NULL,
  matches_lost INT DEFAULT 0 NOT NULL,
  matches_tied INT DEFAULT 0 NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES profiles(id) ON DELETE SET NULL,
  full_name VARCHAR(100) NOT NULL,
  slug VARCHAR(120) UNIQUE NOT NULL,
  profile_photo_url TEXT,
  batting_style VARCHAR(30) DEFAULT 'Right-hand bat' NOT NULL,
  bowling_style VARCHAR(30) DEFAULT 'Right-arm medium' NOT NULL,
  playing_role VARCHAR(40) DEFAULT 'All-rounder' NOT NULL,
  city VARCHAR(100) NOT NULL,
  matches INT DEFAULT 0 NOT NULL,
  innings INT DEFAULT 0 NOT NULL,
  runs INT DEFAULT 0 NOT NULL,
  highest_score INT DEFAULT 0 NOT NULL,
  highest_score_not_out BOOLEAN DEFAULT FALSE NOT NULL,
  batting_average NUMERIC(6, 2) DEFAULT 0.00 NOT NULL,
  batting_strike_rate NUMERIC(6, 2) DEFAULT 0.00 NOT NULL,
  fifties INT DEFAULT 0 NOT NULL,
  hundreds INT DEFAULT 0 NOT NULL,
  fours INT DEFAULT 0 NOT NULL,
  sixes INT DEFAULT 0 NOT NULL,
  wickets INT DEFAULT 0 NOT NULL,
  overs_bowled NUMERIC(6, 1) DEFAULT 0.0 NOT NULL,
  runs_conceded INT DEFAULT 0 NOT NULL,
  bowling_average NUMERIC(6, 2) DEFAULT 0.00 NOT NULL,
  bowling_economy NUMERIC(6, 2) DEFAULT 0.00 NOT NULL,
  best_bowling_figures VARCHAR(20) DEFAULT '0/0' NOT NULL,
  catches INT DEFAULT 0 NOT NULL,
  run_outs INT DEFAULT 0 NOT NULL,
  stumpings INT DEFAULT 0 NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE teams ADD CONSTRAINT fk_captain FOREIGN KEY (captain_id) REFERENCES players(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS team_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  jersey_number INT,
  role VARCHAR(40) DEFAULT 'Player' NOT NULL,
  is_captain BOOLEAN DEFAULT FALSE NOT NULL,
  is_vice_captain BOOLEAN DEFAULT FALSE NOT NULL,
  joined_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(team_id, player_id)
);

CREATE TABLE IF NOT EXISTS tournament_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  registered_by_user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  status VARCHAR(20) DEFAULT 'approved' NOT NULL,
  payment_status VARCHAR(20) DEFAULT 'unpaid' NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(tournament_id, team_id)
);

CREATE TABLE IF NOT EXISTS tournament_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  group_name VARCHAR(10) DEFAULT 'A' NOT NULL,
  seed_number INT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(tournament_id, team_id)
);

CREATE TABLE IF NOT EXISTS player_team_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  tournament_id UUID REFERENCES tournaments(id) ON DELETE CASCADE,
  year INT NOT NULL,
  role VARCHAR(40),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- --------------------------------------------------------------------
-- 5. MATCHES, BALL EVENTS, SCORE SNAPSHOTS
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  match_number INT NOT NULL,
  round_name VARCHAR(100) DEFAULT 'League Match' NOT NULL,
  team_a_id UUID NOT NULL REFERENCES teams(id) ON DELETE RESTRICT,
  team_b_id UUID NOT NULL REFERENCES teams(id) ON DELETE RESTRICT,
  venue VARCHAR(150) NOT NULL,
  match_date TIMESTAMPTZ NOT NULL,
  overs INT DEFAULT 20 NOT NULL,
  match_type match_type DEFAULT 'T20'::match_type NOT NULL,
  ball_type ball_type DEFAULT 'green_tennis'::ball_type NOT NULL,
  toss_winner_team_id UUID REFERENCES teams(id) ON DELETE SET NULL,
  toss_decision VARCHAR(10) CHECK (toss_decision IN ('bat', 'bowl')),
  status match_status DEFAULT 'scheduled'::match_status NOT NULL,
  current_innings SMALLINT DEFAULT 1 NOT NULL,
  winner_team_id UUID REFERENCES teams(id) ON DELETE SET NULL,
  win_margin VARCHAR(100),
  player_of_the_match_id UUID REFERENCES players(id) ON DELETE SET NULL,
  scorer_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS match_squads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  is_in_playing_xi BOOLEAN DEFAULT TRUE NOT NULL,
  is_captain BOOLEAN DEFAULT FALSE NOT NULL,
  is_wicketkeeper BOOLEAN DEFAULT FALSE NOT NULL,
  UNIQUE(match_id, player_id)
);

CREATE TABLE IF NOT EXISTS match_innings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  innings_number SMALLINT NOT NULL CHECK (innings_number IN (1, 2)),
  batting_team_id UUID NOT NULL REFERENCES teams(id) ON DELETE RESTRICT,
  bowling_team_id UUID NOT NULL REFERENCES teams(id) ON DELETE RESTRICT,
  total_runs INT DEFAULT 0 NOT NULL,
  total_wickets INT DEFAULT 0 NOT NULL,
  legal_balls INT DEFAULT 0 NOT NULL,
  overs_formatted VARCHAR(10) DEFAULT '0.0' NOT NULL,
  target_runs INT,
  is_completed BOOLEAN DEFAULT FALSE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(match_id, innings_number)
);

CREATE TABLE IF NOT EXISTS match_ball_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  innings SMALLINT NOT NULL CHECK (innings IN (1, 2)),
  over_number INT NOT NULL,
  ball_number_in_over INT NOT NULL CHECK (ball_number_in_over BETWEEN 1 AND 6),
  bowler_id UUID NOT NULL REFERENCES players(id) ON DELETE RESTRICT,
  striker_id UUID NOT NULL REFERENCES players(id) ON DELETE RESTRICT,
  non_striker_id UUID NOT NULL REFERENCES players(id) ON DELETE RESTRICT,
  runs_bat INT DEFAULT 0 NOT NULL CHECK (runs_bat BETWEEN 0 AND 6),
  extra_type extra_type DEFAULT 'none'::extra_type NOT NULL,
  extra_runs INT DEFAULT 0 NOT NULL,
  is_wicket BOOLEAN DEFAULT FALSE NOT NULL,
  dismissal_type dismissal_type,
  dismissed_player_id UUID REFERENCES players(id) ON DELETE SET NULL,
  assisted_by_player_id UUID REFERENCES players(id) ON DELETE SET NULL,
  is_legal_delivery BOOLEAN DEFAULT TRUE NOT NULL,
  commentary TEXT,
  timestamp TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  idempotency_key VARCHAR(64) UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS match_score_snapshots (
  match_id UUID PRIMARY KEY REFERENCES matches(id) ON DELETE CASCADE,
  snapshot JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS match_officials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  official_name VARCHAR(100) NOT NULL,
  role VARCHAR(50) DEFAULT 'umpire' NOT NULL
);

-- --------------------------------------------------------------------
-- 6. STATISTICS & STANDINGS
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS player_match_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  runs_scored INT DEFAULT 0 NOT NULL,
  balls_faced INT DEFAULT 0 NOT NULL,
  fours INT DEFAULT 0 NOT NULL,
  sixes INT DEFAULT 0 NOT NULL,
  overs_bowled NUMERIC(4, 1) DEFAULT 0.0 NOT NULL,
  maidens INT DEFAULT 0 NOT NULL,
  runs_conceded INT DEFAULT 0 NOT NULL,
  wickets INT DEFAULT 0 NOT NULL,
  catches INT DEFAULT 0 NOT NULL,
  run_outs INT DEFAULT 0 NOT NULL,
  stumpings INT DEFAULT 0 NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(match_id, player_id)
);

CREATE TABLE IF NOT EXISTS team_tournament_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  played INT DEFAULT 0 NOT NULL,
  won INT DEFAULT 0 NOT NULL,
  lost INT DEFAULT 0 NOT NULL,
  tied INT DEFAULT 0 NOT NULL,
  no_result INT DEFAULT 0 NOT NULL,
  points INT DEFAULT 0 NOT NULL,
  runs_scored INT DEFAULT 0 NOT NULL,
  overs_faced NUMERIC(6, 1) DEFAULT 0.0 NOT NULL,
  runs_conceded INT DEFAULT 0 NOT NULL,
  overs_bowled NUMERIC(6, 1) DEFAULT 0.0 NOT NULL,
  net_run_rate NUMERIC(6, 3) DEFAULT 0.000 NOT NULL,
  rank INT DEFAULT 0 NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(tournament_id, team_id)
);

-- --------------------------------------------------------------------
-- 7. WHATSAPP & EMAIL NOTIFICATIONS
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS organizer_whatsapp_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id UUID UNIQUE NOT NULL REFERENCES organizer_profiles(id) ON DELETE CASCADE,
  phone_number VARCHAR(20) NOT NULL,
  session_id VARCHAR(100) UNIQUE NOT NULL,
  status VARCHAR(20) DEFAULT 'disconnected' NOT NULL,
  last_connected_at TIMESTAMPTZ,
  risk_accepted_at TIMESTAMPTZ,
  is_active BOOLEAN DEFAULT FALSE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS whatsapp_session_metadata (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id UUID UNIQUE NOT NULL REFERENCES organizer_whatsapp_connections(id) ON DELETE CASCADE,
  session_data_encrypted TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS whatsapp_message_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id UUID NOT NULL REFERENCES organizer_profiles(id) ON DELETE CASCADE,
  recipient_phone VARCHAR(20) NOT NULL,
  message_text TEXT NOT NULL,
  template_name VARCHAR(100),
  status notification_status DEFAULT 'pending'::notification_status NOT NULL,
  error_details TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS whatsapp_opt_ins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  phone_number VARCHAR(20) UNIQUE NOT NULL,
  consented_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  source VARCHAR(50) DEFAULT 'web_profile' NOT NULL
);

CREATE TABLE IF NOT EXISTS whatsapp_opt_outs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_number VARCHAR(20) UNIQUE NOT NULL,
  opted_out_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  reason TEXT
);

CREATE TABLE IF NOT EXISTS email_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL,
  is_unsubscribed BOOLEAN DEFAULT FALSE NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS email_message_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_email VARCHAR(255) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  status notification_status DEFAULT 'sent'::notification_status NOT NULL,
  provider_message_id VARCHAR(150),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS notification_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID REFERENCES tournaments(id) ON DELETE CASCADE,
  match_id UUID REFERENCES matches(id) ON DELETE CASCADE,
  event_type VARCHAR(60) NOT NULL,
  title VARCHAR(150) NOT NULL,
  message_hi TEXT NOT NULL,
  message_en TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS notification_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES notification_events(id) ON DELETE CASCADE,
  recipient_user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  recipient_phone VARCHAR(20),
  recipient_email VARCHAR(255),
  channel notification_channel NOT NULL,
  status notification_status DEFAULT 'pending'::notification_status NOT NULL,
  retry_count INT DEFAULT 0 NOT NULL,
  error_message TEXT,
  idempotency_key VARCHAR(100) UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS notification_delivery_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID NOT NULL REFERENCES notification_jobs(id) ON DELETE CASCADE,
  channel notification_channel NOT NULL,
  status notification_status NOT NULL,
  provider_response TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS notification_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  tournament_id UUID REFERENCES tournaments(id) ON DELETE CASCADE,
  team_id UUID REFERENCES teams(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(user_id, tournament_id, team_id)
);

-- --------------------------------------------------------------------
-- 8. PLATFORM, AUDIT & MODERATION
-- --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS content_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  target_type VARCHAR(50) NOT NULL,
  target_id UUID NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(20) DEFAULT 'pending' NOT NULL,
  reviewed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id VARCHAR(100) NOT NULL,
  details JSONB DEFAULT '{}'::JSONB NOT NULL,
  ip_address VARCHAR(50),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS platform_settings (
  key VARCHAR(100) PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS feature_flags (
  flag_name VARCHAR(100) PRIMARY KEY,
  is_enabled BOOLEAN DEFAULT FALSE NOT NULL,
  description TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- --------------------------------------------------------------------
-- 9. PERFORMANCE INDEXES (Optimized for Free-tier cost & low latency)
-- --------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_tournaments_status ON tournaments(status);
CREATE INDEX IF NOT EXISTS idx_tournaments_locality ON tournaments(locality_id);
CREATE INDEX IF NOT EXISTS idx_tournaments_dates ON tournaments(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_tournaments_organizer ON tournaments(organizer_id);
CREATE INDEX IF NOT EXISTS idx_matches_tournament ON matches(tournament_id);
CREATE INDEX IF NOT EXISTS idx_matches_status ON matches(status);
CREATE INDEX IF NOT EXISTS idx_matches_date ON matches(match_date);
CREATE INDEX IF NOT EXISTS idx_match_ball_events_match_innings ON match_ball_events(match_id, innings, over_number);
CREATE INDEX IF NOT EXISTS idx_notification_jobs_status ON notification_jobs(status, channel);
CREATE INDEX IF NOT EXISTS idx_players_runs ON players(runs DESC);
CREATE INDEX IF NOT EXISTS idx_players_wickets ON players(wickets DESC);
CREATE INDEX IF NOT EXISTS idx_team_standings_points ON team_tournament_stats(tournament_id, points DESC, net_run_rate DESC);
-- ====================================================================
-- CricketMitra (क्रिकेट का अपना साथी) – 002_rls_policies.sql
-- Strict Row Level Security Policies for Data Isolation & Privacy
-- ====================================================================

-- Enable RLS across all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE verified_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE districts ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE localities ENABLE ROW LEVEL SECURITY;
ALTER TABLE venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizer_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_team_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_squads ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_innings ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_ball_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_score_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_officials ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_match_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_tournament_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizer_whatsapp_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_session_metadata ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_message_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_opt_ins ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_opt_outs ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_message_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_delivery_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE feature_flags ENABLE ROW LEVEL SECURITY;

-- --------------------------------------------------------------------
-- HELPER FUNCTIONS FOR AUTHORIZATION
-- --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'::user_role
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_organizer_owner(t_organizer_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.organizer_profiles
    WHERE id = t_organizer_id AND user_id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_assigned_scorer(target_match_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.matches
    WHERE id = target_match_id AND scorer_id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- --------------------------------------------------------------------
-- 1. PUBLIC READ ACCESS POLICIES
-- --------------------------------------------------------------------
CREATE POLICY "Public can view active geography"
  ON districts FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Public can view active blocks"
  ON blocks FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Public can view active localities"
  ON localities FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Public can view verified venues"
  ON venues FOR SELECT
  USING (is_verified = TRUE OR public.is_admin());

CREATE POLICY "Public can view published tournaments"
  ON tournaments FOR SELECT
  USING (
    status NOT IN ('draft', 'hidden') 
    OR public.is_organizer_owner(organizer_id) 
    OR public.is_admin()
  );

CREATE POLICY "Public can view tournament rules"
  ON tournament_rules FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view teams"
  ON teams FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view players"
  ON players FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view team roster"
  ON team_players FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view tournament teams"
  ON tournament_teams FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view matches"
  ON matches FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view match squads"
  ON match_squads FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view match innings"
  ON match_innings FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view ball by ball events"
  ON match_ball_events FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view match score snapshots"
  ON match_score_snapshots FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view player statistics"
  ON player_match_stats FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view tournament standings"
  ON team_tournament_stats FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view public platform settings"
  ON platform_settings FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view feature flags"
  ON feature_flags FOR SELECT
  USING (TRUE);

-- --------------------------------------------------------------------
-- 2. PROFILES & CONTACT PRIVACY POLICIES
-- --------------------------------------------------------------------
CREATE POLICY "Users can view and edit their own profile"
  ON profiles FOR ALL
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Admins have full access to profiles"
  ON profiles FOR ALL
  USING (public.is_admin());

CREATE POLICY "Users can manage their own preferences"
  ON user_preferences FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can manage their own devices"
  ON user_devices FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- --------------------------------------------------------------------
-- 3. ORGANIZER ACCESS POLICIES
-- --------------------------------------------------------------------
CREATE POLICY "Organizers can view and edit their own organizer profile"
  ON organizer_profiles FOR ALL
  USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Organizers can create tournaments"
  ON tournaments FOR INSERT
  WITH CHECK (public.is_organizer_owner(organizer_id) OR public.is_admin());

CREATE POLICY "Organizers can update their own tournaments"
  ON tournaments FOR UPDATE
  USING (public.is_organizer_owner(organizer_id) OR public.is_admin())
  WITH CHECK (public.is_organizer_owner(organizer_id) OR public.is_admin());

CREATE POLICY "Organizers can manage registrations for their tournaments"
  ON tournament_registrations FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM tournaments t
      WHERE t.id = tournament_id AND public.is_organizer_owner(t.organizer_id)
    )
    OR registered_by_user_id = auth.uid()
    OR public.is_admin()
  );

-- --------------------------------------------------------------------
-- 4. SCORER SCORING ACCESS POLICIES
-- --------------------------------------------------------------------
CREATE POLICY "Assigned scorers can insert ball events"
  ON match_ball_events FOR INSERT
  WITH CHECK (
    public.is_assigned_scorer(match_id) 
    OR public.is_admin()
  );

CREATE POLICY "Assigned scorers can update match score snapshots"
  ON match_score_snapshots FOR ALL
  USING (
    public.is_assigned_scorer(match_id)
    OR public.is_admin()
  )
  WITH CHECK (
    public.is_assigned_scorer(match_id)
    OR public.is_admin()
  );

CREATE POLICY "Assigned scorers can update match status"
  ON matches FOR UPDATE
  USING (
    scorer_id = auth.uid() 
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM tournaments t
      WHERE t.id = tournament_id AND public.is_organizer_owner(t.organizer_id)
    )
  );

-- --------------------------------------------------------------------
-- 5. WHATSAPP EXPERIMENTAL ISOLATION POLICIES (STRICT)
-- --------------------------------------------------------------------
CREATE POLICY "Organizers manage only their own WhatsApp connection"
  ON organizer_whatsapp_connections FOR ALL
  USING (public.is_organizer_owner(organizer_id) OR public.is_admin())
  WITH CHECK (public.is_organizer_owner(organizer_id) OR public.is_admin());

CREATE POLICY "WhatsApp session metadata isolated to connection owner"
  ON whatsapp_session_metadata FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM organizer_whatsapp_connections c
      WHERE c.id = connection_id AND public.is_organizer_owner(c.organizer_id)
    )
    OR public.is_admin()
  );

CREATE POLICY "Organizers view only their own WhatsApp message logs"
  ON whatsapp_message_logs FOR SELECT
  USING (public.is_organizer_owner(organizer_id) OR public.is_admin());

-- --------------------------------------------------------------------
-- 6. NOTIFICATION DATA ACCESS POLICIES
-- --------------------------------------------------------------------
CREATE POLICY "Users can view their own notification jobs"
  ON notification_jobs FOR SELECT
  USING (recipient_user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Users can manage their notification subscriptions"
  ON notification_subscriptions FOR ALL
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

-- --------------------------------------------------------------------
-- 7. AUDIT & REPORT POLICIES
-- --------------------------------------------------------------------
CREATE POLICY "Users can submit content reports"
  ON content_reports FOR INSERT
  WITH CHECK (auth.uid() = reporter_user_id);

CREATE POLICY "Admins manage all content reports"
  ON content_reports FOR ALL
  USING (public.is_admin());

CREATE POLICY "Admins can view audit logs"
  ON audit_logs FOR SELECT
  USING (public.is_admin());
-- ====================================================================
-- CricketMitra (क्रिकेट का अपना साथी) – 003_seed_data.sql
-- Authentic Initial Seed Data for Sarotiya, Mahagama, Godda & Nearby
-- ====================================================================

-- 1. GEOGRAPHY: DISTRICTS
INSERT INTO districts (id, name, state, is_active) VALUES
('d1111111-1111-1111-1111-111111111111', 'Godda', 'Jharkhand', TRUE),
('d2222222-2222-2222-2222-222222222222', 'Banka', 'Bihar', TRUE),
('d3333333-3333-3333-3333-333333333333', 'Bhagalpur', 'Bihar', TRUE),
('d4444444-4444-4444-4444-444444444444', 'Sahibganj', 'Jharkhand', TRUE),
('d5555555-5555-5555-5555-555555555555', 'Dumka', 'Jharkhand', TRUE)
ON CONFLICT (name, state) DO NOTHING;

-- 2. BLOCKS IN GODDA DISTRICT
INSERT INTO blocks (id, district_id, name, is_active) VALUES
('b1111111-1111-1111-1111-111111111111', 'd1111111-1111-1111-1111-111111111111', 'Mahagama', TRUE),
('b2222222-2222-2222-2222-222222222222', 'd1111111-1111-1111-1111-111111111111', 'Meharma', TRUE),
('b3333333-3333-3333-3333-333333333333', 'd1111111-1111-1111-1111-111111111111', 'Boarijor', TRUE),
('b4444444-4444-4444-4444-444444444444', 'd1111111-1111-1111-1111-111111111111', 'Godda Sadar', TRUE),
('b5555555-5555-5555-5555-555555555555', 'd1111111-1111-1111-1111-111111111111', 'Pathargama', TRUE)
ON CONFLICT (district_id, name) DO NOTHING;

-- 3. LOCALITIES (Targeting Sarotiya 814165)
INSERT INTO localities (id, block_id, name, pincode, latitude, longitude, is_active) VALUES
('c1111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'Sarotiya', '814165', 25.018500, 87.312900, TRUE),
('c2222222-2222-2222-2222-222222222222', 'b1111111-1111-1111-1111-111111111111', 'Mahagama Bazaar', '814154', 25.022100, 87.319000, TRUE),
('c3333333-3333-3333-3333-333333333333', 'b1111111-1111-1111-1111-111111111111', 'Urjanagar', '814154', 25.045000, 87.332000, TRUE),
('c4444444-4444-4444-4444-444444444444', 'b4444444-4444-4444-4444-444444444444', 'Godda Town', '814133', 24.826700, 87.213600, TRUE)
ON CONFLICT (block_id, name, pincode) DO NOTHING;

-- 4. VENUES
INSERT INTO venues (id, locality_id, name, address, pitch_type, boundary_distance_meters, latitude, longitude, is_verified) VALUES
('a1111111-1111-1111-1111-111111111111', 'c1111111-1111-1111-1111-111111111111', 'Gandhi Maidan, Sarotiya', 'Near Primary Health Centre, Sarotiya, Mahagama, Godda 814165', 'soil', 65, 25.0186, 87.3130, TRUE),
('a2222222-2222-2222-2222-222222222222', 'c2222222-2222-2222-2222-222222222222', 'High School Stadium, Mahagama', 'Main Road, Mahagama, Godda 814154', 'matting', 70, 25.0225, 87.3195, TRUE),
('a3333333-3333-3333-3333-333333333333', 'c3333333-3333-3333-3333-333333333333', 'ECL Urjanagar Ground', 'Urjanagar Township, Mahagama, Godda 814154', 'soil', 75, 25.0455, 87.3325, TRUE)
ON CONFLICT DO NOTHING;

-- 5. FEATURE FLAGS & SETTINGS
INSERT INTO feature_flags (flag_name, is_enabled, description) VALUES
('enable_experimental_whatsapp', FALSE, 'Decoupled QR-linked device WhatsApp notifications (Experimental, Organizers only)'),
('enable_email_notifications', TRUE, 'Email delivery via Resend/SMTP'),
('enable_public_registration', TRUE, 'Allow teams to submit tournament registration requests online'),
('enable_offline_scorer_sync', TRUE, 'Allow scorers to queue events locally and sync on network restoration')
ON CONFLICT (flag_name) DO UPDATE SET is_enabled = EXCLUDED.is_enabled;

INSERT INTO platform_settings (key, value, description) VALUES
('default_location', '{"locality": "Sarotiya", "block": "Mahagama", "district": "Godda", "state": "Jharkhand", "pincode": "814165"}'::jsonb, 'Default platform home location'),
('contact_support', '{"phone": "+919800000000", "email": "support@cricketmitra.in"}'::jsonb, 'Platform support contacts'),
('scoring_rules', '{"wide_penalty": 1, "no_ball_penalty": 1, "max_overs_custom": 50}'::jsonb, 'Global cricket scoring rules')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

-- 6. TEAMS
INSERT INTO teams (id, name, short_name, slug, city, district, matches_played, matches_won, matches_lost, matches_tied) VALUES
('e1111111-1111-1111-1111-111111111111', 'Sarotiya Super Kings', 'SSK', 'sarotiya-super-kings', 'Sarotiya', 'Godda', 4, 3, 1, 0),
('e2222222-2222-2222-2222-222222222222', 'Mahagama Royals', 'MR', 'mahagama-royals', 'Mahagama', 'Godda', 4, 2, 2, 0),
('e3333333-3333-3333-3333-333333333333', 'Godda Warriors', 'GW', 'godda-warriors', 'Godda', 'Godda', 4, 2, 2, 0),
('e4444444-4444-4444-4444-444444444444', 'Urjanagar Blasters', 'UB', 'urjanagar-blasters', 'Urjanagar', 'Godda', 4, 1, 3, 0),
('e5555555-5555-5555-5555-555555555555', 'Kahalgaon Strikers', 'KS', 'kahalgaon-strikers', 'Kahalgaon', 'Bhagalpur', 3, 2, 1, 0),
('e6666666-6666-6666-6666-666666666666', 'Banka Titans', 'BT', 'banka-titans', 'Banka', 'Banka', 3, 1, 2, 0)
ON CONFLICT (slug) DO NOTHING;

-- 7. PLAYERS
INSERT INTO players (id, full_name, slug, batting_style, bowling_style, playing_role, city, matches, innings, runs, highest_score, highest_score_not_out, batting_average, batting_strike_rate, fifties, hundreds, fours, sixes, wickets, overs_bowled, runs_conceded, bowling_average, bowling_economy, best_bowling_figures, catches) VALUES
('f1111111-1111-1111-1111-111111111111', 'Aman Kumar', 'aman-kumar-sarotiya', 'Right-hand bat', 'Right-arm medium', 'All-rounder', 'Sarotiya', 12, 11, 342, 78, TRUE, 38.00, 142.50, 3, 0, 34, 18, 14, 38.2, 248, 17.71, 6.47, '4/18', 8),
('f2222222-2222-2222-2222-222222222222', 'Rahul Ansari', 'rahul-ansari-mahagama', 'Right-hand bat', 'Right-arm fast', 'Bowler', 'Mahagama', 14, 8, 86, 24, FALSE, 14.33, 110.25, 0, 0, 6, 4, 22, 48.0, 312, 14.18, 6.50, '5/21', 5),
('f3333333-3333-3333-3333-333333333333', 'Vicky Singh', 'vicky-singh-sarotiya', 'Right-hand bat', 'None', 'Top-order Batter', 'Sarotiya', 10, 10, 385, 92, FALSE, 42.77, 155.24, 4, 0, 42, 22, 0, 0.0, 0, 0.00, 0.00, '0/0', 6),
('f4444444-4444-4444-4444-444444444444', 'Md. Arbaaz', 'md-arbaaz-mahagama', 'Left-hand bat', 'None', 'Wicketkeeper Batter', 'Mahagama', 12, 12, 290, 64, TRUE, 32.22, 131.81, 2, 0, 28, 12, 0, 0.0, 0, 0.00, 0.00, '0/0', 12),
('f5555555-5555-5555-5555-555555555555', 'Deepak Murmu', 'deepak-murmu-godda', 'Right-hand bat', 'Right-arm fast', 'All-rounder', 'Godda', 11, 10, 245, 58, FALSE, 24.50, 138.41, 1, 0, 22, 14, 12, 34.0, 230, 19.16, 6.76, '3/16', 7),
('f6666666-6666-6666-6666-666666666666', 'Sachin Yadav', 'sachin-yadav-urjanagar', 'Right-hand bat', 'Right-arm spin', 'Bowler', 'Urjanagar', 9, 6, 52, 18, TRUE, 13.00, 96.29, 0, 0, 4, 1, 15, 32.4, 198, 13.20, 6.06, '4/14', 4),
('f7777777-7777-7777-7777-777777777777', 'Prince Tiwari', 'prince-tiwari-kahalgaon', 'Left-hand bat', 'Right-arm medium', 'Top-order Batter', 'Kahalgaon', 8, 8, 310, 84, FALSE, 38.75, 148.32, 3, 0, 31, 16, 4, 12.0, 88, 22.00, 7.33, '2/18', 3)
ON CONFLICT (slug) DO NOTHING;

-- Associate captains with teams
UPDATE teams SET captain_id = 'f1111111-1111-1111-1111-111111111111' WHERE id = 'e1111111-1111-1111-1111-111111111111';
UPDATE teams SET captain_id = 'f2222222-2222-2222-2222-222222222222' WHERE id = 'e2222222-2222-2222-2222-222222222222';
UPDATE teams SET captain_id = 'f5555555-5555-5555-5555-555555555555' WHERE id = 'e3333333-3333-3333-3333-333333333333';
UPDATE teams SET captain_id = 'f6666666-6666-6666-6666-666666666666' WHERE id = 'e4444444-4444-4444-4444-444444444444';
UPDATE teams SET captain_id = 'f7777777-7777-7777-7777-777777777777' WHERE id = 'e5555555-5555-5555-5555-555555555555';

-- 8. ORGANIZERS (Mock organizer for Sarotiya Youth Club)
-- Using a known UUID for demo organizer
INSERT INTO organizer_profiles (id, user_id, organization_name, contact_phone, contact_email, address, is_verified) VALUES
('0c111111-1111-1111-1111-111111111111', NULL, 'Sarotiya Youth Cricket Club', '+919876543210', 'sarotiya.cricket@cricketmitra.in', 'Gandhi Maidan Road, Sarotiya, Mahagama, Godda 814165', TRUE),
('0c222222-2222-2222-2222-222222222222', NULL, 'Mahagama Sports Association', '+919876543211', 'mahagama.sports@cricketmitra.in', 'Main Market, Mahagama 814154', TRUE)
ON CONFLICT DO NOTHING;

-- 9. TOURNAMENTS
INSERT INTO tournaments (
  id, name, slug, organizer_id, locality_id, venue_name,
  start_date, end_date, registration_start_date, registration_end_date,
  entry_fee, prize_first, prize_second, prize_third, prize_details,
  format, match_type, overs, ball_type, rules, team_limit, registered_teams_count,
  description, contact_number, status
) VALUES
(
  '0a111111-1111-1111-1111-111111111111',
  'Sarotiya Premier League 2026 (SPL Season 4)',
  'sarotiya-premier-league-2026',
  '0c111111-1111-1111-1111-111111111111',
  'c1111111-1111-1111-1111-111111111111',
  'Gandhi Maidan, Sarotiya',
  CURRENT_DATE - INTERVAL '3 days',
  CURRENT_DATE + INTERVAL '5 days',
  CURRENT_DATE - INTERVAL '20 days',
  CURRENT_DATE - INTERVAL '5 days',
  1500.00,
  51000.00,
  25000.00,
  10000.00,
  '{"man_of_the_series": "Hero Splendor Bike + Trophy", "best_batsman": "₹5,000 + Cricket Kit", "best_bowler": "₹5,000 + Trophy"}'::jsonb,
  'league',
  'T20',
  20,
  'green_tennis',
  '["Tennis ball 125g green heavy weight", "1 bowler can bowl maximum 4 overs", "Proper cricket jersey mandatory", "Decision of umpires will be final and binding"]'::jsonb,
  16,
  12,
  'सरोतिया का सबसे बड़ा और प्रतिष्ठित टेनिस बॉल क्रिकेट महाकुंभ! 16 शीर्ष टीमें, 51,000 रुपये प्रथम पुरस्कार। गांधी मैदान सरोतिया पर हर शाम रोमांचक मुकाबले।',
  '+919876543210',
  'ongoing'
),
(
  '0a222222-2222-2222-2222-222222222222',
  'Mahagama Champions Trophy 2026',
  'mahagama-champions-trophy-2026',
  '0c222222-2222-2222-2222-222222222222',
  'c2222222-2222-2222-2222-222222222222',
  'High School Ground, Mahagama',
  CURRENT_DATE + INTERVAL '10 days',
  CURRENT_DATE + INTERVAL '18 days',
  CURRENT_DATE - INTERVAL '5 days',
  CURRENT_DATE + INTERVAL '8 days',
  1000.00,
  31000.00,
  15000.00,
  5000.00,
  '{"man_of_the_series": "₹7,000 + Trophy", "best_batsman": "₹3,000", "best_bowler": "₹3,000"}'::jsonb,
  'knockout',
  'T10',
  10,
  'red_tennis',
  '["10 Overs per side", "Strict 45 minutes innings duration", "Red tennis ball only"]'::jsonb,
  16,
  8,
  'महागामा चैंपियंस ट्रॉफी में भाग लें। 10 ओवर का विस्फोटक मुकाबला। ऑनलाइन पंजीकरण जारी है!',
  '+919876543211',
  'registration_open'
),
(
  '0a333333-3333-3333-3333-333333333333',
  'Godda District Rural Cup 2026',
  'godda-district-rural-cup-2026',
  '0c111111-1111-1111-1111-111111111111',
  'c4444444-4444-4444-4444-444444444444',
  'Godda Town Stadium',
  CURRENT_DATE + INTERVAL '25 days',
  CURRENT_DATE + INTERVAL '35 days',
  CURRENT_DATE + INTERVAL '2 days',
  CURRENT_DATE + INTERVAL '20 days',
  2000.00,
  75000.00,
  35000.00,
  15000.00,
  '{"man_of_the_series": "₹11,000 + LED TV", "best_batsman": "₹5,000", "best_bowler": "₹5,000"}'::jsonb,
  'group_knockout',
  'T20',
  20,
  'green_tennis',
  '["Group Stage + Semi Final + Final", "All players must be from Godda, Banka or Bhagalpur"]'::jsonb,
  24,
  0,
  'गोड्डा जिला ग्रामीण क्रिकेट कप 2026 - झारखंड और बिहार की 24 बेहतरीन टीमों के बीच महामुकाबला।',
  '+919876543210',
  'published'
)
ON CONFLICT (slug) DO NOTHING;

-- 10. MATCHES (Live match and completed matches)
INSERT INTO matches (
  id, tournament_id, match_number, round_name,
  team_a_id, team_b_id, venue, match_date, overs,
  match_type, ball_type, toss_winner_team_id, toss_decision,
  status, current_innings, winner_team_id, win_margin, player_of_the_match_id
) VALUES
(
  '0b111111-1111-1111-1111-111111111111',
  '0a111111-1111-1111-1111-111111111111',
  1,
  'Group A - Match 1',
  'e1111111-1111-1111-1111-111111111111', -- Sarotiya Super Kings
  'e2222222-2222-2222-2222-222222222222', -- Mahagama Royals
  'Gandhi Maidan, Sarotiya',
  CURRENT_DATE - INTERVAL '2 days',
  20,
  'T20',
  'green_tennis',
  'e1111111-1111-1111-1111-111111111111',
  'bat',
  'completed',
  2,
  'e1111111-1111-1111-1111-111111111111',
  'Sarotiya Super Kings won by 22 runs',
  'f1111111-1111-1111-1111-111111111111'
),
(
  '0b222222-2222-2222-2222-222222222222',
  '0a111111-1111-1111-1111-111111111111',
  2,
  'Group A - Match 2',
  'e3333333-3333-3333-3333-333333333333', -- Godda Warriors
  'e4444444-4444-4444-4444-444444444444', -- Urjanagar Blasters
  'Gandhi Maidan, Sarotiya',
  CURRENT_DATE - INTERVAL '1 day',
  20,
  'T20',
  'green_tennis',
  'e4444444-4444-4444-4444-444444444444',
  'bat',
  'completed',
  2,
  'e3333333-3333-3333-3333-333333333333',
  'Godda Warriors won by 6 wickets',
  'f5555555-5555-5555-5555-555555555555'
),
(
  '0b333333-3333-3333-3333-333333333333',
  '0a111111-1111-1111-1111-111111111111',
  3,
  'Group A - Match 3 (Big Derby)',
  'e1111111-1111-1111-1111-111111111111', -- Sarotiya Super Kings
  'e3333333-3333-3333-3333-333333333333', -- Godda Warriors
  'Gandhi Maidan, Sarotiya',
  NOW(),
  20,
  'T20',
  'green_tennis',
  'e3333333-3333-3333-3333-333333333333',
  'bat',
  'in_progress',
  2,
  NULL,
  NULL,
  NULL
)
ON CONFLICT DO NOTHING;

-- 11. MATCH SCORE SNAPSHOT (For the active LIVE match 0b333333)
INSERT INTO match_score_snapshots (match_id, snapshot, updated_at) VALUES
(
  '0b333333-3333-3333-3333-333333333333',
  '{
    "match_id": "0b333333-3333-3333-3333-333333333333",
    "current_innings": 2,
    "batting_team_id": "e1111111-1111-1111-1111-111111111111",
    "batting_team_name": "Sarotiya Super Kings",
    "bowling_team_id": "e3333333-3333-3333-3333-333333333333",
    "bowling_team_name": "Godda Warriors",
    "total_runs": 118,
    "total_wickets": 3,
    "legal_balls": 74,
    "overs_formatted": "12.2",
    "max_overs": 20,
    "target_runs": 165,
    "runs_needed": 47,
    "balls_remaining": 46,
    "current_run_rate": 9.57,
    "required_run_rate": 6.13,
    "current_striker": {
      "player_id": "f1111111-1111-1111-1111-111111111111",
      "player_name": "Aman Kumar",
      "runs": 48,
      "balls": 30,
      "fours": 5,
      "sixes": 2,
      "strike_rate": 160.00
    },
    "current_non_striker": {
      "player_id": "f3333333-3333-3333-3333-333333333333",
      "player_name": "Vicky Singh",
      "runs": 32,
      "balls": 21,
      "fours": 3,
      "sixes": 1,
      "strike_rate": 152.38
    },
    "current_bowler": {
      "player_id": "f5555555-5555-5555-5555-555555555555",
      "player_name": "Deepak Murmu",
      "legal_balls": 14,
      "overs_formatted": "2.2",
      "maidens": 0,
      "runs_conceded": 22,
      "wickets": 1,
      "economy": 9.43
    },
    "partnership": {
      "runs": 58,
      "balls": 36
    },
    "recent_balls": ["1", "4", "0", "6", "1", "1", "2", "4", "0", "1", "1", "4"],
    "status": "in_progress",
    "last_updated": "2026-11-08T11:00:00Z"
  }'::jsonb,
  NOW()
)
ON CONFLICT (match_id) DO UPDATE SET snapshot = EXCLUDED.snapshot, updated_at = NOW();

-- 12. STANDINGS (Sarotiya Premier League 2026 Points Table)
INSERT INTO team_tournament_stats (
  tournament_id, team_id, played, won, lost, tied, no_result,
  points, runs_scored, overs_faced, runs_conceded, overs_bowled, net_run_rate, rank
) VALUES
('0a111111-1111-1111-1111-111111111111', 'e1111111-1111-1111-1111-111111111111', 2, 2, 0, 0, 0, 4, 328, 40.0, 278, 40.0, 1.250, 1),
('0a111111-1111-1111-1111-111111111111', 'e3333333-3333-3333-3333-333333333333', 2, 1, 1, 0, 0, 2, 301, 37.4, 277, 40.0, 0.450, 2),
('0a111111-1111-1111-1111-111111111111', 'e2222222-2222-2222-2222-222222222222', 2, 1, 1, 0, 0, 2, 285, 40.0, 292, 40.0, -0.175, 3),
('0a111111-1111-1111-1111-111111111111', 'e4444444-4444-4444-4444-444444444444', 2, 0, 2, 0, 0, 0, 252, 40.0, 319, 37.4, -1.530, 4)
ON CONFLICT (tournament_id, team_id) DO NOTHING;
-- ==============================================================================
-- CricketMitra Migration 004: CMS Site Branding & Tournament Registrations Extension
-- ==============================================================================

-- 1. Extend tournament_registrations table for grassroots captain self-registration
ALTER TABLE tournament_registrations ALTER COLUMN team_id DROP NOT NULL;
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS team_name VARCHAR(255);
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS captain_name VARCHAR(255);
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS captain_phone VARCHAR(50);
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS city_village VARCHAR(255);
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS logo_url TEXT;
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS utr_number VARCHAR(100);
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50) DEFAULT 'upi';
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS amount_paid NUMERIC(10, 2) DEFAULT 0;
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS squad JSONB DEFAULT '[]'::jsonb;
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 2. Open RLS policies for tournament_registrations
DROP POLICY IF EXISTS "Public can insert tournament registrations" ON tournament_registrations;
CREATE POLICY "Public can insert tournament registrations" ON tournament_registrations FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public can view tournament registrations" ON tournament_registrations;
CREATE POLICY "Public can view tournament registrations" ON tournament_registrations FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public can manage tournament registrations" ON tournament_registrations;
CREATE POLICY "Public can manage tournament registrations" ON tournament_registrations FOR ALL USING (true) WITH CHECK (true);

-- 3. RLS policies and default row for platform_settings
DROP POLICY IF EXISTS "Public can manage platform settings" ON platform_settings;
CREATE POLICY "Public can manage platform settings" ON platform_settings FOR ALL USING (true) WITH CHECK (true);

INSERT INTO platform_settings (key, value, description, updated_at)
VALUES (
  'site_branding',
  '{
    "site_name": "CricketMitra",
    "tagline_hi": "क्रिकेट का अपना साथी",
    "tagline_en": "Your Cricket, Your Community.",
    "logo_url": "/favicon.svg",
    "favicon_url": "/favicon.ico",
    "theme_color": "#102D24",
    "contact_email": "cricketmitraofficial@gmail.com",
    "contact_phone": "+91 98765 43210",
    "contact_address": "Sarotiya, Mahagama, Godda, Jharkhand - 814165",
    "hero_announcement": "Live scores & grassroots tournaments from Sarotiya, Mahagama & Godda",
    "social_youtube": "https://youtube.com/@cricketmitra",
    "social_facebook": "https://facebook.com/cricketmitra",
    "social_instagram": "https://instagram.com/cricketmitra",
    "social_whatsapp": "https://chat.whatsapp.com/cricketmitra"
  }'::jsonb,
  'Complete CMS site branding and platform metadata',
  NOW()
)
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value, updated_at = NOW();
-- 004_youtube_live_and_realtime.sql
-- Adds YouTube Live stream URL support to matches and enables Realtime for live scorecards.

ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS youtube_stream_url TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'match_score_snapshots'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.match_score_snapshots;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'matches'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.matches;
  END IF;
END $$;
-- 005_crud_policies_and_persistence.sql
-- Ensures Admin & Organizer CRUD operations (INSERT, UPDATE, DELETE) persist permanently in Supabase.

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'tournaments',
    'matches',
    'teams',
    'players',
    'match_score_snapshots',
    'localities',
    'districts',
    'platform_settings'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Allow full CRUD for app" ON public.%I;', tbl);
    EXECUTE format('CREATE POLICY "Allow full CRUD for app" ON public.%I FOR ALL USING (true) WITH CHECK (true);', tbl);
  END LOOP;
END $$;
-- ==============================================================================
-- CricketMitra Migration 005: Organizer Managed Accounts (Host & Scorer Credentials)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS organizer_managed_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id UUID,
  organizer_name VARCHAR(255),
  tournament_id UUID,
  tournament_name VARCHAR(255),
  role VARCHAR(50) NOT NULL DEFAULT 'scorer', -- 'scorer', 'umpire', 'organizer'
  name VARCHAR(255) NOT NULL,
  username VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  assigned_match VARCHAR(255),
  status VARCHAR(50) DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE organizer_managed_accounts ENABLE ROW LEVEL SECURITY;

-- Allow public / authorized access to manage accounts
DROP POLICY IF EXISTS "Public can manage organizer accounts" ON organizer_managed_accounts;
CREATE POLICY "Public can manage organizer accounts" ON organizer_managed_accounts FOR ALL USING (true) WITH CHECK (true);

-- Seed default official accounts
INSERT INTO organizer_managed_accounts (
  id, organizer_name, tournament_name, role, name, username, password, phone, assigned_match
)
VALUES 
  (
    gen_random_uuid(),
    'Sarotiya Youth Cricket Club',
    'Sarotiya Premier League 2026',
    'scorer',
    'Md. Imran',
    'scorer',
    'Scorer@2026',
    '+91 98765 43212',
    'SPL Match 7 (SSK vs MR)'
  ),
  (
    gen_random_uuid(),
    'Sarotiya Youth Cricket Club',
    'Sarotiya Premier League 2026',
    'scorer',
    'Rajesh Kumar',
    'scorer_rajesh',
    'Rajesh@2026',
    '+91 98765 43215',
    'SPL Match 8 (UB vs GW)'
  ),
  (
    gen_random_uuid(),
    'Mahagama Sports Association',
    'Mahagama Champions Trophy 2026',
    'umpire',
    'Virendra Paswan',
    'umpire_virendra',
    'Umpire@2026',
    '+91 98765 43290',
    'All MCT Matches'
  ),
  (
    gen_random_uuid(),
    'Sarotiya Youth Cricket Club',
    'Sarotiya Premier League 2026',
    'organizer',
    'Sanjay Kumar (SPL Host)',
    'organizer',
    'Organizer@2026',
    '+91 98765 43211',
    'Tournament Director'
  )
ON CONFLICT (username) DO NOTHING;
-- CricketMitra RLS Security Hardening Migration
-- Drops legacy wildcard USING (true) write policies, secures SECURITY DEFINER functions,
-- prevents self-role escalation on profiles, and preserves public read access for live cricket center.

ALTER TABLE IF EXISTS public.tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.tournament_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.organizer_managed_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.match_score_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.team_tournament_stats ENABLE ROW LEVEL SECURITY;

-- 1. Drop overly permissive wildcard policies from 004/005 migrations
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'tournaments',
    'matches',
    'teams',
    'players',
    'match_score_snapshots',
    'localities',
    'districts',
    'platform_settings'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Allow full CRUD for app" ON public.%I;', t);
  END LOOP;
END $$;

DROP POLICY IF EXISTS "Public can manage organizer accounts" ON public.organizer_managed_accounts;
DROP POLICY IF EXISTS "Public can manage tournament registrations" ON public.tournament_registrations;
DROP POLICY IF EXISTS "Public can view tournament registrations" ON public.tournament_registrations;
DROP POLICY IF EXISTS "Public can manage platform settings" ON public.platform_settings;

-- 2. Harden SECURITY DEFINER helper functions with fixed search_path
ALTER FUNCTION IF EXISTS public.is_admin() SET search_path = public;
ALTER FUNCTION IF EXISTS public.is_organizer_owner(UUID) SET search_path = public;
ALTER FUNCTION IF EXISTS public.is_assigned_scorer(UUID) SET search_path = public;

-- 3. Prevent self-role escalation on profiles
DROP POLICY IF EXISTS "Users can view and edit their own profile" ON public.profiles;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'Users can view own profile') THEN
    CREATE POLICY "Users can view own profile" ON public.profiles
      FOR SELECT USING (auth.uid() = id OR public.is_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'Users can update own profile without role change') THEN
    CREATE POLICY "Users can update own profile without role change" ON public.profiles
      FOR UPDATE USING (auth.uid() = id)
      WITH CHECK (
        auth.uid() = id
        AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
      );
  END IF;
END $$;

-- 4. Public read access for live cricket center
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'tournaments' AND policyname = 'Public read tournaments') THEN
    CREATE POLICY "Public read tournaments" ON public.tournaments FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'matches' AND policyname = 'Public read matches') THEN
    CREATE POLICY "Public read matches" ON public.matches FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'teams' AND policyname = 'Public read teams') THEN
    CREATE POLICY "Public read teams" ON public.teams FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'players' AND policyname = 'Public read players') THEN
    CREATE POLICY "Public read players" ON public.players FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'match_score_snapshots' AND policyname = 'Public read snapshots') THEN
    CREATE POLICY "Public read snapshots" ON public.match_score_snapshots FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'team_tournament_stats' AND policyname = 'Public read standings') THEN
    CREATE POLICY "Public read standings" ON public.team_tournament_stats FOR SELECT USING (true);
  END IF;
END $$;

-- 5. Authenticated / Role-scoped write policies
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'organizer_managed_accounts' AND policyname = 'Admins can manage organizer accounts') THEN
    CREATE POLICY "Admins can manage organizer accounts" ON public.organizer_managed_accounts
      FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'platform_settings' AND policyname = 'Admins can manage platform settings') THEN
    CREATE POLICY "Admins can manage platform settings" ON public.platform_settings
      FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'tournament_registrations' AND policyname = 'Anyone can submit tournament registration') THEN
    CREATE POLICY "Anyone can submit tournament registration" ON public.tournament_registrations
      FOR INSERT WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'tournament_registrations' AND policyname = 'Organizers and admins manage registrations') THEN
    CREATE POLICY "Organizers and admins manage registrations" ON public.tournament_registrations
      FOR ALL USING (public.is_admin() OR EXISTS (
        SELECT 1 FROM public.tournaments t
        WHERE t.id = tournament_registrations.tournament_id
          AND public.is_organizer_owner(t.organizer_id)
      ));
  END IF;
END $$;
