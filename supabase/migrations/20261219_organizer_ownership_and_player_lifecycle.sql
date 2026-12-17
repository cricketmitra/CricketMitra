-- 2026-12-19: Organizer ownership repair, player lifecycle fields and admin control support.
-- Forward-only. Never drops existing tables/data. Unmatched legacy tournaments are
-- flagged for admin review instead of being randomly assigned to an organizer.

BEGIN;

-- 1. Canonical account ownership for tournaments (the Android app authenticates
--    organizer_managed_accounts accounts, while tournaments.organizer_id references
--    organizer_profiles). Keeping both lets public/legacy joins stay valid.
ALTER TABLE public.tournaments
  ADD COLUMN IF NOT EXISTS owner_account_id UUID REFERENCES public.organizer_managed_accounts(id) ON DELETE SET NULL;
ALTER TABLE public.tournaments
  ADD COLUMN IF NOT EXISTS owner_review_required BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_tournaments_owner_account_id
  ON public.tournaments (owner_account_id);
CREATE INDEX IF NOT EXISTS idx_tournaments_owner_review_required
  ON public.tournaments (owner_review_required) WHERE owner_review_required;

-- A managed account owns at most one organizer profile. This is the explicit
-- account -> profile link used for authenticated ownership checks.
-- (organizer_managed_accounts.organizer_id is a separate legacy parent-account
-- field used when organizers create scorer accounts and is intentionally not repurposed.)
ALTER TABLE public.organizer_profiles
  ADD COLUMN IF NOT EXISTS managed_account_id UUID REFERENCES public.organizer_managed_accounts(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_organizer_profiles_managed_account_id
  ON public.organizer_profiles (managed_account_id) WHERE managed_account_id IS NOT NULL;

-- Remove an incompatible FK if an earlier draft of this migration created it.
ALTER TABLE public.organizer_managed_accounts
  DROP CONSTRAINT IF EXISTS organizer_managed_accounts_organizer_id_fkey;
DROP INDEX IF EXISTS public.idx_organizer_managed_accounts_organizer_id;

-- 2. Player lifecycle: archived_at already exists; add status, creator and merge pointer.
ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'active';
ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS created_by_account_id UUID REFERENCES public.organizer_managed_accounts(id) ON DELETE SET NULL;
ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS merged_into_player_id UUID REFERENCES public.players(id) ON DELETE SET NULL;

ALTER TABLE public.players DROP CONSTRAINT IF EXISTS players_status_check;
ALTER TABLE public.players
  ADD CONSTRAINT players_status_check CHECK (status IN ('active', 'inactive'));

CREATE INDEX IF NOT EXISTS idx_players_status ON public.players (status);
CREATE INDEX IF NOT EXISTS idx_players_created_by_account_id ON public.players (created_by_account_id);
CREATE INDEX IF NOT EXISTS idx_players_merged_into_player_id ON public.players (merged_into_player_id);

-- 3. Team creator ownership for organizer-scoped team management.
ALTER TABLE public.teams
  ADD COLUMN IF NOT EXISTS created_by_account_id UUID REFERENCES public.organizer_managed_accounts(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_teams_created_by_account_id ON public.teams (created_by_account_id);

-- 4. Trustworthy legacy backfill only: exact unique email match between an
--    organizer account login and an organizer profile contact email.
WITH matched AS (
  SELECT oma.id AS account_id, op.id AS profile_id
  FROM public.organizer_managed_accounts oma
  JOIN public.organizer_profiles op
    ON lower(op.contact_email) = lower(oma.username)
  WHERE oma.archived_at IS NULL
    AND op.managed_account_id IS NULL
    AND oma.role IN ('organizer', 'admin')
    AND (
      SELECT count(*) FROM public.organizer_profiles op2
      WHERE lower(op2.contact_email) = lower(oma.username)
        AND op2.managed_account_id IS NULL
    ) = 1
)
UPDATE public.organizer_profiles op
SET managed_account_id = m.account_id
FROM matched m
WHERE op.id = m.profile_id;

-- Backfill tournament.owner_account_id only when exactly one account maps to the
-- tournament's organizer profile.
WITH unique_owner AS (
  SELECT t.id AS tournament_id, min(op.managed_account_id::text)::uuid AS account_id
  FROM public.tournaments t
  JOIN public.organizer_profiles op ON op.id = t.organizer_id
  WHERE t.owner_account_id IS NULL
    AND op.managed_account_id IS NOT NULL
  GROUP BY t.id
  HAVING count(*) = 1
)
UPDATE public.tournaments t
SET owner_account_id = u.account_id,
    owner_review_required = FALSE
FROM unique_owner u
WHERE t.id = u.tournament_id;

-- Flag remaining legacy records for admin review (no random assignment).
UPDATE public.tournaments
SET owner_review_required = TRUE
WHERE owner_account_id IS NULL;

INSERT INTO public.audit_logs (action, entity_type, entity_id, details)
SELECT
  'TOURNAMENT_OWNERSHIP_REVIEW_REQUIRED',
  'tournaments',
  t.id::text,
  jsonb_build_object(
    'reason', 'No verified organizer account mapped to legacy organizer profile',
    'organizer_profile_id', t.organizer_id,
    'migration', '20261219_organizer_ownership_and_player_lifecycle'
  )
FROM public.tournaments t
WHERE t.owner_account_id IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.audit_logs a
    WHERE a.action = 'TOURNAMENT_OWNERSHIP_REVIEW_REQUIRED'
      AND a.entity_id = t.id::text
  );

-- 5. RLS defense-in-depth: exact authenticated account ownership is accepted
--    alongside the legacy profile owner/admin checks; never broadened to anon.
DROP POLICY IF EXISTS "Public can view published tournaments" ON public.tournaments;
CREATE POLICY "Public can view published tournaments"
  ON public.tournaments FOR SELECT
  USING (
    status <> ALL (ARRAY['draft'::public.tournament_status, 'hidden'::public.tournament_status])
    OR owner_account_id = auth.uid()
    OR is_organizer_owner(organizer_id)
    OR is_admin()
  );

DROP POLICY IF EXISTS "Organizers can update their own tournaments" ON public.tournaments;
CREATE POLICY "Organizers can update their own tournaments"
  ON public.tournaments FOR UPDATE
  USING (owner_account_id = auth.uid() OR is_organizer_owner(organizer_id) OR is_admin())
  WITH CHECK (owner_account_id = auth.uid() OR is_organizer_owner(organizer_id) OR is_admin());

DROP POLICY IF EXISTS "Organizers can create tournaments" ON public.tournaments;
CREATE POLICY "Organizers can create tournaments"
  ON public.tournaments FOR INSERT
  WITH CHECK (owner_account_id = auth.uid() OR is_organizer_owner(organizer_id) OR is_admin());

COMMIT;
