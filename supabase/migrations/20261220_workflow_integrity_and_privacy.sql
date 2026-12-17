-- 2026-12-20: End-to-end workflow integrity, realtime publication and public privacy hardening.
-- Forward-only and idempotent. No table or scorecard data is dropped/reset.

BEGIN;

-- 1. Extend the match lifecycle enum to cover delayed/interrupted/no-result/
--    result-pending/toss states used by the workflow engine. New values are only
--    registered here (not referenced in this transaction).
ALTER TYPE public.match_status ADD VALUE IF NOT EXISTS 'toss_pending';
ALTER TYPE public.match_status ADD VALUE IF NOT EXISTS 'toss_recorded';
ALTER TYPE public.match_status ADD VALUE IF NOT EXISTS 'delayed';
ALTER TYPE public.match_status ADD VALUE IF NOT EXISTS 'interrupted';
ALTER TYPE public.match_status ADD VALUE IF NOT EXISTS 'no_result';
ALTER TYPE public.match_status ADD VALUE IF NOT EXISTS 'under_review';
ALTER TYPE public.match_status ADD VALUE IF NOT EXISTS 'result_pending';
ALTER TYPE public.match_status ADD VALUE IF NOT EXISTS 'cancelled';

-- Structured match outcome (win / tie / no_result / abandoned) for official results.
ALTER TABLE public.matches ADD COLUMN IF NOT EXISTS result_type VARCHAR(20);
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.matches'::regclass
      AND conname = 'matches_result_type_check'
  ) THEN
    ALTER TABLE public.matches
      ADD CONSTRAINT matches_result_type_check
      CHECK (result_type IS NULL OR result_type IN ('win', 'tie', 'no_result', 'abandoned'));
  END IF;
END $$;

-- 2. Scorers are organizer_managed_accounts in the app, not legacy auth profiles.
--    Replace the incompatible FK while keeping any legacy rows untouched (NOT VALID
--    enforces the constraint for all new writes).
ALTER TABLE public.matches DROP CONSTRAINT IF EXISTS matches_scorer_id_fkey;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.matches'::regclass
      AND conname = 'matches_scorer_id_fkey'
  ) THEN
    ALTER TABLE public.matches
      ADD CONSTRAINT matches_scorer_id_fkey
      FOREIGN KEY (scorer_id)
      REFERENCES public.organizer_managed_accounts(id)
      ON DELETE SET NULL
      NOT VALID;
  END IF;
END $$;

-- 3. Ball-by-ball events: allow scoring events when player identities are not
--    yet known (validated when present), widen idempotency key to match the API
--    contract (180), and scope idempotency per match for PostgREST upserts.
ALTER TABLE public.match_ball_events ALTER COLUMN bowler_id DROP NOT NULL;
ALTER TABLE public.match_ball_events ALTER COLUMN striker_id DROP NOT NULL;
ALTER TABLE public.match_ball_events ALTER COLUMN non_striker_id DROP NOT NULL;

ALTER TABLE public.match_ball_events
  ALTER COLUMN idempotency_key TYPE VARCHAR(180);

ALTER TABLE public.match_ball_events
  DROP CONSTRAINT IF EXISTS match_ball_events_idempotency_key_key;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.match_ball_events'::regclass
      AND conname = 'match_ball_events_match_idempotency_key_key'
  ) THEN
    ALTER TABLE public.match_ball_events
      ADD CONSTRAINT match_ball_events_match_idempotency_key_key
      UNIQUE (match_id, idempotency_key);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_match_ball_events_match_created
  ON public.match_ball_events (match_id, created_at);

-- 4. Structured awards (Man of the Match / Player of the Series / category awards).
--    Shortlists are stored with ranked stats; only one confirmed award per scope,
--    and only humans can confirm (service-role API with audit trail).
CREATE TABLE IF NOT EXISTS public.awards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES public.tournaments(id) ON DELETE CASCADE,
  match_id UUID REFERENCES public.matches(id) ON DELETE CASCADE,
  category VARCHAR(40) NOT NULL,
  player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE RESTRICT,
  team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'shortlist',
  score NUMERIC(10,2),
  summary TEXT,
  stats JSONB NOT NULL DEFAULT '{}'::jsonb,
  shortlist JSONB NOT NULL DEFAULT '[]'::jsonb,
  reason TEXT,
  nominated_by TEXT,
  confirmed_by TEXT,
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT awards_category_check CHECK (
    category IN (
      'player_of_the_match',
      'player_of_series',
      'best_batter',
      'best_bowler',
      'best_allrounder',
      'best_wicketkeeper'
    )
  ),
  CONSTRAINT awards_status_check CHECK (status IN ('shortlist', 'confirmed', 'revoked')),
  CONSTRAINT awards_scope_check CHECK (
    (category = 'player_of_the_match' AND match_id IS NOT NULL)
    OR (category <> 'player_of_the_match' AND match_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_awards_tournament_category
  ON public.awards (tournament_id, category);
CREATE INDEX IF NOT EXISTS idx_awards_match_category
  ON public.awards (match_id, category) WHERE match_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_awards_player
  ON public.awards (player_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_awards_one_confirmed_match
  ON public.awards (match_id, category)
  WHERE match_id IS NOT NULL AND status = 'confirmed';
CREATE UNIQUE INDEX IF NOT EXISTS idx_awards_one_confirmed_series
  ON public.awards (tournament_id, category)
  WHERE match_id IS NULL AND status = 'confirmed';

ALTER TABLE public.awards ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can view confirmed awards" ON public.awards;
CREATE POLICY "Public can view confirmed awards"
  ON public.awards FOR SELECT
  TO anon, authenticated
  USING (status = 'confirmed');

REVOKE ALL ON public.awards FROM anon, authenticated;
GRANT SELECT ON public.awards TO anon, authenticated;

-- 5. Public point-in-time data must be readable through Supabase Realtime.
--    tourn_registrations and other PII tables are intentionally excluded.
DO $$
DECLARE
  tbl text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY ARRAY[
      'tournaments',
      'teams',
      'players',
      'team_tournament_stats',
      'tournament_teams',
      'platform_settings',
      'awards',
      'match_ball_events'
    ]
    LOOP
      IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      END IF;
    END LOOP;
  END IF;
END $$;

-- 6. Public column-level privacy: remove sensitive columns from anon/authenticated
--    SELECT grants while keeping safe public projections readable.
REVOKE SELECT ON public.players FROM anon, authenticated;
GRANT SELECT (
  id, full_name, slug, profile_photo_url, batting_style, bowling_style,
  playing_role, city, matches, innings, runs, highest_score,
  highest_score_not_out, batting_average, batting_strike_rate, fifties,
  hundreds, fours, sixes, wickets, overs_bowled, runs_conceded,
  bowling_average, bowling_economy, best_bowling_figures, catches, run_outs,
  stumpings, created_at, updated_at, jersey_number, archived_at, status,
  merged_into_player_id
) ON public.players TO anon, authenticated;

REVOKE SELECT ON public.teams FROM anon, authenticated;
GRANT SELECT (
  id, name, short_name, slug, logo_url, city, district, captain_id,
  manager_id, matches_played, matches_won, matches_lost, matches_tied,
  created_at, updated_at, archived_at
) ON public.teams TO anon, authenticated;

-- 7. Hide archived / inactive rows from public read policies (admin APIs use the
--    service role and are unaffected).
DROP POLICY IF EXISTS "Public can view players" ON public.players;
CREATE POLICY "Public can view players"
  ON public.players FOR SELECT
  TO anon, authenticated
  USING (
    archived_at IS NULL
    AND status = 'active'
    AND merged_into_player_id IS NULL
  );

DROP POLICY IF EXISTS "Public can view teams" ON public.teams;
CREATE POLICY "Public can view teams"
  ON public.teams FOR SELECT
  TO anon, authenticated
  USING (archived_at IS NULL);

DROP POLICY IF EXISTS "Public can view matches" ON public.matches;
CREATE POLICY "Public can view matches"
  ON public.matches FOR SELECT
  TO anon, authenticated
  USING (archived_at IS NULL);

COMMIT;
