-- CricketMitra: Single Active Scorer + Controlled Handover + Admin Emergency Takeover
-- Forward-only, non-destructive migration. Preserves all existing matches and ball events.

CREATE TABLE IF NOT EXISTS public.match_scoring_ownership (
  match_id uuid PRIMARY KEY REFERENCES public.matches(id) ON DELETE CASCADE,
  active_scorer_id uuid NOT NULL,
  active_scorer_name text NOT NULL DEFAULT '',
  active_scorer_role text NOT NULL DEFAULT 'scorer',
  ownership_version bigint NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'locked', 'revoked')),
  started_at timestamptz NOT NULL DEFAULT now(),
  last_event_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.match_scoring_handovers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  from_scorer_id uuid NOT NULL,
  from_scorer_name text NOT NULL DEFAULT '',
  to_scorer_id uuid NOT NULL,
  to_scorer_name text NOT NULL DEFAULT '',
  expected_version bigint NOT NULL,
  reason text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled', 'expired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_match_handover_pending
  ON public.match_scoring_handovers (match_id)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_match_handovers_match_created
  ON public.match_scoring_handovers (match_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.match_scoring_ownership_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN (
    'claim',
    'handover_requested',
    'handover_accepted',
    'handover_rejected',
    'handover_cancelled',
    'handover_expired',
    'admin_takeover',
    'revoked'
  )),
  actor_id uuid NOT NULL,
  actor_name text NOT NULL DEFAULT '',
  from_scorer_id uuid,
  to_scorer_id uuid,
  ownership_version bigint,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_match_ownership_history_match_created
  ON public.match_scoring_ownership_history (match_id, created_at DESC);

ALTER TABLE public.match_scoring_ownership ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_scoring_handovers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_scoring_ownership_history ENABLE ROW LEVEL SECURITY;

-- 1. Atomic claim: grants ownership only if match has no active owner (or caller already owns it)
CREATE OR REPLACE FUNCTION public.claim_scoring_ownership(
  p_match_id uuid,
  p_actor_id uuid,
  p_actor_name text,
  p_actor_role text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match_status text;
  v_row public.match_scoring_ownership%ROWTYPE;
BEGIN
  SELECT status INTO v_match_status FROM public.matches WHERE id = p_match_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'match_not_found');
  END IF;
  IF v_match_status IN ('completed', 'abandoned', 'cancelled', 'no_result') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'match_locked');
  END IF;

  SELECT * INTO v_row FROM public.match_scoring_ownership WHERE match_id = p_match_id FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.match_scoring_ownership (
      match_id, active_scorer_id, active_scorer_name, active_scorer_role, ownership_version, status
    ) VALUES (
      p_match_id, p_actor_id, COALESCE(p_actor_name, ''), COALESCE(p_actor_role, 'scorer'), 1, 'active'
    )
    RETURNING * INTO v_row;

    INSERT INTO public.match_scoring_ownership_history (
      match_id, event_type, actor_id, actor_name, to_scorer_id, ownership_version, reason
    ) VALUES (
      p_match_id, 'claim', p_actor_id, COALESCE(p_actor_name, ''), p_actor_id, v_row.ownership_version, 'Initial scoring ownership claim'
    );
    RETURN jsonb_build_object('ok', true, 'ownership', to_jsonb(v_row));
  END IF;

  IF v_row.active_scorer_id = p_actor_id AND v_row.status = 'active' THEN
    RETURN jsonb_build_object('ok', true, 'ownership', to_jsonb(v_row));
  END IF;

  RETURN jsonb_build_object(
    'ok', false,
    'error', 'already_owned',
    'active_scorer_id', v_row.active_scorer_id,
    'active_scorer_name', v_row.active_scorer_name,
    'ownership_version', v_row.ownership_version
  );
END;
$$;

-- 2. Atomic handover request: only active scorer with matching fencing version can request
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
SET search_path = public
AS $$
DECLARE
  v_row public.match_scoring_ownership%ROWTYPE;
  v_match_status text;
  v_handover public.match_scoring_handovers%ROWTYPE;
BEGIN
  IF p_from_id = p_to_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'cannot_handover_to_self');
  END IF;

  SELECT status INTO v_match_status FROM public.matches WHERE id = p_match_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'match_not_found');
  END IF;
  IF v_match_status IN ('completed', 'abandoned', 'cancelled', 'no_result') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'match_locked');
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

-- 3. Atomic handover response: accept transfers ownership + bumps fencing token; reject/cancel keeps current owner
CREATE OR REPLACE FUNCTION public.respond_scoring_handover(
  p_handover_id uuid,
  p_actor_id uuid,
  p_decision text,
  p_actor_name text,
  p_actor_role text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_h public.match_scoring_handovers%ROWTYPE;
  v_row public.match_scoring_ownership%ROWTYPE;
  v_match_status text;
BEGIN
  IF p_decision NOT IN ('accepted', 'rejected', 'cancelled') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_decision');
  END IF;

  SELECT * INTO v_h FROM public.match_scoring_handovers WHERE id = p_handover_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'handover_not_found');
  END IF;
  IF v_h.status <> 'pending' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'handover_not_pending');
  END IF;

  SELECT * INTO v_row FROM public.match_scoring_ownership WHERE match_id = v_h.match_id FOR UPDATE;

  IF p_decision = 'cancelled' THEN
    IF v_h.from_scorer_id <> p_actor_id THEN
      RETURN jsonb_build_object('ok', false, 'error', 'only_requester_can_cancel');
    END IF;
    UPDATE public.match_scoring_handovers SET status = 'cancelled', resolved_at = now() WHERE id = p_handover_id RETURNING * INTO v_h;
    INSERT INTO public.match_scoring_ownership_history (
      match_id, event_type, actor_id, actor_name, from_scorer_id, to_scorer_id, ownership_version, reason
    ) VALUES (
      v_h.match_id, 'handover_cancelled', p_actor_id, COALESCE(p_actor_name, ''), v_h.from_scorer_id, v_h.to_scorer_id, v_row.ownership_version, v_h.reason
    );
    RETURN jsonb_build_object('ok', true, 'handover', to_jsonb(v_h), 'ownership', to_jsonb(v_row));
  END IF;

  IF v_h.to_scorer_id <> p_actor_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'only_recipient_can_respond');
  END IF;

  IF p_decision = 'rejected' THEN
    UPDATE public.match_scoring_handovers SET status = 'rejected', resolved_at = now() WHERE id = p_handover_id RETURNING * INTO v_h;
    INSERT INTO public.match_scoring_ownership_history (
      match_id, event_type, actor_id, actor_name, from_scorer_id, to_scorer_id, ownership_version, reason
    ) VALUES (
      v_h.match_id, 'handover_rejected', p_actor_id, COALESCE(p_actor_name, ''), v_h.from_scorer_id, v_h.to_scorer_id, v_row.ownership_version, v_h.reason
    );
    RETURN jsonb_build_object('ok', true, 'handover', to_jsonb(v_h), 'ownership', to_jsonb(v_row));
  END IF;

  -- Accept path: verify match still open and fencing token still matches
  SELECT status INTO v_match_status FROM public.matches WHERE id = v_h.match_id;
  IF v_match_status IN ('completed', 'abandoned', 'cancelled', 'no_result') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'match_locked');
  END IF;
  IF NOT FOUND OR v_row.active_scorer_id <> v_h.from_scorer_id OR v_row.ownership_version <> v_h.expected_version THEN
    UPDATE public.match_scoring_handovers SET status = 'expired', resolved_at = now() WHERE id = p_handover_id;
    RETURN jsonb_build_object('ok', false, 'error', 'stale_ownership_version');
  END IF;

  UPDATE public.match_scoring_ownership
  SET active_scorer_id = p_actor_id,
      active_scorer_name = COALESCE(p_actor_name, v_h.to_scorer_name),
      active_scorer_role = COALESCE(p_actor_role, 'scorer'),
      ownership_version = ownership_version + 1,
      status = 'active',
      started_at = now(),
      updated_at = now()
  WHERE match_id = v_h.match_id
  RETURNING * INTO v_row;

  UPDATE public.match_scoring_handovers SET status = 'accepted', resolved_at = now() WHERE id = p_handover_id RETURNING * INTO v_h;

  INSERT INTO public.match_scoring_ownership_history (
    match_id, event_type, actor_id, actor_name, from_scorer_id, to_scorer_id, ownership_version, reason
  ) VALUES (
    v_h.match_id, 'handover_accepted', p_actor_id, COALESCE(p_actor_name, ''), v_h.from_scorer_id, p_actor_id, v_row.ownership_version, v_h.reason
  );

  RETURN jsonb_build_object('ok', true, 'handover', to_jsonb(v_h), 'ownership', to_jsonb(v_row));
END;
$$;

-- 4. Atomic admin emergency takeover: mandatory reason, bumps fencing token, cancels pending handover
CREATE OR REPLACE FUNCTION public.admin_takeover_scoring(
  p_match_id uuid,
  p_admin_id uuid,
  p_admin_name text,
  p_to_id uuid,
  p_to_name text,
  p_to_role text,
  p_reason text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.match_scoring_ownership%ROWTYPE;
  v_prev_id uuid;
  v_reason text;
BEGIN
  v_reason := trim(COALESCE(p_reason, ''));
  IF length(v_reason) < 3 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'reason_required');
  END IF;

  SELECT * INTO v_row FROM public.match_scoring_ownership WHERE match_id = p_match_id FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.match_scoring_ownership (
      match_id, active_scorer_id, active_scorer_name, active_scorer_role, ownership_version, status
    ) VALUES (
      p_match_id, p_to_id, COALESCE(p_to_name, ''), COALESCE(p_to_role, 'scorer'), 1, 'active'
    )
    RETURNING * INTO v_row;
    v_prev_id := NULL;
  ELSE
    v_prev_id := v_row.active_scorer_id;
    UPDATE public.match_scoring_ownership
    SET active_scorer_id = p_to_id,
        active_scorer_name = COALESCE(p_to_name, ''),
        active_scorer_role = COALESCE(p_to_role, 'scorer'),
        ownership_version = ownership_version + 1,
        status = 'active',
        started_at = now(),
        updated_at = now()
    WHERE match_id = p_match_id
    RETURNING * INTO v_row;
  END IF;

  UPDATE public.match_scoring_handovers
  SET status = 'cancelled', resolved_at = now()
  WHERE match_id = p_match_id AND status = 'pending';

  INSERT INTO public.match_scoring_ownership_history (
    match_id, event_type, actor_id, actor_name, from_scorer_id, to_scorer_id, ownership_version, reason
  ) VALUES (
    p_match_id, 'admin_takeover', p_admin_id, COALESCE(p_admin_name, ''), v_prev_id, p_to_id, v_row.ownership_version, v_reason
  );

  RETURN jsonb_build_object('ok', true, 'ownership', to_jsonb(v_row));
END;
$$;

REVOKE ALL ON FUNCTION public.claim_scoring_ownership(uuid, uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.request_scoring_handover(uuid, uuid, text, uuid, text, bigint, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.respond_scoring_handover(uuid, uuid, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_takeover_scoring(uuid, uuid, text, uuid, text, text, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.claim_scoring_ownership(uuid, uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.request_scoring_handover(uuid, uuid, text, uuid, text, bigint, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.respond_scoring_handover(uuid, uuid, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_takeover_scoring(uuid, uuid, text, uuid, text, text, text) TO service_role;
