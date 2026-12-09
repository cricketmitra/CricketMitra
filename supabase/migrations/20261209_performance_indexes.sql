-- Performance indexes for high-volume tournament, match, player, and registration queries
CREATE INDEX IF NOT EXISTS idx_matches_tournament_status ON public.matches (tournament_id, status);
CREATE INDEX IF NOT EXISTS idx_matches_date ON public.matches (match_date DESC);
CREATE INDEX IF NOT EXISTS idx_players_name_city ON public.players (full_name, city);
CREATE INDEX IF NOT EXISTS idx_registrations_tournament_status ON public.tournament_registrations (tournament_id, status);
