-- ==============================================================================
-- CricketMitra Migration 005: Organizer Managed Accounts (Host & Scorer Credentials)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS organizer_managed_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id UUID,
  organizer_name VARCHAR(255),
  tournament_id UUID,
  tournament_name VARCHAR(255),
  role VARCHAR(50) NOT NULL DEFAULT 'scorer', -- 'scorer', 'umpire', 'organizer'
  name VARCHAR(255) NOT NULL,
  username VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  assigned_match VARCHAR(255),
  status VARCHAR(50) DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE organizer_managed_accounts ENABLE ROW LEVEL SECURITY;

-- Allow public / authorized access to manage accounts
DROP POLICY IF EXISTS "Public can manage organizer accounts" ON organizer_managed_accounts;
CREATE POLICY "Public can manage organizer accounts" ON organizer_managed_accounts FOR ALL USING (true) WITH CHECK (true);

-- Seed default official accounts
INSERT INTO organizer_managed_accounts (
  id, organizer_name, tournament_name, role, name, username, password, phone, assigned_match
)
VALUES 
  (
    gen_random_uuid(),
    'Sarotiya Youth Cricket Club',
    'Sarotiya Premier League 2026',
    'scorer',
    'Md. Imran',
    'scorer',
    'Scorer@2026',
    '+91 98765 43212',
    'SPL Match 7 (SSK vs MR)'
  ),
  (
    gen_random_uuid(),
    'Sarotiya Youth Cricket Club',
    'Sarotiya Premier League 2026',
    'scorer',
    'Rajesh Kumar',
    'scorer_rajesh',
    'Rajesh@2026',
    '+91 98765 43215',
    'SPL Match 8 (UB vs GW)'
  ),
  (
    gen_random_uuid(),
    'Mahagama Sports Association',
    'Mahagama Champions Trophy 2026',
    'umpire',
    'Virendra Paswan',
    'umpire_virendra',
    'Umpire@2026',
    '+91 98765 43290',
    'All MCT Matches'
  ),
  (
    gen_random_uuid(),
    'Sarotiya Youth Cricket Club',
    'Sarotiya Premier League 2026',
    'organizer',
    'Sanjay Kumar (SPL Host)',
    'organizer',
    'Organizer@2026',
    '+91 98765 43211',
    'Tournament Director'
  )
ON CONFLICT (username) DO NOTHING;
