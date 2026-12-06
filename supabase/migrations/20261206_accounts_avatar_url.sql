-- Add optional avatar_url column to organizer_managed_accounts for persistent profile pictures
ALTER TABLE IF EXISTS public.organizer_managed_accounts
  ADD COLUMN IF NOT EXISTS avatar_url TEXT;
