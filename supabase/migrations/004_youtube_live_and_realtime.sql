-- 004_youtube_live_and_realtime.sql
-- Adds YouTube Live stream URL support and enables Realtime for CMS/live tables.

ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS youtube_stream_url TEXT;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'matches',
    'match_score_snapshots',
    'tournaments',
    'teams',
    'players',
    'tournament_registrations',
    'platform_settings',
    'organizer_managed_accounts'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = t
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', t);
    END IF;
  END LOOP;
END $$;
