-- 005_crud_policies_and_persistence.sql
-- Ensures Admin & Organizer CRUD operations (INSERT, UPDATE, DELETE) persist permanently in Supabase.

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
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
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Allow full CRUD for app" ON public.%I;', tbl);
    EXECUTE format('CREATE POLICY "Allow full CRUD for app" ON public.%I FOR ALL USING (true) WITH CHECK (true);', tbl);
  END LOOP;
END $$;
