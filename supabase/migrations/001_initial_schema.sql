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
  user_id UUID UNIQUE NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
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
