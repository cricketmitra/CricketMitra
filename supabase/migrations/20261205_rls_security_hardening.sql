-- CricketMitra RLS Security Hardening Migration
-- Ensures public read access for live match/tournament data while protecting admin & managed accounts

ALTER TABLE IF EXISTS public.tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.tournament_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.organizer_managed_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.match_score_snapshots ENABLE ROW LEVEL SECURITY;

-- Public read access for live cricket center
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public read tournaments') THEN
    CREATE POLICY "Public read tournaments" ON public.tournaments FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public read matches') THEN
    CREATE POLICY "Public read matches" ON public.matches FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public read teams') THEN
    CREATE POLICY "Public read teams" ON public.teams FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public read players') THEN
    CREATE POLICY "Public read players" ON public.players FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public read snapshots') THEN
    CREATE POLICY "Public read snapshots" ON public.match_score_snapshots FOR SELECT USING (true);
  END IF;
END $$;
