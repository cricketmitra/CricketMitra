-- ====================================================================
-- CricketMitra (क्रिकेट का अपना साथी) – 002_rls_policies.sql
-- Strict Row Level Security Policies for Data Isolation & Privacy
-- ====================================================================

-- Enable RLS across all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE verified_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE districts ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE localities ENABLE ROW LEVEL SECURITY;
ALTER TABLE venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizer_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_team_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_squads ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_innings ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_ball_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_score_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_officials ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_match_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_tournament_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizer_whatsapp_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_session_metadata ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_message_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_opt_ins ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_opt_outs ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_message_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_delivery_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE feature_flags ENABLE ROW LEVEL SECURITY;

-- --------------------------------------------------------------------
-- HELPER FUNCTIONS FOR AUTHORIZATION
-- --------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'::user_role
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_organizer_owner(t_organizer_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.organizer_profiles
    WHERE id = t_organizer_id AND user_id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_assigned_scorer(target_match_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.matches
    WHERE id = target_match_id AND scorer_id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- --------------------------------------------------------------------
-- 1. PUBLIC READ ACCESS POLICIES
-- --------------------------------------------------------------------
CREATE POLICY "Public can view active geography"
  ON districts FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Public can view active blocks"
  ON blocks FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Public can view active localities"
  ON localities FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Public can view verified venues"
  ON venues FOR SELECT
  USING (is_verified = TRUE OR public.is_admin());

CREATE POLICY "Public can view published tournaments"
  ON tournaments FOR SELECT
  USING (
    status NOT IN ('draft', 'hidden') 
    OR public.is_organizer_owner(organizer_id) 
    OR public.is_admin()
  );

CREATE POLICY "Public can view tournament rules"
  ON tournament_rules FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view teams"
  ON teams FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view players"
  ON players FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view team roster"
  ON team_players FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view tournament teams"
  ON tournament_teams FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view matches"
  ON matches FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view match squads"
  ON match_squads FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view match innings"
  ON match_innings FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view ball by ball events"
  ON match_ball_events FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view match score snapshots"
  ON match_score_snapshots FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view player statistics"
  ON player_match_stats FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view tournament standings"
  ON team_tournament_stats FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view public platform settings"
  ON platform_settings FOR SELECT
  USING (TRUE);

CREATE POLICY "Public can view feature flags"
  ON feature_flags FOR SELECT
  USING (TRUE);

-- --------------------------------------------------------------------
-- 2. PROFILES & CONTACT PRIVACY POLICIES
-- --------------------------------------------------------------------
CREATE POLICY "Users can view and edit their own profile"
  ON profiles FOR ALL
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Admins have full access to profiles"
  ON profiles FOR ALL
  USING (public.is_admin());

CREATE POLICY "Users can manage their own preferences"
  ON user_preferences FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can manage their own devices"
  ON user_devices FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- --------------------------------------------------------------------
-- 3. ORGANIZER ACCESS POLICIES
-- --------------------------------------------------------------------
CREATE POLICY "Organizers can view and edit their own organizer profile"
  ON organizer_profiles FOR ALL
  USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Organizers can create tournaments"
  ON tournaments FOR INSERT
  WITH CHECK (public.is_organizer_owner(organizer_id) OR public.is_admin());

CREATE POLICY "Organizers can update their own tournaments"
  ON tournaments FOR UPDATE
  USING (public.is_organizer_owner(organizer_id) OR public.is_admin())
  WITH CHECK (public.is_organizer_owner(organizer_id) OR public.is_admin());

CREATE POLICY "Organizers can manage registrations for their tournaments"
  ON tournament_registrations FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM tournaments t
      WHERE t.id = tournament_id AND public.is_organizer_owner(t.organizer_id)
    )
    OR registered_by_user_id = auth.uid()
    OR public.is_admin()
  );

-- --------------------------------------------------------------------
-- 4. SCORER SCORING ACCESS POLICIES
-- --------------------------------------------------------------------
CREATE POLICY "Assigned scorers can insert ball events"
  ON match_ball_events FOR INSERT
  WITH CHECK (
    public.is_assigned_scorer(match_id) 
    OR public.is_admin()
  );

CREATE POLICY "Assigned scorers can update match score snapshots"
  ON match_score_snapshots FOR ALL
  USING (
    public.is_assigned_scorer(match_id)
    OR public.is_admin()
  )
  WITH CHECK (
    public.is_assigned_scorer(match_id)
    OR public.is_admin()
  );

CREATE POLICY "Assigned scorers can update match status"
  ON matches FOR UPDATE
  USING (
    scorer_id = auth.uid() 
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM tournaments t
      WHERE t.id = tournament_id AND public.is_organizer_owner(t.organizer_id)
    )
  );

-- --------------------------------------------------------------------
-- 5. WHATSAPP EXPERIMENTAL ISOLATION POLICIES (STRICT)
-- --------------------------------------------------------------------
CREATE POLICY "Organizers manage only their own WhatsApp connection"
  ON organizer_whatsapp_connections FOR ALL
  USING (public.is_organizer_owner(organizer_id) OR public.is_admin())
  WITH CHECK (public.is_organizer_owner(organizer_id) OR public.is_admin());

CREATE POLICY "WhatsApp session metadata isolated to connection owner"
  ON whatsapp_session_metadata FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM organizer_whatsapp_connections c
      WHERE c.id = connection_id AND public.is_organizer_owner(c.organizer_id)
    )
    OR public.is_admin()
  );

CREATE POLICY "Organizers view only their own WhatsApp message logs"
  ON whatsapp_message_logs FOR SELECT
  USING (public.is_organizer_owner(organizer_id) OR public.is_admin());

-- --------------------------------------------------------------------
-- 6. NOTIFICATION DATA ACCESS POLICIES
-- --------------------------------------------------------------------
CREATE POLICY "Users can view their own notification jobs"
  ON notification_jobs FOR SELECT
  USING (recipient_user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Users can manage their notification subscriptions"
  ON notification_subscriptions FOR ALL
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_admin());

-- --------------------------------------------------------------------
-- 7. AUDIT & REPORT POLICIES
-- --------------------------------------------------------------------
CREATE POLICY "Users can submit content reports"
  ON content_reports FOR INSERT
  WITH CHECK (auth.uid() = reporter_user_id);

CREATE POLICY "Admins manage all content reports"
  ON content_reports FOR ALL
  USING (public.is_admin());

CREATE POLICY "Admins can view audit logs"
  ON audit_logs FOR SELECT
  USING (public.is_admin());
