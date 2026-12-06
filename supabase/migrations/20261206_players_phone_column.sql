-- Add phone column & index to permanent global players registry
ALTER TABLE IF EXISTS public.players ADD COLUMN IF NOT EXISTS phone TEXT;
CREATE INDEX IF NOT EXISTS idx_players_phone ON public.players (phone);
