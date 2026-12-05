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
