-- ============================================================================
-- CricketMitra Forward-Only Security, Integrity & Schema Reconciliation
-- Safe to apply on an existing populated database.
-- Non-destructive: no drops/truncates/deletes of existing data or tables.
-- Service-role API routes bypass RLS; browser/mobile clients only receive
-- least-privilege public read access (plus own-profile safe columns for real
-- Supabase Auth sessions). All privileged writes go through Next.js APIs.
-- ============================================================================

-- 0. Idempotent schema reconciliation for deployed databases that missed
--    earlier forward migrations (20261212 and 20261216).
ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS scorer_name TEXT,
  ADD COLUMN IF NOT EXISTS youtube_live_url TEXT,
  ADD COLUMN IF NOT EXISTS youtube_stream_url TEXT,
  ADD COLUMN IF NOT EXISTS toss_recorded_by TEXT,
  ADD COLUMN IF NOT EXISTS toss_recorded_at TIMESTAMPTZ;

ALTER TABLE public.team_players
  ADD COLUMN IF NOT EXISTS jersey_number INTEGER;

CREATE INDEX IF NOT EXISTS idx_matches_scorer_status
  ON public.matches (scorer_id, status);
CREATE INDEX IF NOT EXISTS idx_team_players_team_jersey
  ON public.team_players (team_id, jersey_number);
CREATE INDEX IF NOT EXISTS idx_matches_tournament_status
  ON public.matches (tournament_id, status);
CREATE INDEX IF NOT EXISTS idx_matches_date
  ON public.matches (match_date DESC);
CREATE INDEX IF NOT EXISTS idx_players_name_city
  ON public.players (full_name, city);
CREATE INDEX IF NOT EXISTS idx_registrations_tournament_status
  ON public.tournament_registrations (tournament_id, status);

CREATE TABLE IF NOT EXISTS public.toss_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  previous_winner_team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  previous_decision VARCHAR(10) CHECK (previous_decision IN ('bat', 'bowl')),
  new_winner_team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE RESTRICT,
  new_decision VARCHAR(10) NOT NULL CHECK (new_decision IN ('bat', 'bowl')),
  changed_by TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_toss_audit_logs_match_id
  ON public.toss_audit_logs (match_id, created_at DESC);

-- 1. Private OTP storage (replaces legacy platform_settings otp_reset_* rows).
CREATE TABLE IF NOT EXISTS public.password_reset_otps (
  identifier_hash TEXT PRIMARY KEY,
  identifier TEXT NOT NULL,
  email TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('login', 'reset')),
  expires_at TIMESTAMPTZ NOT NULL,
  last_sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  attempts INT NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  used BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.password_reset_otps ENABLE ROW LEVEL SECURITY;

-- Legacy otp_reset_* rows in platform_settings are no longer read by the app.
-- They are intentionally NOT deleted by this migration to keep it non-destructive.
-- Administrators may archive/remove them manually after verifying no rollback need.

-- 2. Harden SECURITY DEFINER / trigger helper functions.
ALTER FUNCTION public.is_admin() SET search_path = public, pg_temp;
ALTER FUNCTION public.is_organizer_owner(UUID) SET search_path = public, pg_temp;
ALTER FUNCTION public.is_assigned_scorer(UUID) SET search_path = public, pg_temp;
ALTER FUNCTION public.auto_assign_match_number() SET search_path = public, pg_temp;
ALTER FUNCTION public.sync_tournament_registered_teams_count() SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_organizer_owner(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_assigned_scorer(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.auto_assign_match_number() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_tournament_registered_teams_count() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_organizer_owner(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_assigned_scorer(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.auto_assign_match_number() TO service_role;
GRANT EXECUTE ON FUNCTION public.sync_tournament_registered_teams_count() TO service_role;

-- 3. Remove broad grants from public clients. RLS remains the row gate;
--    grants restrict which SQL operations are even attempted by anon/auth.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

-- Public read-only projection tables (RLS policies below further restrict rows).
GRANT SELECT ON
  public.blocks,
  public.districts,
  public.feature_flags,
  public.localities,
  public.match_ball_events,
  public.match_innings,
  public.match_score_snapshots,
  public.match_squads,
  public.matches,
  public.player_match_stats,
  public.players,
  public.platform_settings,
  public.team_players,
  public.team_tournament_stats,
  public.teams,
  public.tournament_rules,
  public.tournament_teams,
  public.tournaments,
  public.venues
TO anon, authenticated;

-- Real Supabase Auth users may read their own profile and edit only safe
-- columns. Role/verification flags stay server-managed (service_role/API).
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, avatar_url, preferred_language, phone, email, updated_at)
  ON public.profiles TO authenticated;

-- 4. Drop legacy permissive write policies created by early migrations.
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Allow full CRUD for app" ON public.%I;', tbl);
  END LOOP;
END $$;

DROP POLICY IF EXISTS "Public can manage organizer accounts" ON public.organizer_managed_accounts;
DROP POLICY IF EXISTS "Admins can manage organizer accounts" ON public.organizer_managed_accounts;

DROP POLICY IF EXISTS "Public can manage tournament registrations" ON public.tournament_registrations;
DROP POLICY IF EXISTS "Public can view tournament registrations" ON public.tournament_registrations;
DROP POLICY IF EXISTS "Public can insert tournament registrations" ON public.tournament_registrations;
DROP POLICY IF EXISTS "Anyone can submit tournament registration" ON public.tournament_registrations;
DROP POLICY IF EXISTS "Organizers can manage registrations for their tournaments" ON public.tournament_registrations;
DROP POLICY IF EXISTS "Organizers and admins manage registrations" ON public.tournament_registrations;

DROP POLICY IF EXISTS "Public can manage platform settings" ON public.platform_settings;
DROP POLICY IF EXISTS "Public can view public platform settings" ON public.platform_settings;
DROP POLICY IF EXISTS "Admins can manage platform settings" ON public.platform_settings;
DROP POLICY IF EXISTS "Public can view allowlisted platform settings" ON public.platform_settings;

DROP POLICY IF EXISTS "Allow app access email logs" ON public.email_message_logs;

DROP POLICY IF EXISTS "Assigned scorers can insert ball events" ON public.match_ball_events;
DROP POLICY IF EXISTS "Assigned scorers can update match score snapshots" ON public.match_score_snapshots;
DROP POLICY IF EXISTS "Assigned scorers can update match status" ON public.matches;

DROP POLICY IF EXISTS "Public read tournaments" ON public.tournaments;
DROP POLICY IF EXISTS "Public read matches" ON public.matches;
DROP POLICY IF EXISTS "Public read teams" ON public.teams;
DROP POLICY IF EXISTS "Public read players" ON public.players;
DROP POLICY IF EXISTS "Public read snapshots" ON public.match_score_snapshots;
DROP POLICY IF EXISTS "Public read standings" ON public.team_tournament_stats;

DROP POLICY IF EXISTS "Authenticated users can insert toss audit logs" ON public.toss_audit_logs;
DROP POLICY IF EXISTS "Authenticated users can read toss audit logs" ON public.toss_audit_logs;
DROP POLICY IF EXISTS "Admins can read toss audit logs" ON public.toss_audit_logs;

DROP POLICY IF EXISTS "Users can view and edit their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile without role change" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own safe profile fields" ON public.profiles;

-- 5. Enable RLS on all application tables and recreate least-privilege policies.
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view allowlisted platform settings"
  ON public.platform_settings
  FOR SELECT
  TO anon, authenticated
  USING (
    key IN ('site_branding', 'mobile_app_latest')
    OR key LIKE 'match_stream_%'
    OR key LIKE 'match_poll_%'
    OR key LIKE 'match_motm_%'
  );

ALTER TABLE public.organizer_managed_accounts ENABLE ROW LEVEL SECURITY;
-- No anon/authenticated policies or grants: login/account management is
-- exclusively via authenticated server APIs using service_role.

ALTER TABLE public.tournament_registrations ENABLE ROW LEVEL SECURITY;
-- No public policies or grants: safe approved projection is served by
-- /api/public/tournament-registrations; management uses authenticated APIs.

ALTER TABLE public.toss_audit_logs ENABLE ROW LEVEL SECURITY;
-- Service-role only writes/reads; admins access via API/audit tooling.

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins can view audit logs" ON public.audit_logs;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);
CREATE POLICY "Users can update own safe profile fields"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);
-- Existing "Admins have full access to profiles" policy (if present) is kept
-- for scoped admin reads; column grants above still prevent role escalation.

-- 6. Scoring idempotency: guarantee unique event identity per match.
CREATE UNIQUE INDEX IF NOT EXISTS idx_match_ball_events_match_idempotency
  ON public.match_ball_events(match_id, idempotency_key);
