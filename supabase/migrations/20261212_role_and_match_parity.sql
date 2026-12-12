-- Role, scorer, and live match parity additions

ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS scorer_name TEXT,
  ADD COLUMN IF NOT EXISTS youtube_live_url TEXT,
  ADD COLUMN IF NOT EXISTS youtube_stream_url TEXT;

-- Keep jersey assignments on team_players, the existing normalized table.
ALTER TABLE public.team_players
  ADD COLUMN IF NOT EXISTS jersey_number INTEGER;

-- Ensure scorer assignment fields stay queryable for mobile and web.
CREATE INDEX IF NOT EXISTS idx_matches_scorer_status
  ON public.matches (scorer_id, status);

CREATE INDEX IF NOT EXISTS idx_team_players_team_jersey
  ON public.team_players (team_id, jersey_number);
