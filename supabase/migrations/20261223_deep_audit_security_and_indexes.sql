-- CricketMitra Deep Audit Hardening Migration (2026-12-23)
-- Forward-only, non-destructive. Preserves all existing data and valid server-side uploads.

-- 1. P0 SECURITY: Lock down public `media` storage bucket.
-- All valid uploads go through authenticated server-side /api/storage/upload (service_role).
UPDATE storage.buckets
SET file_size_limit = 20971520,
    allowed_mime_types = ARRAY[
      'image/png',
      'image/jpeg',
      'image/jpg',
      'image/webp',
      'image/gif',
      'application/pdf',
      'application/json',
      'text/csv',
      'text/plain',
      'video/mp4',
      'application/zip'
    ]
WHERE id = 'media';

DROP POLICY IF EXISTS "Public insert media" ON storage.objects;
DROP POLICY IF EXISTS "Public update media" ON storage.objects;

-- 2. P0 SECURITY: Prevent authenticated users from escalating their own role via public.profiles UPDATE
CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role
     AND COALESCE(auth.role(), '') <> 'service_role'
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators may modify profile roles';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_role_escalation();

-- 3. P1 SECURITY: Pin pg_temp in search_path for all scoring handover SECURITY DEFINER RPCs
ALTER FUNCTION public.claim_scoring_ownership(uuid, uuid, text, text) SET search_path = public, pg_temp;
ALTER FUNCTION public.request_scoring_handover(uuid, uuid, text, uuid, text, bigint, text) SET search_path = public, pg_temp;
ALTER FUNCTION public.respond_scoring_handover(uuid, uuid, text, text, text) SET search_path = public, pg_temp;
ALTER FUNCTION public.admin_takeover_scoring(uuid, uuid, text, uuid, text, text, text) SET search_path = public, pg_temp;

-- 4. P1 REALTIME: Publish scoring ownership & handover tables for instant read-only/handover UI sync
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.match_scoring_ownership;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.match_scoring_handovers;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 5. P1 DATA INTEGRITY: Keep tournaments.registered_teams_count synced with BOTH tournament_registrations & tournament_teams
CREATE OR REPLACE FUNCTION public.sync_tournament_registered_teams_count()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  tid uuid;
BEGIN
  tid := COALESCE(NEW.tournament_id, OLD.tournament_id);
  IF tid IS NOT NULL THEN
    UPDATE public.tournaments
    SET registered_teams_count = GREATEST(
      COALESCE((
        SELECT count(*)::int FROM public.tournament_registrations
        WHERE tournament_id = tid AND status = 'approved'
      ), 0),
      COALESCE((
        SELECT count(*)::int FROM public.tournament_teams
        WHERE tournament_id = tid
      ), 0)
    )
    WHERE id = tid;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_tournament_teams_count ON public.tournament_teams;
CREATE TRIGGER trg_sync_tournament_teams_count
  AFTER INSERT OR DELETE OR UPDATE ON public.tournament_teams
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_tournament_registered_teams_count();

-- 6. P2 PERFORMANCE: Add indexes on hottest unindexed foreign keys
CREATE INDEX IF NOT EXISTS idx_matches_team_a_id ON public.matches(team_a_id);
CREATE INDEX IF NOT EXISTS idx_matches_team_b_id ON public.matches(team_b_id);
CREATE INDEX IF NOT EXISTS idx_matches_winner_team_id ON public.matches(winner_team_id);
CREATE INDEX IF NOT EXISTS idx_matches_toss_winner_team_id ON public.matches(toss_winner_team_id);
CREATE INDEX IF NOT EXISTS idx_match_ball_events_bowler_id ON public.match_ball_events(bowler_id);
CREATE INDEX IF NOT EXISTS idx_match_ball_events_striker_id ON public.match_ball_events(striker_id);
CREATE INDEX IF NOT EXISTS idx_match_ball_events_non_striker_id ON public.match_ball_events(non_striker_id);
CREATE INDEX IF NOT EXISTS idx_match_ball_events_dismissed_id ON public.match_ball_events(dismissed_player_id);
CREATE INDEX IF NOT EXISTS idx_tournament_teams_team_id ON public.tournament_teams(team_id);
CREATE INDEX IF NOT EXISTS idx_tournament_registrations_team_id ON public.tournament_registrations(team_id);
CREATE INDEX IF NOT EXISTS idx_player_match_stats_player_id ON public.player_match_stats(player_id);
CREATE INDEX IF NOT EXISTS idx_player_match_stats_team_id ON public.player_match_stats(team_id);
CREATE INDEX IF NOT EXISTS idx_team_players_player_id ON public.team_players(player_id);
CREATE INDEX IF NOT EXISTS idx_match_squads_player_id ON public.match_squads(player_id);
CREATE INDEX IF NOT EXISTS idx_match_squads_team_id ON public.match_squads(team_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(user_id);
