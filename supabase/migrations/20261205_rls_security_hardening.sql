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
