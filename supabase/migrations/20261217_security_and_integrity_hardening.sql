-- ============================================================================
-- CricketMitra Forward-Only Security & Integrity Hardening
-- Safe to apply on existing production data. No destructive drops/truncates.
-- Service-role API routes bypass RLS; browser/mobile clients only receive
-- least-privilege access.
-- ============================================================================

-- 1. Private OTP storage (replaces legacy platform_settings otp_reset_* rows).
CREATE TABLE IF NOT EXISTS public.password_reset_otps (
  identifier_hash TEXT PRIMARY KEY,
  identifier TEXT NOT NULL,
  email TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('login', 'reset')),
  expires_at TIMESTAMPTZ NOT NULL,
  last_sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  attempts INT NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  used BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.password_reset_otps ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.password_reset_otps FROM anon, authenticated;
GRANT ALL ON public.password_reset_otps TO service_role;
DROP POLICY IF EXISTS "Service role manages OTP records" ON public.password_reset_otps;

-- Legacy otp_reset_* rows in platform_settings are no longer read by the app.
-- They are intentionally NOT deleted by this migration to keep it non-destructive.
-- Administrators may archive/remove them manually after verifying no rollback need.

-- 2. platform_settings: public clients may only read allowlisted public keys.
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can view public platform settings" ON public.platform_settings;
DROP POLICY IF EXISTS "Public can manage platform settings" ON public.platform_settings;
DROP POLICY IF EXISTS "Public can view allowlisted platform settings" ON public.platform_settings;
DROP POLICY IF EXISTS "Admins can manage platform settings" ON public.platform_settings;

REVOKE ALL ON public.platform_settings FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.platform_settings FROM authenticated;
GRANT SELECT ON public.platform_settings TO anon, authenticated;
GRANT ALL ON public.platform_settings TO service_role;

CREATE POLICY "Public can view allowlisted platform settings"
  ON public.platform_settings
  FOR SELECT
  TO anon, authenticated
  USING (
    key IN ('site_branding', 'mobile_app_latest')
    OR key LIKE 'match_stream_%'
    OR key LIKE 'match_poll_%'
    OR key LIKE 'match_motm_%'
  );

CREATE POLICY "Admins can manage platform settings"
  ON public.platform_settings
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 3. Managed accounts: remove anonymous direct reads/writes of password hashes.
-- All login/registration/account management flows go through authenticated API routes.
ALTER TABLE public.organizer_managed_accounts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can manage organizer accounts" ON public.organizer_managed_accounts;
DROP POLICY IF EXISTS "Allow full CRUD for app" ON public.organizer_managed_accounts;
DROP POLICY IF EXISTS "Admins can manage organizer accounts" ON public.organizer_managed_accounts;
REVOKE ALL ON public.organizer_managed_accounts FROM anon;
REVOKE ALL ON public.organizer_managed_accounts FROM authenticated;
GRANT ALL ON public.organizer_managed_accounts TO service_role;
CREATE POLICY "Admins can manage organizer accounts"
  ON public.organizer_managed_accounts
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 4. Public registration: prevent clients from self-approving or altering payment/status.
DROP POLICY IF EXISTS "Anyone can submit tournament registration" ON public.tournament_registrations;
DROP POLICY IF EXISTS "Public can insert tournament registrations" ON public.tournament_registrations;
DROP POLICY IF EXISTS "Public can view tournament registrations" ON public.tournament_registrations;
DROP POLICY IF EXISTS "Public can manage tournament registrations" ON public.tournament_registrations;
CREATE POLICY "Anyone can submit tournament registration"
  ON public.tournament_registrations
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    COALESCE(status, 'pending') = 'pending'
    AND COALESCE(payment_status, 'pending') = 'pending'
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.tournament_registrations TO service_role;

-- 5. Toss audit logs: no browser direct writes; API/scorer RPCs record audit via service role.
ALTER TABLE IF EXISTS public.toss_audit_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Authenticated users can insert toss audit logs" ON public.toss_audit_logs;
DROP POLICY IF EXISTS "Authenticated users can read toss audit logs" ON public.toss_audit_logs;
DROP POLICY IF EXISTS "Admins can read toss audit logs" ON public.toss_audit_logs;
REVOKE ALL ON public.toss_audit_logs FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.toss_audit_logs FROM authenticated;
GRANT SELECT ON public.toss_audit_logs TO authenticated;
GRANT ALL ON public.toss_audit_logs TO service_role;
CREATE POLICY "Admins can read toss audit logs"
  ON public.toss_audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- 6. Scoring idempotency: guarantee unique event identity per match.
CREATE UNIQUE INDEX IF NOT EXISTS idx_match_ball_events_match_idempotency
  ON public.match_ball_events(match_id, idempotency_key);

-- 7. Audit log helper table permissions remain service-role only for writes.
ALTER TABLE IF EXISTS public.audit_logs ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.audit_logs FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.audit_logs FROM authenticated;
GRANT ALL ON public.audit_logs TO service_role;
