-- Atomic Match Completion & Standings Update RPC (DB-05 Remediation)
-- Forward-only migration: safely wraps matches completion + team_tournament_stats NRR upsert
-- inside a single row-locked PostgreSQL transaction. Preserves all existing tables and data.

CREATE OR REPLACE FUNCTION public.complete_match_with_standings_atomic(
  p_match_id UUID,
  p_result_type TEXT,
  p_winner_team_id UUID,
  p_loser_team_id UUID,
  p_win_margin TEXT,
  p_winner_runs INTEGER DEFAULT 0,
  p_winner_overs_decimal NUMERIC DEFAULT 0,
  p_loser_runs INTEGER DEFAULT 0,
  p_loser_overs_decimal NUMERIC DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_match RECORD;
  v_team_id UUID;
  v_is_winner BOOLEAN;
  v_rs INT;
  v_rc INT;
  v_of NUMERIC;
  v_ob NUMERIC;
  v_stat RECORD;
  v_played INT;
  v_won INT;
  v_lost INT;
  v_tied INT;
  v_nr INT;
  v_pts INT;
  v_new_rs INT;
  v_new_rc INT;
  v_new_of NUMERIC;
  v_new_ob NUMERIC;
  v_nrr NUMERIC;
BEGIN
  IF p_result_type NOT IN ('win', 'tie', 'no_result') THEN
    RAISE EXCEPTION 'Invalid result_type: %', p_result_type;
  END IF;

  SELECT id, tournament_id, team_a_id, team_b_id, status, winner_team_id, result_type
    INTO v_match
    FROM public.matches
   WHERE id = p_match_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Match % not found', p_match_id;
  END IF;

  -- Idempotent guard under concurrent completion calls
  IF v_match.status = 'completed' AND (
    v_match.winner_team_id IS NOT NULL OR v_match.result_type IN ('tie', 'no_result')
  ) THEN
    RETURN jsonb_build_object(
      'applied', true,
      'already_completed', true,
      'result_type', COALESCE(v_match.result_type, 'win')
    );
  END IF;

  UPDATE public.matches
     SET status = 'completed'::match_status,
         winner_team_id = CASE WHEN p_result_type = 'win' THEN p_winner_team_id ELSE NULL END,
         win_margin = LEFT(COALESCE(NULLIF(TRIM(p_win_margin), ''), 'Match completed'), 100),
         result_type = p_result_type,
         result_published_at = NULL,
         updated_at = NOW()
   WHERE id = p_match_id;

  IF v_match.tournament_id IS NOT NULL THEN
    FOREACH v_team_id IN ARRAY ARRAY[v_match.team_a_id, v_match.team_b_id]
    LOOP
      SELECT *
        INTO v_stat
        FROM public.team_tournament_stats
       WHERE tournament_id = v_match.tournament_id
         AND team_id = v_team_id
       FOR UPDATE;

      v_played := COALESCE(v_stat.played, 0) + 1;
      v_won := COALESCE(v_stat.won, 0);
      v_lost := COALESCE(v_stat.lost, 0);
      v_tied := COALESCE(v_stat.tied, 0);
      v_nr := COALESCE(v_stat.no_result, 0);
      v_pts := COALESCE(v_stat.points, 0);
      v_new_rs := COALESCE(v_stat.runs_scored, 0);
      v_new_rc := COALESCE(v_stat.runs_conceded, 0);
      v_new_of := COALESCE(v_stat.overs_faced, 0);
      v_new_ob := COALESCE(v_stat.overs_bowled, 0);

      IF p_result_type = 'win' THEN
        v_is_winner := (v_team_id = p_winner_team_id);
        IF v_is_winner THEN
          v_won := v_won + 1;
          v_pts := v_pts + 2;
          v_rs := GREATEST(0, COALESCE(p_winner_runs, 0));
          v_of := GREATEST(0, COALESCE(p_winner_overs_decimal, 0));
          v_rc := GREATEST(0, COALESCE(p_loser_runs, 0));
          v_ob := GREATEST(0, COALESCE(p_loser_overs_decimal, 0));
        ELSE
          v_lost := v_lost + 1;
          v_rs := GREATEST(0, COALESCE(p_loser_runs, 0));
          v_of := GREATEST(0, COALESCE(p_loser_overs_decimal, 0));
          v_rc := GREATEST(0, COALESCE(p_winner_runs, 0));
          v_ob := GREATEST(0, COALESCE(p_winner_overs_decimal, 0));
        END IF;
        v_new_rs := v_new_rs + v_rs;
        v_new_of := ROUND(v_new_of + v_of, 4);
        v_new_rc := v_new_rc + v_rc;
        v_new_ob := ROUND(v_new_ob + v_ob, 4);
      ELSIF p_result_type = 'tie' THEN
        v_tied := v_tied + 1;
        v_pts := v_pts + 1;
      ELSE
        v_nr := v_nr + 1;
        v_pts := v_pts + 1;
      END IF;

      v_nrr := ROUND(
        (CASE WHEN v_new_of > 0 THEN v_new_rs / v_new_of ELSE 0 END) -
        (CASE WHEN v_new_ob > 0 THEN v_new_rc / v_new_ob ELSE 0 END),
        3
      );

      INSERT INTO public.team_tournament_stats (
        tournament_id, team_id, played, won, lost, tied, no_result,
        points, runs_scored, overs_faced, runs_conceded, overs_bowled,
        net_run_rate, updated_at
      )
      VALUES (
        v_match.tournament_id, v_team_id, v_played, v_won, v_lost, v_tied, v_nr,
        v_pts, v_new_rs, v_new_of, v_new_rc, v_new_ob, v_nrr, NOW()
      )
      ON CONFLICT (tournament_id, team_id) DO UPDATE SET
        played = EXCLUDED.played,
        won = EXCLUDED.won,
        lost = EXCLUDED.lost,
        tied = EXCLUDED.tied,
        no_result = EXCLUDED.no_result,
        points = EXCLUDED.points,
        runs_scored = EXCLUDED.runs_scored,
        overs_faced = EXCLUDED.overs_faced,
        runs_conceded = EXCLUDED.runs_conceded,
        overs_bowled = EXCLUDED.overs_bowled,
        net_run_rate = EXCLUDED.net_run_rate,
        updated_at = NOW();
    END LOOP;
  END IF;

  RETURN jsonb_build_object(
    'applied', true,
    'already_completed', false,
    'result_type', p_result_type
  );
END;
$$;

REVOKE ALL ON FUNCTION public.complete_match_with_standings_atomic(
  UUID, TEXT, UUID, UUID, TEXT, INTEGER, NUMERIC, INTEGER, NUMERIC
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.complete_match_with_standings_atomic(
  UUID, TEXT, UUID, UUID, TEXT, INTEGER, NUMERIC, INTEGER, NUMERIC
) TO service_role;
