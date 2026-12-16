-- CricketMitra: centralized notification persistence, archive-first lifecycle,
-- and stricter RLS for notification/audit tables.
-- Forward-only migration. Enum values are added without being referenced in the
-- same transaction, so this file remains safe inside Supabase CLI migrations.

ALTER TYPE public.notification_status ADD VALUE IF NOT EXISTS 'queued';
ALTER TYPE public.notification_status ADD VALUE IF NOT EXISTS 'retrying';

-- Archive-first columns: destructive deletes are replaced by archived_at stamps
-- for tournament, team, player, match and registration records.
ALTER TABLE IF EXISTS public.tournaments ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE IF EXISTS public.teams ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE IF EXISTS public.players ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE IF EXISTS public.matches ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE IF EXISTS public.tournament_registrations ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_tournaments_archived_at ON public.tournaments (archived_at);
CREATE INDEX IF NOT EXISTS idx_teams_archived_at ON public.teams (archived_at);
CREATE INDEX IF NOT EXISTS idx_players_archived_at ON public.players (archived_at);
CREATE INDEX IF NOT EXISTS idx_matches_archived_at ON public.matches (archived_at);
CREATE INDEX IF NOT EXISTS idx_tournament_registrations_archived_at ON public.tournament_registrations (archived_at);

-- Notification engine idempotency + delivery metadata.
ALTER TABLE public.notification_events ADD COLUMN IF NOT EXISTS idempotency_key TEXT;
ALTER TABLE public.notification_jobs ADD COLUMN IF NOT EXISTS scheduled_for TIMESTAMPTZ;
ALTER TABLE public.notification_jobs ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ;
ALTER TABLE public.notification_jobs ADD COLUMN IF NOT EXISTS provider_message_id TEXT;

DROP INDEX IF EXISTS public.idx_notification_events_idempotency_key;
CREATE UNIQUE INDEX IF NOT EXISTS idx_notification_events_idempotency_key
  ON public.notification_events (idempotency_key);

CREATE INDEX IF NOT EXISTS idx_notification_jobs_event_created
  ON public.notification_jobs (event_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notification_jobs_recipient_created
  ON public.notification_jobs (recipient_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notification_jobs_status_scheduled
  ON public.notification_jobs (status, scheduled_for);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON public.audit_logs (created_at DESC);

-- Low-noise notification preferences: quiet hours, digest, push toggle.
ALTER TABLE public.user_preferences ADD COLUMN IF NOT EXISTS quiet_hours_start SMALLINT;
ALTER TABLE public.user_preferences ADD COLUMN IF NOT EXISTS quiet_hours_end SMALLINT;
ALTER TABLE public.user_preferences ADD COLUMN IF NOT EXISTS digest_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.user_preferences ADD COLUMN IF NOT EXISTS push_notifications BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.user_preferences ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_preferences_quiet_hours_range'
  ) THEN
    ALTER TABLE public.user_preferences
      ADD CONSTRAINT user_preferences_quiet_hours_range
      CHECK (
        (quiet_hours_start IS NULL OR quiet_hours_start BETWEEN 0 AND 23)
        AND (quiet_hours_end IS NULL OR quiet_hours_end BETWEEN 0 AND 23)
      );
  END IF;
END $$;

-- Notification/audit tables are written by server-side service role only.
REVOKE INSERT, UPDATE, DELETE ON public.notification_events FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.notification_jobs FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.notification_delivery_logs FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.email_message_logs FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.audit_logs FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.toss_audit_logs FROM anon, authenticated;
GRANT SELECT ON public.notification_events TO authenticated;
GRANT SELECT ON public.notification_jobs TO authenticated;
GRANT SELECT ON public.notification_delivery_logs TO authenticated;
GRANT SELECT ON public.email_message_logs TO authenticated;

ALTER TABLE public.notification_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_delivery_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_message_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.toss_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view notification events delivered to them" ON public.notification_events;
CREATE POLICY "Users can view notification events delivered to them"
  ON public.notification_events FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.notification_jobs j
      WHERE j.event_id = notification_events.id
        AND j.recipient_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users can view their own notification jobs" ON public.notification_jobs;
CREATE POLICY "Users can view their own notification jobs"
  ON public.notification_jobs FOR SELECT
  TO authenticated
  USING (recipient_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Users can view delivery logs for their own jobs" ON public.notification_delivery_logs;
CREATE POLICY "Users can view delivery logs for their own jobs"
  ON public.notification_delivery_logs FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.notification_jobs j
      WHERE j.id = notification_delivery_logs.job_id
        AND j.recipient_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Admins can view email message logs" ON public.email_message_logs;
CREATE POLICY "Admins can view email message logs"
  ON public.email_message_logs FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can view audit logs" ON public.audit_logs;
CREATE POLICY "Admins can view audit logs"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can view toss audit logs" ON public.toss_audit_logs;
CREATE POLICY "Admins can view toss audit logs"
  ON public.toss_audit_logs FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- Official result publication timestamp (set by admin publish action / atomic completion audit).
ALTER TABLE IF EXISTS public.matches ADD COLUMN IF NOT EXISTS result_published_at TIMESTAMPTZ;

-- Archive-first lifecycle for managed accounts.
ALTER TABLE IF EXISTS public.organizer_managed_accounts ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_organizer_managed_accounts_archived_at ON public.organizer_managed_accounts (archived_at);
