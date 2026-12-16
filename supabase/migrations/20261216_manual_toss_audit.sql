-- Manual Real-World Toss Tracking & Audit Log Migration
-- Preserves existing matches, toss_winner_team_id, and toss_decision columns.

ALTER TABLE IF EXISTS public.matches
  ADD COLUMN IF NOT EXISTS toss_recorded_by TEXT,
  ADD COLUMN IF NOT EXISTS toss_recorded_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS public.toss_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  previous_winner_team_id UUID REFERENCES public.teams(id) ON DELETE SET NULL,
  previous_decision VARCHAR(10) CHECK (previous_decision IN ('bat', 'bowl')),
  new_winner_team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE RESTRICT,
  new_decision VARCHAR(10) NOT NULL CHECK (new_decision IN ('bat', 'bowl')),
  changed_by TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_toss_audit_logs_match_id
  ON public.toss_audit_logs (match_id, created_at DESC);

ALTER TABLE IF EXISTS public.toss_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can read toss audit logs" ON public.toss_audit_logs;
CREATE POLICY "Authenticated users can read toss audit logs"
  ON public.toss_audit_logs
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert toss audit logs" ON public.toss_audit_logs;
CREATE POLICY "Authenticated users can insert toss audit logs"
  ON public.toss_audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (true);
