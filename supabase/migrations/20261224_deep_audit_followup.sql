-- CricketMitra Deep Audit Follow-up (2026-12-24)
-- Forward-only hardening:
--   1. Revoke residual broad table grants on scoring ownership/handover tables.
--   2. Remove duplicate unique index on match_ball_events.
--   3. Serialize match-number assignment and enforce per-tournament uniqueness.
--   4. Validate handover target scorer server-side inside the RPC.

-- 1. The tables created in 20261222 received Supabase default grants for
--    anon/authenticated (including TRUNCATE, which bypasses RLS). They are
--    service-role-only and accessed solely through API routes/RPCs.
REVOKE ALL ON TABLE
  public.match_scoring_ownership,
  public.match_scoring_handovers,
  public.match_scoring_ownership_history
FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE
  public.match_scoring_ownership,
  public.match_scoring_handovers,
  public.match_scoring_ownership_history
TO service_role;

-- 2. Drop the duplicate unique index left by an earlier migration; the
--    constraint-backed index still guarantees idempotency per match.
DROP INDEX IF EXISTS public.idx_match_ball_events_match_idempotency;

-- 3. Concurrency-safe match numbering per tournament.
CREATE OR REPLACE FUNCTION public.auto_assign_match_number()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.match_number IS NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(COALESCE(NEW.tournament_id::text, ''), 0));
    SELECT COALESCE(MAX(match_number), 0) + 1
    INTO NEW.match_number
    FROM public.matches
    WHERE tournament_id = NEW.tournament_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_matches_tournament_match_number
  ON public.matches (tournament_id, match_number)
  WHERE tournament_id IS NOT NULL AND match_number IS NOT NULL;

-- 4. Handover target validation: must be an active, non-archived scorer
--    assigned to the same tournament as the match.
CREATE OR REPLACE FUNCTION public.request_scoring_handover(
  p_match_id uuid,
  p_from_id uuid,
  p_from_name text,
  p_to_id uuid,
  p_to_name text,
  p_expected_version bigint,
  p_reason text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.match_scoring_ownership%ROWTYPE;
  v_match_status text;
  v_match_tournament_id uuid;
  v_handover public.match_scoring_handovers%ROWTYPE;
BEGIN
  IF p_from_id = p_to_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'cannot_handover_to_self');
  END IF;

  SELECT status, tournament_id INTO v_match_status, v_match_tournament_id
  FROM public.matches WHERE id = p_match_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'match_not_found');
  END IF;
  IF v_match_status IN ('completed', 'abandoned', 'cancelled', 'no_result') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'match_locked');
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.organizer_managed_accounts
    WHERE id = p_to_id
      AND lower(COALESCE(role, '')) = 'scorer'
      AND lower(COALESCE(status, 'active')) = 'active'
      AND archived_at IS NULL
      AND tournament_id = v_match_tournament_id
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_target_scorer');
  END IF;

  SELECT * INTO v_row FROM public.match_scoring_ownership WHERE match_id = p_match_id FOR UPDATE;
  IF NOT FOUND OR v_row.status <> 'active' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'no_active_owner');
  END IF;
  IF v_row.active_scorer_id <> p_from_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_active_owner');
  END IF;
  IF v_row.ownership_version <> p_expected_version THEN
    RETURN jsonb_build_object('ok', false, 'error', 'stale_ownership_version', 'current_version', v_row.ownership_version);
  END IF;

  IF EXISTS (SELECT 1 FROM public.match_scoring_handovers WHERE match_id = p_match_id AND status = 'pending') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'handover_already_pending');
  END IF;

  INSERT INTO public.match_scoring_handovers (
    match_id, from_scorer_id, from_scorer_name, to_scorer_id, to_scorer_name, expected_version, reason, status
  ) VALUES (
    p_match_id, p_from_id, COALESCE(p_from_name, ''), p_to_id, COALESCE(p_to_name, ''), p_expected_version, NULLIF(trim(COALESCE(p_reason, '')), ''), 'pending'
  )
  RETURNING * INTO v_handover;

  INSERT INTO public.match_scoring_ownership_history (
    match_id, event_type, actor_id, actor_name, from_scorer_id, to_scorer_id, ownership_version, reason
  ) VALUES (
    p_match_id, 'handover_requested', p_from_id, COALESCE(p_from_name, ''), p_from_id, p_to_id, v_row.ownership_version, v_handover.reason
  );

  RETURN jsonb_build_object('ok', true, 'handover', to_jsonb(v_handover));
END;
$$;

REVOKE ALL ON FUNCTION public.request_scoring_handover(uuid, uuid, text, uuid, text, bigint, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_scoring_handover(uuid, uuid, text, uuid, text, bigint, text)
  TO service_role;
