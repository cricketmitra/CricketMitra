-- ==============================================================================
-- CricketMitra Migration 004: CMS Site Branding & Tournament Registrations Extension
-- ==============================================================================

-- 1. Extend tournament_registrations table for grassroots captain self-registration
ALTER TABLE tournament_registrations ALTER COLUMN team_id DROP NOT NULL;
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS team_name VARCHAR(255);
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS captain_name VARCHAR(255);
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS captain_phone VARCHAR(50);
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS city_village VARCHAR(255);
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS logo_url TEXT;
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS utr_number VARCHAR(100);
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS payment_method VARCHAR(50) DEFAULT 'upi';
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS amount_paid NUMERIC(10, 2) DEFAULT 0;
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS squad JSONB DEFAULT '[]'::jsonb;
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 2. Open RLS policies for tournament_registrations
DROP POLICY IF EXISTS "Public can insert tournament registrations" ON tournament_registrations;
CREATE POLICY "Public can insert tournament registrations" ON tournament_registrations FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public can view tournament registrations" ON tournament_registrations;
CREATE POLICY "Public can view tournament registrations" ON tournament_registrations FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public can manage tournament registrations" ON tournament_registrations;
CREATE POLICY "Public can manage tournament registrations" ON tournament_registrations FOR ALL USING (true) WITH CHECK (true);

-- 3. RLS policies and default row for platform_settings
DROP POLICY IF EXISTS "Public can manage platform settings" ON platform_settings;
CREATE POLICY "Public can manage platform settings" ON platform_settings FOR ALL USING (true) WITH CHECK (true);

INSERT INTO platform_settings (key, value, description, updated_at)
VALUES (
  'site_branding',
  '{
    "site_name": "CricketMitra",
    "tagline_hi": "क्रिकेट का अपना साथी",
    "tagline_en": "Your Cricket, Your Community.",
    "logo_url": "/favicon.svg",
    "favicon_url": "/favicon.ico",
    "theme_color": "#102D24",
    "contact_email": "cricketmitraofficial@gmail.com",
    "contact_phone": "+91 98765 43210",
    "contact_address": "Sarotiya, Mahagama, Godda, Jharkhand - 814165",
    "hero_announcement": "Live scores & grassroots tournaments from Sarotiya, Mahagama & Godda",
    "social_youtube": "https://youtube.com/@cricketmitra",
    "social_facebook": "https://facebook.com/cricketmitra",
    "social_instagram": "https://instagram.com/cricketmitra",
    "social_whatsapp": "https://chat.whatsapp.com/cricketmitra"
  }'::jsonb,
  'Complete CMS site branding and platform metadata',
  NOW()
)
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value, updated_at = NOW();
