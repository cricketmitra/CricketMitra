-- ====================================================================
-- CricketMitra (क्रिकेट का अपना साथी) – 003_seed_data.sql
-- Authentic Initial Seed Data for Sarotiya, Mahagama, Godda & Nearby
-- ====================================================================

-- 1. GEOGRAPHY: DISTRICTS
INSERT INTO districts (id, name, state, is_active) VALUES
('d1111111-1111-1111-1111-111111111111', 'Godda', 'Jharkhand', TRUE),
('d2222222-2222-2222-2222-222222222222', 'Banka', 'Bihar', TRUE),
('d3333333-3333-3333-3333-333333333333', 'Bhagalpur', 'Bihar', TRUE),
('d4444444-4444-4444-4444-444444444444', 'Sahibganj', 'Jharkhand', TRUE),
('d5555555-5555-5555-5555-555555555555', 'Dumka', 'Jharkhand', TRUE)
ON CONFLICT (name, state) DO NOTHING;

-- 2. BLOCKS IN GODDA DISTRICT
INSERT INTO blocks (id, district_id, name, is_active) VALUES
('b1111111-1111-1111-1111-111111111111', 'd1111111-1111-1111-1111-111111111111', 'Mahagama', TRUE),
('b2222222-2222-2222-2222-222222222222', 'd1111111-1111-1111-1111-111111111111', 'Meharma', TRUE),
('b3333333-3333-3333-3333-333333333333', 'd1111111-1111-1111-1111-111111111111', 'Boarijor', TRUE),
('b4444444-4444-4444-4444-444444444444', 'd1111111-1111-1111-1111-111111111111', 'Godda Sadar', TRUE),
('b5555555-5555-5555-5555-555555555555', 'd1111111-1111-1111-1111-111111111111', 'Pathargama', TRUE)
ON CONFLICT (district_id, name) DO NOTHING;

-- 3. LOCALITIES (Targeting Sarotiya 814165)
INSERT INTO localities (id, block_id, name, pincode, latitude, longitude, is_active) VALUES
('l1111111-1111-1111-1111-111111111111', 'b1111111-1111-1111-1111-111111111111', 'Sarotiya', '814165', 25.018500, 87.312900, TRUE),
('l2222222-2222-2222-2222-222222222222', 'b1111111-1111-1111-1111-111111111111', 'Mahagama Bazaar', '814154', 25.022100, 87.319000, TRUE),
('l3333333-3333-3333-3333-333333333333', 'b1111111-1111-1111-1111-111111111111', 'Urjanagar', '814154', 25.045000, 87.332000, TRUE),
('l4444444-4444-4444-4444-444444444444', 'b4444444-4444-4444-4444-444444444444', 'Godda Town', '814133', 24.826700, 87.213600, TRUE)
ON CONFLICT (block_id, name, pincode) DO NOTHING;

-- 4. VENUES
INSERT INTO venues (id, locality_id, name, address, pitch_type, boundary_distance_meters, latitude, longitude, is_verified) VALUES
('v1111111-1111-1111-1111-111111111111', 'l1111111-1111-1111-1111-111111111111', 'Gandhi Maidan, Sarotiya', 'Near Primary Health Centre, Sarotiya, Mahagama, Godda 814165', 'soil', 65, 25.0186, 87.3130, TRUE),
('v2222222-2222-2222-2222-222222222222', 'l2222222-2222-2222-2222-222222222222', 'High School Stadium, Mahagama', 'Main Road, Mahagama, Godda 814154', 'matting', 70, 25.0225, 87.3195, TRUE),
('v3333333-3333-3333-3333-333333333333', 'l3333333-3333-3333-3333-333333333333', 'ECL Urjanagar Ground', 'Urjanagar Township, Mahagama, Godda 814154', 'soil', 75, 25.0455, 87.3325, TRUE)
ON CONFLICT DO NOTHING;

-- 5. FEATURE FLAGS & SETTINGS
INSERT INTO feature_flags (flag_name, is_enabled, description) VALUES
('enable_experimental_whatsapp', FALSE, 'Decoupled QR-linked device WhatsApp notifications (Experimental, Organizers only)'),
('enable_email_notifications', TRUE, 'Email delivery via Resend/SMTP'),
('enable_public_registration', TRUE, 'Allow teams to submit tournament registration requests online'),
('enable_offline_scorer_sync', TRUE, 'Allow scorers to queue events locally and sync on network restoration')
ON CONFLICT (flag_name) DO UPDATE SET is_enabled = EXCLUDED.is_enabled;

INSERT INTO platform_settings (key, value, description) VALUES
('default_location', '{"locality": "Sarotiya", "block": "Mahagama", "district": "Godda", "state": "Jharkhand", "pincode": "814165"}'::jsonb, 'Default platform home location'),
('contact_support', '{"phone": "+919800000000", "email": "support@cricketmitra.in"}'::jsonb, 'Platform support contacts'),
('scoring_rules', '{"wide_penalty": 1, "no_ball_penalty": 1, "max_overs_custom": 50}'::jsonb, 'Global cricket scoring rules')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;

-- 6. TEAMS
INSERT INTO teams (id, name, short_name, slug, city, district, matches_played, matches_won, matches_lost, matches_tied) VALUES
('t1111111-1111-1111-1111-111111111111', 'Sarotiya Super Kings', 'SSK', 'sarotiya-super-kings', 'Sarotiya', 'Godda', 4, 3, 1, 0),
('t2222222-2222-2222-2222-222222222222', 'Mahagama Royals', 'MR', 'mahagama-royals', 'Mahagama', 'Godda', 4, 2, 2, 0),
('t3333333-3333-3333-3333-333333333333', 'Godda Warriors', 'GW', 'godda-warriors', 'Godda', 'Godda', 4, 2, 2, 0),
('t4444444-4444-4444-4444-444444444444', 'Urjanagar Blasters', 'UB', 'urjanagar-blasters', 'Urjanagar', 'Godda', 4, 1, 3, 0),
('t5555555-5555-5555-5555-555555555555', 'Kahalgaon Strikers', 'KS', 'kahalgaon-strikers', 'Kahalgaon', 'Bhagalpur', 3, 2, 1, 0),
('t6666666-6666-6666-6666-666666666666', 'Banka Titans', 'BT', 'banka-titans', 'Banka', 'Banka', 3, 1, 2, 0)
ON CONFLICT (slug) DO NOTHING;

-- 7. PLAYERS
INSERT INTO players (id, full_name, slug, batting_style, bowling_style, playing_role, city, matches, innings, runs, highest_score, highest_score_not_out, batting_average, batting_strike_rate, fifties, hundreds, fours, sixes, wickets, overs_bowled, runs_conceded, bowling_average, bowling_economy, best_bowling_figures, catches) VALUES
('p1111111-1111-1111-1111-111111111111', 'Aman Kumar', 'aman-kumar-sarotiya', 'Right-hand bat', 'Right-arm medium', 'All-rounder', 'Sarotiya', 12, 11, 342, 78, TRUE, 38.00, 142.50, 3, 0, 34, 18, 14, 38.2, 248, 17.71, 6.47, '4/18', 8),
('p2222222-2222-2222-2222-222222222222', 'Rahul Ansari', 'rahul-ansari-mahagama', 'Right-hand bat', 'Right-arm fast', 'Bowler', 'Mahagama', 14, 8, 86, 24, FALSE, 14.33, 110.25, 0, 0, 6, 4, 22, 48.0, 312, 14.18, 6.50, '5/21', 5),
('p3333333-3333-3333-3333-333333333333', 'Vicky Singh', 'vicky-singh-sarotiya', 'Right-hand bat', 'None', 'Top-order Batter', 'Sarotiya', 10, 10, 385, 92, FALSE, 42.77, 155.24, 4, 0, 42, 22, 0, 0.0, 0, 0.00, 0.00, '0/0', 6),
('p4444444-4444-4444-4444-444444444444', 'Md. Arbaaz', 'md-arbaaz-mahagama', 'Left-hand bat', 'None', 'Wicketkeeper Batter', 'Mahagama', 12, 12, 290, 64, TRUE, 32.22, 131.81, 2, 0, 28, 12, 0, 0.0, 0, 0.00, 0.00, '0/0', 12),
('p5555555-5555-5555-5555-555555555555', 'Deepak Murmu', 'deepak-murmu-godda', 'Right-hand bat', 'Right-arm fast', 'All-rounder', 'Godda', 11, 10, 245, 58, FALSE, 24.50, 138.41, 1, 0, 22, 14, 12, 34.0, 230, 19.16, 6.76, '3/16', 7),
('p6666666-6666-6666-6666-666666666666', 'Sachin Yadav', 'sachin-yadav-urjanagar', 'Right-hand bat', 'Right-arm spin', 'Bowler', 'Urjanagar', 9, 6, 52, 18, TRUE, 13.00, 96.29, 0, 0, 4, 1, 15, 32.4, 198, 13.20, 6.06, '4/14', 4),
('p7777777-7777-7777-7777-777777777777', 'Prince Tiwari', 'prince-tiwari-kahalgaon', 'Left-hand bat', 'Right-arm medium', 'Top-order Batter', 'Kahalgaon', 8, 8, 310, 84, FALSE, 38.75, 148.32, 3, 0, 31, 16, 4, 12.0, 88, 22.00, 7.33, '2/18', 3)
ON CONFLICT (slug) DO NOTHING;

-- Associate captains with teams
UPDATE teams SET captain_id = 'p1111111-1111-1111-1111-111111111111' WHERE id = 't1111111-1111-1111-1111-111111111111';
UPDATE teams SET captain_id = 'p2222222-2222-2222-2222-222222222222' WHERE id = 't2222222-2222-2222-2222-222222222222';
UPDATE teams SET captain_id = 'p5555555-5555-5555-5555-555555555555' WHERE id = 't3333333-3333-3333-3333-333333333333';
UPDATE teams SET captain_id = 'p6666666-6666-6666-6666-666666666666' WHERE id = 't4444444-4444-4444-4444-444444444444';
UPDATE teams SET captain_id = 'p7777777-7777-7777-7777-777777777777' WHERE id = 't5555555-5555-5555-5555-555555555555';

-- 8. ORGANIZERS (Mock organizer for Sarotiya Youth Club)
-- Using a known UUID for demo organizer
INSERT INTO organizer_profiles (id, user_id, organization_name, contact_phone, contact_email, address, is_verified) VALUES
('o1111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000001', 'Sarotiya Youth Cricket Club', '+919876543210', 'sarotiya.cricket@cricketmitra.in', 'Gandhi Maidan Road, Sarotiya, Mahagama, Godda 814165', TRUE),
('o2222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000002', 'Mahagama Sports Association', '+919876543211', 'mahagama.sports@cricketmitra.in', 'Main Market, Mahagama 814154', TRUE)
ON CONFLICT DO NOTHING;

-- 9. TOURNAMENTS
INSERT INTO tournaments (
  id, name, slug, organizer_id, locality_id, venue_name,
  start_date, end_date, registration_start_date, registration_end_date,
  entry_fee, prize_first, prize_second, prize_third, prize_details,
  format, match_type, overs, ball_type, rules, team_limit, registered_teams_count,
  description, contact_number, status
) VALUES
(
  'tr111111-1111-1111-1111-111111111111',
  'Sarotiya Premier League 2026 (SPL Season 4)',
  'sarotiya-premier-league-2026',
  'o1111111-1111-1111-1111-111111111111',
  'l1111111-1111-1111-1111-111111111111',
  'Gandhi Maidan, Sarotiya',
  CURRENT_DATE - INTERVAL '3 days',
  CURRENT_DATE + INTERVAL '5 days',
  CURRENT_DATE - INTERVAL '20 days',
  CURRENT_DATE - INTERVAL '5 days',
  1500.00,
  51000.00,
  25000.00,
  10000.00,
  '{"man_of_the_series": "Hero Splendor Bike + Trophy", "best_batsman": "₹5,000 + Cricket Kit", "best_bowler": "₹5,000 + Trophy"}'::jsonb,
  'league',
  'T20',
  20,
  'green_tennis',
  '["Tennis ball 125g green heavy weight", "1 bowler can bowl maximum 4 overs", "Proper cricket jersey mandatory", "Decision of umpires will be final and binding"]'::jsonb,
  16,
  12,
  'सरोतिया का सबसे बड़ा और प्रतिष्ठित टेनिस बॉल क्रिकेट महाकुंभ! 16 शीर्ष टीमें, 51,000 रुपये प्रथम पुरस्कार। गांधी मैदान सरोतिया पर हर शाम रोमांचक मुकाबले।',
  '+919876543210',
  'ongoing'
),
(
  'tr222222-2222-2222-2222-222222222222',
  'Mahagama Champions Trophy 2026',
  'mahagama-champions-trophy-2026',
  'o2222222-2222-2222-2222-222222222222',
  'l2222222-2222-2222-2222-222222222222',
  'High School Ground, Mahagama',
  CURRENT_DATE + INTERVAL '10 days',
  CURRENT_DATE + INTERVAL '18 days',
  CURRENT_DATE - INTERVAL '5 days',
  CURRENT_DATE + INTERVAL '8 days',
  1000.00,
  31000.00,
  15000.00,
  5000.00,
  '{"man_of_the_series": "₹7,000 + Trophy", "best_batsman": "₹3,000", "best_bowler": "₹3,000"}'::jsonb,
  'knockout',
  'T10',
  10,
  'red_tennis',
  '["10 Overs per side", "Strict 45 minutes innings duration", "Red tennis ball only"]'::jsonb,
  16,
  8,
  'महागामा चैंपियंस ट्रॉफी में भाग लें। 10 ओवर का विस्फोटक मुकाबला। ऑनलाइन पंजीकरण जारी है!',
  '+919876543211',
  'registration_open'
),
(
  'tr333333-3333-3333-3333-333333333333',
  'Godda District Rural Cup 2026',
  'godda-district-rural-cup-2026',
  'o1111111-1111-1111-1111-111111111111',
  'l4444444-4444-4444-4444-444444444444',
  'Godda Town Stadium',
  CURRENT_DATE + INTERVAL '25 days',
  CURRENT_DATE + INTERVAL '35 days',
  CURRENT_DATE + INTERVAL '2 days',
  CURRENT_DATE + INTERVAL '20 days',
  2000.00,
  75000.00,
  35000.00,
  15000.00,
  '{"man_of_the_series": "₹11,000 + LED TV", "best_batsman": "₹5,000", "best_bowler": "₹5,000"}'::jsonb,
  'group_knockout',
  'T20',
  20,
  'green_tennis',
  '["Group Stage + Semi Final + Final", "All players must be from Godda, Banka or Bhagalpur"]'::jsonb,
  24,
  0,
  'गोड्डा जिला ग्रामीण क्रिकेट कप 2026 - झारखंड और बिहार की 24 बेहतरीन टीमों के बीच महामुकाबला।',
  '+919876543210',
  'published'
)
ON CONFLICT (slug) DO NOTHING;

-- 10. MATCHES (Live match and completed matches)
INSERT INTO matches (
  id, tournament_id, match_number, round_name,
  team_a_id, team_b_id, venue, match_date, overs,
  match_type, ball_type, toss_winner_team_id, toss_decision,
  status, current_innings, winner_team_id, win_margin, player_of_the_match_id
) VALUES
(
  'm1111111-1111-1111-1111-111111111111',
  'tr111111-1111-1111-1111-111111111111',
  1,
  'Group A - Match 1',
  't1111111-1111-1111-1111-111111111111', -- Sarotiya Super Kings
  't2222222-2222-2222-2222-222222222222', -- Mahagama Royals
  'Gandhi Maidan, Sarotiya',
  CURRENT_DATE - INTERVAL '2 days',
  20,
  'T20',
  'green_tennis',
  't1111111-1111-1111-1111-111111111111',
  'bat',
  'completed',
  2,
  't1111111-1111-1111-1111-111111111111',
  'Sarotiya Super Kings won by 22 runs',
  'p1111111-1111-1111-1111-111111111111'
),
(
  'm2222222-2222-2222-2222-222222222222',
  'tr111111-1111-1111-1111-111111111111',
  2,
  'Group A - Match 2',
  't3333333-3333-3333-3333-333333333333', -- Godda Warriors
  't4444444-4444-4444-4444-444444444444', -- Urjanagar Blasters
  'Gandhi Maidan, Sarotiya',
  CURRENT_DATE - INTERVAL '1 day',
  20,
  'T20',
  'green_tennis',
  't4444444-4444-4444-4444-444444444444',
  'bat',
  'completed',
  2,
  't3333333-3333-3333-3333-333333333333',
  'Godda Warriors won by 6 wickets',
  'p5555555-5555-5555-5555-555555555555'
),
(
  'm3333333-3333-3333-3333-333333333333',
  'tr111111-1111-1111-1111-111111111111',
  3,
  'Group A - Match 3 (Big Derby)',
  't1111111-1111-1111-1111-111111111111', -- Sarotiya Super Kings
  't3333333-3333-3333-3333-333333333333', -- Godda Warriors
  'Gandhi Maidan, Sarotiya',
  NOW(),
  20,
  'T20',
  'green_tennis',
  't3333333-3333-3333-3333-333333333333',
  'bat',
  'in_progress',
  2,
  NULL,
  NULL,
  NULL
)
ON CONFLICT DO NOTHING;

-- 11. MATCH SCORE SNAPSHOT (For the active LIVE match m3333333)
INSERT INTO match_score_snapshots (match_id, snapshot, updated_at) VALUES
(
  'm3333333-3333-3333-3333-333333333333',
  '{
    "match_id": "m3333333-3333-3333-3333-333333333333",
    "current_innings": 2,
    "batting_team_id": "t1111111-1111-1111-1111-111111111111",
    "batting_team_name": "Sarotiya Super Kings",
    "bowling_team_id": "t3333333-3333-3333-3333-333333333333",
    "bowling_team_name": "Godda Warriors",
    "total_runs": 118,
    "total_wickets": 3,
    "legal_balls": 74,
    "overs_formatted": "12.2",
    "max_overs": 20,
    "target_runs": 165,
    "runs_needed": 47,
    "balls_remaining": 46,
    "current_run_rate": 9.57,
    "required_run_rate": 6.13,
    "current_striker": {
      "player_id": "p1111111-1111-1111-1111-111111111111",
      "player_name": "Aman Kumar",
      "runs": 48,
      "balls": 30,
      "fours": 5,
      "sixes": 2,
      "strike_rate": 160.00
    },
    "current_non_striker": {
      "player_id": "p3333333-3333-3333-3333-333333333333",
      "player_name": "Vicky Singh",
      "runs": 32,
      "balls": 21,
      "fours": 3,
      "sixes": 1,
      "strike_rate": 152.38
    },
    "current_bowler": {
      "player_id": "p5555555-5555-5555-5555-555555555555",
      "player_name": "Deepak Murmu",
      "legal_balls": 14,
      "overs_formatted": "2.2",
      "maidens": 0,
      "runs_conceded": 22,
      "wickets": 1,
      "economy": 9.43
    },
    "partnership": {
      "runs": 58,
      "balls": 36
    },
    "recent_balls": ["1", "4", "0", "6", "1", "1", "2", "4", "0", "1", "1", "4"],
    "status": "in_progress",
    "last_updated": "2026-11-08T11:00:00Z"
  }'::jsonb,
  NOW()
)
ON CONFLICT (match_id) DO UPDATE SET snapshot = EXCLUDED.snapshot, updated_at = NOW();

-- 12. STANDINGS (Sarotiya Premier League 2026 Points Table)
INSERT INTO team_tournament_stats (
  tournament_id, team_id, played, won, lost, tied, no_result,
  points, runs_scored, overs_faced, runs_conceded, overs_bowled, net_run_rate, rank
) VALUES
('tr111111-1111-1111-1111-111111111111', 't1111111-1111-1111-1111-111111111111', 2, 2, 0, 0, 0, 4, 328, 40.0, 278, 40.0, 1.250, 1),
('tr111111-1111-1111-1111-111111111111', 't3333333-3333-3333-3333-333333333333', 2, 1, 1, 0, 0, 2, 301, 37.4, 277, 40.0, 0.450, 2),
('tr111111-1111-1111-1111-111111111111', 't2222222-2222-2222-2222-222222222222', 2, 1, 1, 0, 0, 2, 285, 40.0, 292, 40.0, -0.175, 3),
('tr111111-1111-1111-1111-111111111111', 't4444444-4444-4444-4444-444444444444', 2, 0, 2, 0, 0, 0, 252, 40.0, 319, 37.4, -1.530, 4)
ON CONFLICT (tournament_id, team_id) DO NOTHING;
