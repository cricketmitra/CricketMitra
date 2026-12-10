import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Alert,
  TextInput,
  Image,
  NativeModules,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import appVersion from '../version.json';
import { triggerManualAppUpdateCheck } from '../components/InAppUpdaterModal';
import { navStore, ProfileAction } from '../lib/navStore';
import { authStore, MobileUserProfile, UserRole, SAMPLE_USERS } from '../lib/authStore';
import { offlineScoringDb } from '../lib/sqliteStore';
import {
  updateMobileProfileInSupabase,
  changeMobilePasswordInSupabase,
  updateMobileTeamInSupabase,
  addMobilePlayerToSupabase,
  uploadMobileMediaToDrive,
  saveMobileUserAvatar,
  loginMobileAccount,
  requestMobileEmailOtp,
  loginMobileWithEmailOtp,
  createMobileScorerAccount,
  fetchMobileRegistrations,
  updateMobileRegistrationStatus,
  fetchSupabaseTournaments,
  updateMobileTournamentInSupabase,
  deleteMobileTournamentInSupabase,
  fetchSupabasePlayers,
  updateMobilePlayerInSupabase,
  deleteMobilePlayerInSupabase,
  fetchMobileTeamPlayers,
  createMobileMatchInSupabase,
  searchGlobalPlayersInSupabase,
  fetchMobileLiveMatchesWithSnapshots,
  fetchMobileTeams,
  createMobileTeamInSupabase,
  deleteMobileTeamInSupabase,
  fetchMobileMatches,
  updateMobileMatchInSupabase,
  deleteMobileMatchInSupabase,
  fetchMobileManagedAccounts,
  createMobileManagedAccount,
  toggleMobileAccountStatus,
  updateMobileAccountRole,
  fetchMobilePlatformSettings,
  saveMobilePlatformSettings,
  deleteMobileManagedAccount,
  saveMobileLockedXI,
} from '../lib/supabaseMobile';

export default function MobileProfileScreen() {
  const [currentUser, setCurrentUser] = useState<MobileUserProfile>(
    authStore.getCurrentUser()
  );
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [showScorerModal, setShowScorerModal] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [showMatchModal, setShowMatchModal] = useState(false);

  const [matchTeamA, setMatchTeamA] = useState('');
  const [matchTeamB, setMatchTeamB] = useState('');
  const [matchVenue, setMatchVenue] = useState('');
  const [matchUmpires, setMatchUmpires] = useState('');
  const [matchTimingMode, setMatchTimingMode] = useState<'Day' | 'Day-Night' | 'Night' | 'Multi-Day Daily'>('Day');
  const [matchTimeSlot, setMatchTimeSlot] = useState('09:00 AM');
  const [matchOvers, setMatchOvers] = useState('10');
  const [creatingMatch, setCreatingMatch] = useState(false);

  const [loginMethod, setLoginMethod] = useState<'password' | 'email_otp' | 'register' | 'forgot'>('password');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotOtpSent, setForgotOtpSent] = useState(false);
  const [forgotNewPass, setForgotNewPass] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [regAccountRole, setRegAccountRole] = useState<'organizer' | 'team_manager' | 'both'>('organizer');
  const [regFullName, setRegFullName] = useState('');
  const [regClubName, setRegClubName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regLocality, setRegLocality] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regAgreed, setRegAgreed] = useState(true);
  const [regLoading, setRegLoading] = useState(false);
  const [loginId, setLoginId] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginOtp, setLoginOtp] = useState('');
  const [loginOtpSent, setLoginOtpSent] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);

  const [scorerName, setScorerName] = useState('');
  const [scorerUsername, setScorerUsername] = useState('');
  const [scorerPassword, setScorerPassword] = useState('');
  const [scorerPhone, setScorerPhone] = useState('');
  const [scorerTournament, setScorerTournament] = useState('');
  const [creatingScorer, setCreatingScorer] = useState(false);

  const [adminTab, setAdminTab] = useState<'dashboard' | 'tournaments' | 'teams' | 'players' | 'matches' | 'registrations' | 'accounts' | 'settings'>('dashboard');
  const [adminRegs, setAdminRegs] = useState<any[]>([]);
  const [adminTournaments, setAdminTournaments] = useState<any[]>([]);
  const [adminMatches, setAdminMatches] = useState<any[]>([]);
  const [adminTeams, setAdminTeams] = useState<any[]>([]);
  const [adminPlayers, setAdminPlayers] = useState<any[]>([]);
  const [adminAccounts, setAdminAccounts] = useState<any[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [tournamentFilter, setTournamentFilter] = useState<'all' | 'published' | 'draft' | 'completed'>('all');
  const [regFilter, setRegFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [matchFilter, setMatchFilter] = useState<'all' | 'in_progress' | 'upcoming' | 'completed'>('all');
  const [settingsId, setSettingsId] = useState<string | undefined>(undefined);
  const [siteNameSetting, setSiteNameSetting] = useState('CricketMitra');
  const [supportEmailSetting, setSupportEmailSetting] = useState('cricketmitraofficial@gmail.com');
  const [supportPhoneSetting, setSupportPhoneSetting] = useState('');
  const [regsOpenSetting, setRegsOpenSetting] = useState(true);
  const [maintenanceSetting, setMaintenanceSetting] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [newAccRole, setNewAccRole] = useState<'organizer' | 'scorer' | 'team_manager'>('organizer');
  const [newAccName, setNewAccName] = useState('');
  const [newAccUsername, setNewAccUsername] = useState('');
  const [newAccPassword, setNewAccPassword] = useState('');
  const [squadPlayers, setSquadPlayers] = useState<any[]>([]);
  const [squadLockedLive, setSquadLockedLive] = useState(false);
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [editPlayerName, setEditPlayerName] = useState('');
  const [editPlayerRole, setEditPlayerRole] = useState('Batsman');
  const [editPlayerBatting, setEditPlayerBatting] = useState('Right Hand');
  const [editPlayerBowling, setEditPlayerBowling] = useState('Right-arm Medium');
  const [editPlayerJersey, setEditPlayerJersey] = useState('');
  const [editPlayerPhone, setEditPlayerPhone] = useState('');
  const [savingPlayerEdit, setSavingPlayerEdit] = useState(false);
  const [selectedXIIds, setSelectedXIIds] = useState<string[]>([]);
  const [syncingXI, setSyncingXI] = useState(false);
  const [playerAvailability, setPlayerAvailability] = useState<Record<string, 'Available' | 'Injured' | 'Rested'>>({});

  const loadCaptainSquad = async () => {
    const liveList = await fetchMobileLiveMatchesWithSnapshots();
    const myTeamLower = (teamEditName || currentUser.teams[0] || '').trim().toLowerCase();
    const hasLiveMatch =
      currentUser.role === 'captain' &&
      Boolean(myTeamLower) &&
      liveList.some(
        (m) =>
          m.status === 'in_progress' &&
          (m.teamAName.toLowerCase().includes(myTeamLower) ||
            m.teamBName.toLowerCase().includes(myTeamLower))
      );
    setSquadLockedLive(hasLiveMatch);

    if (currentUser.role === 'admin') {
      const plys = await fetchSupabasePlayers();
      setSquadPlayers(Array.isArray(plys) ? plys.slice(0, 25) : []);
      return;
    }
    const plys = await fetchMobileTeamPlayers(
      teamEditName || currentUser.teams[0],
      currentUser.locality
    );
    setSquadPlayers(plys);
  };

  const loadAdminData = async () => {
    setAdminLoading(true);
    try {
      const [regs, tourns, matchesList, teamsList, plys, accs, settings] = await Promise.all([
        fetchMobileRegistrations(),
        fetchSupabaseTournaments(),
        fetchMobileMatches(),
        fetchMobileTeams(),
        fetchSupabasePlayers(),
        fetchMobileManagedAccounts(),
        fetchMobilePlatformSettings(),
      ]);
      setAdminRegs(Array.isArray(regs) ? regs : []);
      setAdminTournaments(Array.isArray(tourns) ? tourns : []);
      setAdminMatches(Array.isArray(matchesList) ? matchesList : []);
      setAdminTeams(Array.isArray(teamsList) ? teamsList : []);
      setAdminPlayers(Array.isArray(plys) ? plys : []);
      setAdminAccounts(Array.isArray(accs) ? accs : []);
      if (settings) {
        if (settings.site_name) setSiteNameSetting(settings.site_name);
        if (settings.contact_email || settings.support_email) {
          setSupportEmailSetting(settings.contact_email || settings.support_email);
        }
        if (settings.contact_phone || settings.support_phone) {
          setSupportPhoneSetting(settings.contact_phone || settings.support_phone);
        }
        if (typeof settings.registrations_open === 'boolean') setRegsOpenSetting(settings.registrations_open);
        if (typeof settings.maintenance_mode === 'boolean') setMaintenanceSetting(settings.maintenance_mode);
      }
    } catch {
      Alert.alert('Sync Error', 'Unable to load admin data from server.');
    } finally {
      setAdminLoading(false);
    }
  };
  const [editName, setEditName] = useState(currentUser.name);
  const [editPhone, setEditPhone] = useState(currentUser.phone);
  const [editLocality, setEditLocality] = useState(currentUser.locality);

  useEffect(() => {
    setEditName(currentUser.name);
    setEditPhone(currentUser.phone);
    setEditLocality(currentUser.locality);
  }, [currentUser.name, currentUser.phone, currentUser.locality]);
  const [editPhotoData, setEditPhotoData] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [teamEditName, setTeamEditName] = useState(currentUser.teams[0] || '');
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerRole, setNewPlayerRole] = useState('Batsman');
  const [playerSuggestions, setPlayerSuggestions] = useState<any[]>([]);
  const [pendingCount, setPendingCount] = useState(0);

  const handleProfileAction = (action: ProfileAction) => {
    switch (action) {
      case 'sign_in':
        setLoginMethod('password');
        setShowRoleModal(true);
        break;
      case 'register':
        setLoginMethod('register');
        setShowRoleModal(true);
        break;
      case 'edit_profile':
        setEditName(authStore.getCurrentUser().name);
        setEditPhone(authStore.getCurrentUser().phone);
        setShowAccountModal(true);
        break;
      case 'captain_dashboard':
      case 'captain_team':
        loadCaptainSquad();
        setShowTeamModal(true);
        break;
      case 'scorer_dashboard':
        navStore.navigate('/scorer');
        break;
      case 'host_dashboard':
        setAdminTab('dashboard');
        loadAdminData();
        setShowAdminModal(true);
        break;
      case 'admin_dashboard':
        navStore.navigate('cms_dashboard');
        break;
      case 'admin_settings':
        navStore.navigate('cms_settings');
        break;
      case 'host_create_scorer':
        loadAdminData();
        setShowScorerModal(true);
        break;
      case 'host_schedule_match':
        setShowMatchModal(true);
        break;
      case 'host_registrations':
        setAdminTab('registrations');
        loadAdminData();
        setShowAdminModal(true);
        break;
      case 'admin_registrations':
        navStore.navigate('cms_registrations');
        break;
      case 'admin_tournaments':
        navStore.navigate('cms_tournaments');
        break;
      case 'admin_matches':
        navStore.navigate('cms_matches');
        break;
      case 'admin_teams':
        navStore.navigate('cms_teams');
        break;
      case 'admin_players':
        navStore.navigate('cms_players');
        break;
      case 'admin_accounts':
        navStore.navigate('cms_accounts');
        break;
    }
  };

  useEffect(() => {
    const unsubscribe = authStore.subscribe((user) => {
      setCurrentUser(user);
    });
    offlineScoringDb.getAllPendingCount().then(setPendingCount);
    const pending = navStore.consumePendingAction();
    if (pending) handleProfileAction(pending);
    const unsubAction = navStore.subscribeAction(handleProfileAction);
  return () => {
      unsubscribe();
      unsubAction();
    };
  }, []);

  const handleSelectRole = (role: UserRole) => {
    authStore.setRole(role);
    setShowRoleModal(false);
    Alert.alert(
      'Role Switched',
      `You are now operating as: ${SAMPLE_USERS[role].name} (${role.toUpperCase()})`
    );
  };

  const handleClearOfflineCache = async () => {
    Alert.alert(
      'Clear Offline Storage',
      'Are you sure you want to clear local offline scoring cache?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Cache',
          style: 'destructive',
          onPress: async () => {
            await offlineScoringDb.clearAll();
            setPendingCount(0);
            Alert.alert('Cache Cleared', 'Offline storage has been reset.');
          },
        },
      ]
    );
  };

  if (showScorerModal) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <TouchableOpacity
            onPress={() => setShowScorerModal(false)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1' }}
          >
            <Ionicons name="arrow-back" size={16} color="#102D24" />
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#102D24' }}>Back</Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 16, fontWeight: '900', color: '#102D24' }}>Create Scorer Account</Text>
          <View style={{ width: 60 }} />
        </View>
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' }}>
          <Text style={styles.toolSub}>Scorer Full Name *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter scorer full name"
            value={scorerName}
            onChangeText={setScorerName}
          />
          <Text style={styles.toolSub}>Scorer Email ID *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter scorer email address"
            value={scorerUsername}
            onChangeText={setScorerUsername}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <Text style={styles.toolSub}>Password *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Min 6 characters"
            value={scorerPassword}
            onChangeText={setScorerPassword}
            secureTextEntry
          />
          <Text style={styles.toolSub}>WhatsApp / Mobile</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter 10-digit mobile number"
            value={scorerPhone}
            onChangeText={setScorerPhone}
            keyboardType="phone-pad"
          />
          <Text style={styles.toolSub}>Assign Tournament *</Text>
          {adminTournaments.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {adminTournaments.slice(0, 12).map((t) => {
                  const active = scorerTournament === t.name;
                  return (
                    <TouchableOpacity
                      key={t.id}
                      onPress={() => setScorerTournament(t.name)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: active ? '#102D24' : '#CBD5E1',
                        backgroundColor: active ? '#102D24' : '#F8FAFC',
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: active ? '#FFFFFF' : '#334155' }}>
                        {t.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          )}
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 12, color: '#0F172A' }}
            placeholder="Select above or enter tournament name"
            value={scorerTournament}
            onChangeText={setScorerTournament}
          />
          <TouchableOpacity
            style={[styles.switchRoleBtn, { justifyContent: 'center', backgroundColor: '#16A36A' }]}
            disabled={creatingScorer}
            onPress={async () => {
              if (!scorerName.trim() || !scorerUsername.trim() || scorerPassword.trim().length < 6) {
                Alert.alert('Invalid Input', 'Enter scorer name, email ID, and min 6-char password.');
                return;
              }
              setCreatingScorer(true);
              const res = await createMobileScorerAccount({
                name: scorerName,
                username: scorerUsername,
                password: scorerPassword,
                phone: scorerPhone,
                tournamentName: scorerTournament,
              });
              setCreatingScorer(false);
              if (res.success) {
                Alert.alert('Scorer Created', `Login ID "${scorerUsername.trim().toLowerCase()}" created successfully!`);
                setScorerName('');
                setScorerUsername('');
                setScorerPassword('');
                setScorerPhone('');
                setShowScorerModal(false);
              } else {
                Alert.alert('Failed', res.error || 'Could not create scorer account.');
              }
            }}
          >
            <Text style={[styles.switchRoleBtnText, { flex: 0, color: '#FFFFFF' }]}>
              {creatingScorer ? 'Creating...' : 'Create Scorer Account'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  if (showMatchModal) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <TouchableOpacity
            onPress={() => setShowMatchModal(false)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1' }}
          >
            <Ionicons name="arrow-back" size={16} color="#102D24" />
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#102D24' }}>Back</Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 16, fontWeight: '900', color: '#102D24' }}>Schedule New Match</Text>
          <View style={{ width: 60 }} />
        </View>
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' }}>
          {adminRegs.filter((r) => r.status === 'approved').length > 0 && (
            <View style={{ marginBottom: 10 }}>
              <Text style={styles.toolSub}>Tap Approved Teams (Quick Select)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 4 }}>
                {adminRegs
                  .filter((r) => r.status === 'approved')
                  .map((r) => (
                    <TouchableOpacity
                      key={r.id}
                      onPress={() => {
                        if (!matchTeamA) setMatchTeamA(r.team_name);
                        else if (!matchTeamB && r.team_name !== matchTeamA) setMatchTeamB(r.team_name);
                        else setMatchTeamA(r.team_name);
                      }}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 8,
                        backgroundColor:
                          matchTeamA === r.team_name || matchTeamB === r.team_name ? '#16A36A' : '#ECFDF5',
                        borderWidth: 1,
                        borderColor: '#16A36A',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '800',
                          color: matchTeamA === r.team_name || matchTeamB === r.team_name ? '#FFFFFF' : '#102D24',
                        }}
                      >
                        {r.team_name}
                      </Text>
                    </TouchableOpacity>
                  ))}
              </ScrollView>
            </View>
          )}
          <Text style={styles.toolSub}>Team A Name *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter Team A name"
            value={matchTeamA}
            onChangeText={setMatchTeamA}
          />
          <Text style={styles.toolSub}>Team B Name *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter Team B name"
            value={matchTeamB}
            onChangeText={setMatchTeamB}
          />
          <Text style={styles.toolSub}>Ground / Venue</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter ground / venue"
            value={matchVenue}
            onChangeText={setMatchVenue}
          />
          <Text style={styles.toolSub}>Field Umpire(s) Name (Optional — No ID Needed)</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter umpire names"
            value={matchUmpires}
            onChangeText={setMatchUmpires}
          />
          <Text style={styles.toolSub}>Match Timing &amp; Lighting Mode</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {(['Day', 'Day-Night', 'Night', 'Multi-Day Daily'] as const).map((mode) => (
              <TouchableOpacity
                key={mode}
                onPress={() => setMatchTimingMode(mode)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 8,
                  backgroundColor: matchTimingMode === mode ? '#102D24' : '#E2E8F0',
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: matchTimingMode === mode ? '#FFFFFF' : '#334155' }}>
                  {mode}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.toolSub}>Match Time Slot</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {(['09:00 AM', '01:30 PM', '04:00 PM', '07:30 PM'] as const).map((slot) => (
              <TouchableOpacity
                key={slot}
                onPress={() => setMatchTimeSlot(slot)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 8,
                  backgroundColor: matchTimeSlot === slot ? '#16A36A' : '#E2E8F0',
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: matchTimeSlot === slot ? '#FFFFFF' : '#334155' }}>
                  {slot}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.toolSub}>Overs</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 12, color: '#0F172A' }}
            value={matchOvers}
            onChangeText={setMatchOvers}
            keyboardType="number-pad"
          />
          <TouchableOpacity
            style={[styles.switchRoleBtn, { justifyContent: 'center', backgroundColor: '#16A36A' }]}
            disabled={creatingMatch}
            onPress={async () => {
              if (!matchTeamA.trim() || !matchTeamB.trim()) {
                Alert.alert('Missing Teams', 'Please enter both Team A and Team B names.');
                return;
              }
              setCreatingMatch(true);
              const ok = await createMobileMatchInSupabase({
                teamA: matchTeamA,
                teamB: matchTeamB,
                venue: matchVenue,
                overs: parseInt(matchOvers, 10) || 10,
                umpires: matchUmpires,
                scheduleMode: `${matchTimingMode} • ${matchTimeSlot}`,
              });
              setCreatingMatch(false);
              if (ok) {
                Alert.alert('Match Scheduled', `${matchTeamA.trim()} vs ${matchTeamB.trim()} added!`);
                setMatchTeamA('');
                setMatchTeamB('');
                setMatchUmpires('');
                setShowMatchModal(false);
              } else {
                Alert.alert('Failed', 'Could not schedule match. Please try again.');
              }
            }}
          >
            <Text style={[styles.switchRoleBtnText, { flex: 0, color: '#FFFFFF' }]}>
              {creatingMatch ? 'Scheduling...' : 'Create Match Fixture'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Digital CricketMitra ID Pass */}
      <View style={styles.digitalCard}>
        <View style={styles.cardHeader}>
          <View style={styles.cardBrand}>
            <Ionicons name="shield" size={16} color="#F4B942" />
            <Text style={styles.brandTitle}>CricketMitra Pass</Text>
          </View>
          <View style={styles.verifiedTag}>
            <Ionicons name="checkmark-circle" size={12} color="#166534" />
            <Text style={styles.verifiedTagText}>VERIFIED</Text>
          </View>
        </View>

        <View style={styles.cardBody}>
          <View style={[styles.avatarCircle, { overflow: 'hidden' }]}>
            {currentUser.avatarUrl ? (
              <Image
                source={{ uri: currentUser.avatarUrl }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="cover"
              />
            ) : (
              <Text style={styles.avatarLetters}>
                {currentUser.name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </Text>
            )}
          </View>

          <View style={styles.userInfo}>
            <Text style={styles.userName}>{currentUser.name}</Text>
            <Text style={styles.userRoleBadge}>{currentUser.role.toUpperCase()}</Text>
            <Text style={styles.userIdText}>ID: {currentUser.digitalId}</Text>
            <Text style={styles.userPhoneText}>📱 {currentUser.phone}</Text>
            <Text style={styles.userLocText}>📍 {currentUser.locality}</Text>
          </View>
        </View>

        {/* QR Code Graphic Representation */}
        <View style={styles.qrRow}>
          <View style={styles.qrBox}>
            <Ionicons name="qr-code-outline" size={32} color="#102D24" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.qrTitle}>Digital Player Identity</Text>
            <Text style={styles.qrSub}>
              Ground official scans this QR to record matches & prevent duplicate profiles.
            </Text>
          </View>
        </View>
      </View>

      {/* Inaam Tokens Balance Card (for Captain / Scorer) */}
      {(currentUser.role === 'captain' || currentUser.role === 'scorer' || currentUser.inaamTokens > 0) && (
        <View style={styles.inaamCard}>
          <View style={styles.inaamLeft}>
            <Text style={styles.inaamLabel}>Inaam Token Balance</Text>
            <Text style={styles.inaamAmount}>{currentUser.inaamTokens} Tokens</Text>
            <Text style={styles.inaamSub}>Earned from verified grassroots matches</Text>
          </View>
          <Ionicons name="ribbon" size={36} color="#F4B942" />
        </View>
      )}

      {/* Clean Account Actions */}
      <View style={styles.sectionCard}>
        {currentUser.role === 'spectator' ? (
          <TouchableOpacity
            style={styles.switchRoleBtn}
            onPress={() => setShowRoleModal(true)}
          >
            <Ionicons name="log-in-outline" size={18} color="#102D24" />
            <Text style={styles.switchRoleBtnText}>Sign In / Register (Organizer / Captain / Scorer / Admin)</Text>
            <Ionicons name="chevron-forward" size={18} color="#64748B" />
          </TouchableOpacity>
        ) : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity
              style={[styles.switchRoleBtn, { flex: 1, backgroundColor: '#EDE9FE', borderColor: '#C4B5FD' }]}
              onPress={() => navStore.navigate('edit_profile')}
            >
              <Ionicons name="create-outline" size={16} color="#6D28D9" />
              <Text style={[styles.switchRoleBtnText, { color: '#6D28D9', fontSize: 12 }]}>Edit Profile</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.switchRoleBtn, { flex: 1, backgroundColor: '#FEE2E2', borderColor: '#FECACA' }]}
              onPress={() => {
                authStore.logout();
                Alert.alert('Logged Out', 'You have been signed out.');
              }}
            >
              <Ionicons name="log-out-outline" size={16} color="#DC2626" />
              <Text style={[styles.switchRoleBtnText, { color: '#DC2626', fontSize: 12 }]}>Logout</Text>
            </TouchableOpacity>
          </View>
        )}
        {currentUser.hasDualRole && (currentUser.role === 'host' || currentUser.role === 'captain') && (
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            <TouchableOpacity
              style={[styles.switchRoleBtn, { flex: 1, backgroundColor: '#ECFDF5', borderColor: '#16A36A', justifyContent: 'center' }]}
              onPress={() => {
                const nextRole = currentUser.role === 'host' ? 'captain' : 'host';
                authStore.setUserProfile({ ...currentUser, role: nextRole, hasDualRole: true });
                Alert.alert(
                  'Role Switched',
                  `Switched to ${nextRole === 'host' ? 'Tournament Organizer' : 'Team Captain'} mode.`
                );
              }}
            >
              <Ionicons name="swap-horizontal" size={16} color="#102D24" />
              <Text style={[styles.switchRoleBtnText, { color: '#102D24', fontSize: 12 }]}>
                {currentUser.role === 'host' ? 'Switch to Team Captain' : 'Switch to Organizer'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Role-Relevant Workspace & Settings Options (Matching Web) */}
      {currentUser.role !== 'spectator' && (
        <View style={styles.sectionCard}>
          <Text style={{ fontSize: 13, fontWeight: '900', color: '#102D24', marginBottom: 8 }}>
            {currentUser.role === 'admin'
              ? 'Admin Controls'
              : currentUser.role === 'host'
              ? 'Organizer Workspace'
              : currentUser.role === 'scorer'
              ? 'Scorer Workspace'
              : currentUser.role === 'captain'
              ? 'Captain Workspace'
              : 'Player Tools'}
          </Text>
          <View style={{ gap: 8 }}>
            {currentUser.role === 'admin' && (
              <>
                <TouchableOpacity style={styles.switchRoleBtn} onPress={() => navStore.navigate('cms_tournaments')}>
                  <Ionicons name="trophy-outline" size={18} color="#102D24" />
                  <Text style={styles.switchRoleBtnText}>Tournament Approvals &amp; Edit</Text>
                  <Ionicons name="chevron-forward" size={18} color="#64748B" />
                </TouchableOpacity>
                <TouchableOpacity style={styles.switchRoleBtn} onPress={() => navStore.navigate('cms_settings')}>
                  <Ionicons name="settings-outline" size={18} color="#102D24" />
                  <Text style={styles.switchRoleBtnText}>Platform Settings &amp; Branding</Text>
                  <Ionicons name="chevron-forward" size={18} color="#64748B" />
                </TouchableOpacity>
              </>
            )}
            {currentUser.role === 'host' && (
              <>
                <TouchableOpacity style={styles.switchRoleBtn} onPress={() => navStore.navigate('cms_tournaments')}>
                  <Ionicons name="trophy-outline" size={18} color="#102D24" />
                  <Text style={styles.switchRoleBtnText}>My Tournaments (Host &amp; Edit)</Text>
                  <Ionicons name="chevron-forward" size={18} color="#64748B" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.switchRoleBtn}
                  onPress={() => {
                    loadAdminData();
                    setShowScorerModal(true);
                  }}
                >
                  <Ionicons name="person-add-outline" size={18} color="#102D24" />
                  <Text style={styles.switchRoleBtnText}>Assign Ground Scorers</Text>
                  <Ionicons name="chevron-forward" size={18} color="#64748B" />
                </TouchableOpacity>
                <TouchableOpacity style={styles.switchRoleBtn} onPress={() => navStore.navigate('cms_rules')}>
                  <Ionicons name="options-outline" size={18} color="#102D24" />
                  <Text style={styles.switchRoleBtnText}>Tournament Rules</Text>
                  <Ionicons name="chevron-forward" size={18} color="#64748B" />
                </TouchableOpacity>
                <TouchableOpacity style={styles.switchRoleBtn} onPress={() => navStore.navigate('cms_ledger')}>
                  <Ionicons name="wallet-outline" size={18} color="#16A36A" />
                  <Text style={styles.switchRoleBtnText}>Fees &amp; Ledger</Text>
                  <Ionicons name="chevron-forward" size={18} color="#64748B" />
                </TouchableOpacity>
              </>
            )}
            {currentUser.role === 'scorer' && (
              <TouchableOpacity style={styles.switchRoleBtn} onPress={() => navStore.navigate('scorer')}>
                <Ionicons name="create-outline" size={18} color="#16A36A" />
                <Text style={styles.switchRoleBtnText}>Open Ground Scorer Console</Text>
                <Ionicons name="chevron-forward" size={18} color="#64748B" />
              </TouchableOpacity>
            )}
            {currentUser.role === 'captain' && (
              <TouchableOpacity style={styles.switchRoleBtn} onPress={() => navStore.navigate('tournaments')}>
                <Ionicons name="trophy-outline" size={18} color="#16A36A" />
                <Text style={styles.switchRoleBtnText}>Browse &amp; Register in Tournaments</Text>
                <Ionicons name="chevron-forward" size={18} color="#64748B" />
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* App Info Footer */}
      <View style={[styles.sectionCard, { alignItems: 'center' }]}>
        <Text style={styles.appInfoTitle}>CricketMitra Mobile (Android)</Text>
        <Text style={styles.appInfoSub}>
          Version {appVersion.versionName} (Build {appVersion.versionCode}) • Package: in.cricketmitra.app
        </Text>
        <Text style={[styles.appInfoSub, { color: '#102D24', fontWeight: '800', marginTop: 4 }]}>
          Developed &amp; Designed by Muzaffar Iqbal Ishaati
        </Text>
        <TouchableOpacity
          onPress={triggerManualAppUpdateCheck}
          style={{
            marginTop: 12,
            backgroundColor: '#102D24',
            paddingHorizontal: 16,
            paddingVertical: 10,
            borderRadius: 10,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Ionicons name="cloud-download-outline" size={16} color="#F4B942" />
          <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>
            Check for App Updates
          </Text>
        </TouchableOpacity>
      </View>

      <View style={{ height: 30 }} />

      {/* Edit Profile & Password Modal */}
      <Modal
        visible={showAccountModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowAccountModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Profile &amp; Password</Text>
              <TouchableOpacity onPress={() => setShowAccountModal(false)}>
                <Ionicons name="close" size={24} color="#1E293B" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalScroll}>
              <Text style={styles.toolSub}>Full Name</Text>
              <TextInput
                style={{
                  backgroundColor: '#F8FAFC',
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  borderRadius: 10,
                  padding: 10,
                  marginBottom: 10,
                  color: '#0F172A',
                }}
                value={editName}
                onChangeText={setEditName}
              />
              <Text style={styles.toolSub}>Phone / WhatsApp</Text>
              <TextInput
                style={{
                  backgroundColor: '#F8FAFC',
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  borderRadius: 10,
                  padding: 10,
                  marginBottom: 12,
                  color: '#0F172A',
                }}
                value={editPhone}
                onChangeText={setEditPhone}
                keyboardType="phone-pad"
              />
              <Text style={styles.toolSub}>City / Locality</Text>
              <TextInput
                style={{
                  backgroundColor: '#F8FAFC',
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  borderRadius: 10,
                  padding: 10,
                  marginBottom: 12,
                  color: '#0F172A',
                }}
                value={editLocality}
                onChangeText={setEditLocality}
                placeholder="Enter city or locality"
              />
              <TouchableOpacity
                style={[styles.switchRoleBtn, { justifyContent: 'center', marginBottom: 16 }]}
                onPress={async () => {
                  const trimmedName = editName.trim();
                  const trimmedPhone = editPhone.trim();
                  if (!trimmedName) {
                    Alert.alert('Name Required', 'Please enter your display name.');
                    return;
                  }
                  const accountUsername =
                    currentUser.username ||
                    (currentUser.digitalId ? currentUser.digitalId.toLowerCase() : '') ||
                    currentUser.role;
                  const savedRemote = await updateMobileProfileInSupabase({
                    username: accountUsername,
                    name: trimmedName,
                    phone: trimmedPhone,
                    role: currentUser.role,
                  });
                  if (!savedRemote.ok) {
                    Alert.alert(
                      'Database Error',
                      savedRemote.error || 'Could not save profile to live database.'
                    );
                    return;
                  }
                  authStore.setUserProfile({
                    ...currentUser,
                    username: accountUsername,
                    name: trimmedName,
                    phone: trimmedPhone,
                    locality: editLocality.trim() || currentUser.locality,
                  });
                  Alert.alert(
                    'Profile Updated',
                    'Your name and profile were saved to the live database!'
                  );
                  setShowAccountModal(false);
                }}
              >
                <Text style={[styles.switchRoleBtnText, { flex: 0 }]}>Save Profile</Text>
              </TouchableOpacity>

              <Text style={styles.toolSub}>Profile Photo</Text>
              <TouchableOpacity
                style={[styles.switchRoleBtn, { justifyContent: 'center', marginBottom: 16, backgroundColor: '#16A36A' }]}
                disabled={uploadingPhoto}
                onPress={async () => {
                  if (Platform.OS !== 'android' || !NativeModules.AppUpdater?.pickImageBase64) {
                    Alert.alert('Unavailable', 'Gallery photo picker is only available in the Android app.');
                    return;
                  }
                  try {
                    const picked = await NativeModules.AppUpdater.pickImageBase64();
                    if (!picked || !picked.base64) return;
                    setUploadingPhoto(true);
                    const res = await uploadMobileMediaToDrive({
                      fileName: picked.fileName || `profile-${currentUser.role}-${Date.now()}.jpg`,
                      mimeType: picked.mimeType || 'image/jpeg',
                      folder: 'profiles',
                      base64Data: `data:${picked.mimeType || 'image/jpeg'};base64,${picked.base64}`,
                      previousUrl: currentUser.avatarUrl,
                    });
                    setUploadingPhoto(false);
                    if (res.success && res.url) {
                      authStore.setUserProfile({ ...currentUser, avatarUrl: res.url });
                      const avatarKey =
                        currentUser.username ||
                        (currentUser.digitalId ? currentUser.digitalId.toLowerCase() : '') ||
                        currentUser.id;
                      if (avatarKey) {
                        void saveMobileUserAvatar(avatarKey, res.url);
                      }
                      Alert.alert('Photo Uploaded', 'Your profile photo was uploaded successfully!');
                    } else {
                      Alert.alert('Upload Failed', res.error || 'Could not upload photo.');
                    }
                  } catch (err: any) {
                    setUploadingPhoto(false);
                    Alert.alert('Photo Error', err?.message || 'Could not pick or upload image.');
                  }
                }}
              >
                <Ionicons name="image-outline" size={18} color="#FFFFFF" />
                <Text style={[styles.switchRoleBtnText, { flex: 0, color: '#FFFFFF' }]}>
                  {uploadingPhoto ? 'Uploading Photo...' : 'Choose Photo from Gallery & Upload'}
                </Text>
              </TouchableOpacity>

              <Text style={styles.toolSub}>Current Password</Text>
              <TextInput
                style={{
                  backgroundColor: '#F8FAFC',
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  borderRadius: 10,
                  padding: 10,
                  marginBottom: 10,
                  color: '#0F172A',
                }}
                secureTextEntry
                placeholder="Enter current password"
                value={currentPasswordInput}
                onChangeText={setCurrentPasswordInput}
              />
              <Text style={styles.toolSub}>New Password (min 6 chars)</Text>
              <TextInput
                style={{
                  backgroundColor: '#F8FAFC',
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  borderRadius: 10,
                  padding: 10,
                  marginBottom: 10,
                  color: '#0F172A',
                }}
                secureTextEntry
                placeholder="Enter new password"
                value={newPassword}
                onChangeText={setNewPassword}
              />
              <Text style={styles.toolSub}>Confirm New Password</Text>
              <TextInput
                style={{
                  backgroundColor: '#F8FAFC',
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  borderRadius: 10,
                  padding: 10,
                  marginBottom: 12,
                  color: '#0F172A',
                }}
                secureTextEntry
                placeholder="Re-enter new password"
                value={confirmPasswordInput}
                onChangeText={setConfirmPasswordInput}
              />
              <TouchableOpacity
                style={[
                  styles.switchRoleBtn,
                  { justifyContent: 'center', backgroundColor: '#102D24' },
                ]}
                onPress={async () => {
                  if (newPassword.trim().length < 6) {
                    Alert.alert('Error', 'Password must be at least 6 characters.');
                    return;
                  }
                  if (newPassword !== confirmPasswordInput) {
                    Alert.alert('Error', 'New password and confirm password do not match.');
                    return;
                  }
                  const accountUsername =
                    currentUser.username ||
                    (currentUser.digitalId ? currentUser.digitalId.toLowerCase() : '') ||
                    currentUser.role;
                  const res = await changeMobilePasswordInSupabase({
                    username: accountUsername,
                    currentPassword: currentPasswordInput,
                    newPassword,
                  });
                  if (res.ok) {
                    setCurrentPasswordInput('');
                    setNewPassword('');
                    setConfirmPasswordInput('');
                    Alert.alert('Success', 'Password updated successfully!');
                    setShowAccountModal(false);
                  } else {
                    Alert.alert('Update Failed', res.error || 'Could not update password.');
                  }
                }}
              >
                <Text style={[styles.switchRoleBtnText, { flex: 0, color: '#F4B942' }]}>
                  Update Password
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Captain Team Edit & Add Player Modal */}
      <Modal
        visible={showTeamModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowTeamModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Captain: Team &amp; Squad</Text>
              <TouchableOpacity onPress={() => setShowTeamModal(false)}>
                <Ionicons name="close" size={24} color="#1E293B" />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalScroll}>
              <Text style={styles.toolSub}>Team Name</Text>
              <TextInput
                style={{
                  backgroundColor: '#F8FAFC',
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  borderRadius: 10,
                  padding: 10,
                  marginBottom: 10,
                  color: '#0F172A',
                }}
                value={teamEditName}
                onChangeText={setTeamEditName}
              />
              <TouchableOpacity
                style={[styles.switchRoleBtn, { justifyContent: 'center', marginBottom: 16 }]}
                onPress={async () => {
                  const originalTeamName = currentUser.teams?.[0] || teamEditName;
                  const ok = await updateMobileTeamInSupabase(originalTeamName, {
                    name: teamEditName.trim(),
                    contact_phone: currentUser.phone,
                    city: currentUser.locality,
                  });
                  Alert.alert(
                    ok ? 'Updated' : 'Update Failed',
                    ok ? 'Team profile updated!' : 'Could not update team profile. Please try again.'
                  );
                }}
              >
                <Text style={[styles.switchRoleBtnText, { flex: 0 }]}>Save Team Profile</Text>
              </TouchableOpacity>

              <Text style={styles.toolSub}>Add Squad Player (Auto-Checks Global Player Registry)</Text>
              {squadLockedLive && (
                <View style={{ backgroundColor: '#FEE2E2', borderWidth: 1, borderColor: '#DC2626', borderRadius: 10, padding: 10, marginBottom: 10 }}>
                  <Text style={{ fontSize: 11, fontWeight: '900', color: '#DC2626' }}>
                    Squad Locked During Live Match (Fair Play Rule)
                  </Text>
                  <Text style={{ fontSize: 10, color: '#7F1D1D', marginTop: 2 }}>
                    You cannot add or remove squad players while your team has a live match in progress.
                  </Text>
                </View>
              )}
              <TextInput
                style={{
                  backgroundColor: '#F8FAFC',
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  borderRadius: 10,
                  padding: 10,
                  marginBottom: 8,
                  color: '#0F172A',
                }}
                placeholder="Search by player name, phone, or city"
                value={newPlayerName}
                onChangeText={async (txt) => {
                  setNewPlayerName(txt);
                  if (txt.trim().length >= 2) {
                    const matches = await searchGlobalPlayersInSupabase(txt);
                    setPlayerSuggestions(Array.isArray(matches) ? matches : []);
                  } else {
                    setPlayerSuggestions([]);
                  }
                }}
              />
              {playerSuggestions.length > 0 && (
                <View style={{ backgroundColor: '#ECFDF5', borderRadius: 10, borderWidth: 1, borderColor: '#16A36A', padding: 8, marginBottom: 10 }}>
                  <Text style={{ fontSize: 10, fontWeight: '900', color: '#065F46', marginBottom: 4 }}>
                    EXISTING PLATFORM PLAYERS FOUND (TAP TO SELECT &amp; KEEP HISTORY):
                  </Text>
                  {playerSuggestions.map((sp) => (
                    <TouchableOpacity
                      key={sp.id}
                      onPress={() => {
                        setNewPlayerName(sp.full_name || '');
                        setNewPlayerRole(sp.playing_role || 'Batsman');
                        setPlayerSuggestions([]);
                        Alert.alert(
                          'Permanent Player Selected',
                          `Linked "${sp.full_name}" (${sp.city || 'Godda'}) — ${sp.matches || 0} Matches, ${sp.runs || 0} Runs, ${sp.wickets || 0} Wickets preserved!`
                        );
                      }}
                      style={{ paddingVertical: 6, borderTopWidth: 1, borderTopColor: '#A7F3D0' }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#102D24' }}>
                        {sp.full_name} ({sp.playing_role || 'Player'})
                      </Text>
                      <Text style={{ fontSize: 10, color: '#065F46' }}>
                        📍 {sp.city || 'Godda'} • {sp.matches || 0}M • {sp.runs || 0}R • {sp.wickets || 0}W
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              <TextInput
                style={{
                  backgroundColor: '#F8FAFC',
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  borderRadius: 10,
                  padding: 10,
                  marginBottom: 12,
                  color: '#0F172A',
                }}
                placeholder="Role (Batsman / Bowler / All-rounder)"
                value={newPlayerRole}
                onChangeText={setNewPlayerRole}
              />
              <TouchableOpacity
                style={[
                  styles.switchRoleBtn,
                  { justifyContent: 'center', backgroundColor: '#16A36A' },
                ]}
                onPress={async () => {
                  const names = newPlayerName
                    .split(/[,\n]+/)
                    .map((n) => n.trim())
                    .filter(Boolean);
                  if (names.length === 0) {
                    Alert.alert('Error', 'Please enter player name(s). You can separate multiple names with commas.');
                    return;
                  }
                  let addedCount = 0;
                  for (const name of names) {
                    const ok = await addMobilePlayerToSupabase({
                      full_name: name,
                      city: currentUser.locality,
                      playing_role: newPlayerRole.trim() || 'Batsman',
                    });
                    if (ok) addedCount += 1;
                  }
                  if (addedCount > 0) {
                    setNewPlayerName('');
                    loadCaptainSquad();
                    Alert.alert(
                      'Added',
                      `${addedCount} player${addedCount > 1 ? 's' : ''} added to squad!`
                    );
                  } else {
                    Alert.alert('Error', 'Could not add player(s). Please try again.');
                  }
                }}
              >
                <Text style={[styles.switchRoleBtnText, { flex: 0, color: '#FFFFFF' }]}>
                  Add Player to Squad
                </Text>
              </TouchableOpacity>

              <Text style={[styles.toolSub, { marginTop: 16, marginBottom: 8 }]}>
                Manage Squad &amp; Complete Player Profiles (Playing XI: {selectedXIIds.length}/11)
              </Text>
              <TouchableOpacity
                disabled={syncingXI || squadLockedLive}
                style={[
                  styles.switchRoleBtn,
                  {
                    justifyContent: 'center',
                    backgroundColor: squadLockedLive ? '#94A3B8' : '#102D24',
                    marginBottom: 10,
                  },
                ]}
                onPress={async () => {
                  const chosen = squadPlayers
                    .filter((p) => selectedXIIds.includes(p.id))
                    .map((p) => p.full_name || p.name)
                    .filter(Boolean);
                  if (chosen.length === 0) {
                    Alert.alert('Select Playing XI', 'Tap "+ Add to XI" on players before syncing.');
                    return;
                  }
                  setSyncingXI(true);
                  const ok = await saveMobileLockedXI({
                    teamName: teamEditName || currentUser.teams[0] || 'My Team',
                    players: chosen,
                  });
                  setSyncingXI(false);
                  if (ok) {
                    Alert.alert('Playing XI Synced', `${chosen.length} players synced to Ground Scorer Console!`);
                  } else {
                    Alert.alert('Sync Failed', 'Could not save Playing XI. Please try again.');
                  }
                }}
              >
                <Text style={[styles.switchRoleBtnText, { flex: 0, color: '#FFFFFF' }]}>
                  {syncingXI ? 'Syncing XI...' : `Save & Sync Playing XI (${selectedXIIds.length}/11) to Scorer`}
                </Text>
              </TouchableOpacity>
              {squadPlayers.map((p) => {
                const rolesList = ['Batsman', 'Bowler', 'All-Rounder', 'Wicket-Keeper'];
                const currentRole = p.playing_role || p.role || 'Batsman';
                const isEditingThis = editingPlayerId === p.id;
                const isInXI = selectedXIIds.includes(p.id);
                const avail = playerAvailability[p.id] || 'Available';
                if (showScorerModal) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <TouchableOpacity
            onPress={() => setShowScorerModal(false)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1' }}
          >
            <Ionicons name="arrow-back" size={16} color="#102D24" />
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#102D24' }}>Back</Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 16, fontWeight: '900', color: '#102D24' }}>Create Scorer Account</Text>
          <View style={{ width: 60 }} />
        </View>
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' }}>
          <Text style={styles.toolSub}>Scorer Full Name *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter scorer full name"
            value={scorerName}
            onChangeText={setScorerName}
          />
          <Text style={styles.toolSub}>Scorer Email ID *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter scorer email address"
            value={scorerUsername}
            onChangeText={setScorerUsername}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <Text style={styles.toolSub}>Password *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Min 6 characters"
            value={scorerPassword}
            onChangeText={setScorerPassword}
            secureTextEntry
          />
          <Text style={styles.toolSub}>WhatsApp / Mobile</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter 10-digit mobile number"
            value={scorerPhone}
            onChangeText={setScorerPhone}
            keyboardType="phone-pad"
          />
          <Text style={styles.toolSub}>Assign Tournament *</Text>
          {adminTournaments.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {adminTournaments.slice(0, 12).map((t) => {
                  const active = scorerTournament === t.name;
                  return (
                    <TouchableOpacity
                      key={t.id}
                      onPress={() => setScorerTournament(t.name)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: active ? '#102D24' : '#CBD5E1',
                        backgroundColor: active ? '#102D24' : '#F8FAFC',
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: active ? '#FFFFFF' : '#334155' }}>
                        {t.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          )}
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 12, color: '#0F172A' }}
            placeholder="Select above or enter tournament name"
            value={scorerTournament}
            onChangeText={setScorerTournament}
          />
          <TouchableOpacity
            style={[styles.switchRoleBtn, { justifyContent: 'center', backgroundColor: '#16A36A' }]}
            disabled={creatingScorer}
            onPress={async () => {
              if (!scorerName.trim() || !scorerUsername.trim() || scorerPassword.trim().length < 6) {
                Alert.alert('Invalid Input', 'Enter scorer name, email ID, and min 6-char password.');
                return;
              }
              setCreatingScorer(true);
              const res = await createMobileScorerAccount({
                name: scorerName,
                username: scorerUsername,
                password: scorerPassword,
                phone: scorerPhone,
                tournamentName: scorerTournament,
              });
              setCreatingScorer(false);
              if (res.success) {
                Alert.alert('Scorer Created', `Login ID "${scorerUsername.trim().toLowerCase()}" created successfully!`);
                setScorerName('');
                setScorerUsername('');
                setScorerPassword('');
                setScorerPhone('');
                setShowScorerModal(false);
              } else {
                Alert.alert('Failed', res.error || 'Could not create scorer account.');
              }
            }}
          >
            <Text style={[styles.switchRoleBtnText, { flex: 0, color: '#FFFFFF' }]}>
              {creatingScorer ? 'Creating...' : 'Create Scorer Account'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  if (showMatchModal) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <TouchableOpacity
            onPress={() => setShowMatchModal(false)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1' }}
          >
            <Ionicons name="arrow-back" size={16} color="#102D24" />
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#102D24' }}>Back</Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 16, fontWeight: '900', color: '#102D24' }}>Schedule New Match</Text>
          <View style={{ width: 60 }} />
        </View>
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' }}>
          {adminRegs.filter((r) => r.status === 'approved').length > 0 && (
            <View style={{ marginBottom: 10 }}>
              <Text style={styles.toolSub}>Tap Approved Teams (Quick Select)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 4 }}>
                {adminRegs
                  .filter((r) => r.status === 'approved')
                  .map((r) => (
                    <TouchableOpacity
                      key={r.id}
                      onPress={() => {
                        if (!matchTeamA) setMatchTeamA(r.team_name);
                        else if (!matchTeamB && r.team_name !== matchTeamA) setMatchTeamB(r.team_name);
                        else setMatchTeamA(r.team_name);
                      }}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 8,
                        backgroundColor:
                          matchTeamA === r.team_name || matchTeamB === r.team_name ? '#16A36A' : '#ECFDF5',
                        borderWidth: 1,
                        borderColor: '#16A36A',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '800',
                          color: matchTeamA === r.team_name || matchTeamB === r.team_name ? '#FFFFFF' : '#102D24',
                        }}
                      >
                        {r.team_name}
                      </Text>
                    </TouchableOpacity>
                  ))}
              </ScrollView>
            </View>
          )}
          <Text style={styles.toolSub}>Team A Name *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter Team A name"
            value={matchTeamA}
            onChangeText={setMatchTeamA}
          />
          <Text style={styles.toolSub}>Team B Name *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter Team B name"
            value={matchTeamB}
            onChangeText={setMatchTeamB}
          />
          <Text style={styles.toolSub}>Ground / Venue</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter ground / venue"
            value={matchVenue}
            onChangeText={setMatchVenue}
          />
          <Text style={styles.toolSub}>Field Umpire(s) Name (Optional — No ID Needed)</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter umpire names"
            value={matchUmpires}
            onChangeText={setMatchUmpires}
          />
          <Text style={styles.toolSub}>Match Timing &amp; Lighting Mode</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {(['Day', 'Day-Night', 'Night', 'Multi-Day Daily'] as const).map((mode) => (
              <TouchableOpacity
                key={mode}
                onPress={() => setMatchTimingMode(mode)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 8,
                  backgroundColor: matchTimingMode === mode ? '#102D24' : '#E2E8F0',
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: matchTimingMode === mode ? '#FFFFFF' : '#334155' }}>
                  {mode}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.toolSub}>Match Time Slot</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {(['09:00 AM', '01:30 PM', '04:00 PM', '07:30 PM'] as const).map((slot) => (
              <TouchableOpacity
                key={slot}
                onPress={() => setMatchTimeSlot(slot)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 8,
                  backgroundColor: matchTimeSlot === slot ? '#16A36A' : '#E2E8F0',
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: matchTimeSlot === slot ? '#FFFFFF' : '#334155' }}>
                  {slot}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.toolSub}>Overs</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 12, color: '#0F172A' }}
            value={matchOvers}
            onChangeText={setMatchOvers}
            keyboardType="number-pad"
          />
          <TouchableOpacity
            style={[styles.switchRoleBtn, { justifyContent: 'center', backgroundColor: '#16A36A' }]}
            disabled={creatingMatch}
            onPress={async () => {
              if (!matchTeamA.trim() || !matchTeamB.trim()) {
                Alert.alert('Missing Teams', 'Please enter both Team A and Team B names.');
                return;
              }
              setCreatingMatch(true);
              const ok = await createMobileMatchInSupabase({
                teamA: matchTeamA,
                teamB: matchTeamB,
                venue: matchVenue,
                overs: parseInt(matchOvers, 10) || 10,
                umpires: matchUmpires,
                scheduleMode: `${matchTimingMode} • ${matchTimeSlot}`,
              });
              setCreatingMatch(false);
              if (ok) {
                Alert.alert('Match Scheduled', `${matchTeamA.trim()} vs ${matchTeamB.trim()} added!`);
                setMatchTeamA('');
                setMatchTeamB('');
                setMatchUmpires('');
                setShowMatchModal(false);
              } else {
                Alert.alert('Failed', 'Could not schedule match. Please try again.');
              }
            }}
          >
            <Text style={[styles.switchRoleBtnText, { flex: 0, color: '#FFFFFF' }]}>
              {creatingMatch ? 'Scheduling...' : 'Create Match Fixture'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  return (
                  <View key={p.id} style={[styles.roleOptionCard, { marginBottom: 8, borderColor: isInXI ? '#16A36A' : '#E2E8F0', borderWidth: isInXI ? 1.5 : 1 }]}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.roleOptionTitle}>{p.full_name || p.name}</Text>
                        <Text style={styles.roleOptionSub}>
                          {currentRole} • {p.batting_style || 'Right Hand'} • {avail} • {p.city || currentUser.locality}
                        </Text>
                      </View>
                      {p.avatar_url ? (
                        <Image source={{ uri: p.avatar_url }} style={{ width: 34, height: 34, borderRadius: 17, marginLeft: 8 }} />
                      ) : null}
                    </View>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                      <TouchableOpacity
                        style={{
                          backgroundColor: avail === 'Available' ? '#ECFDF5' : avail === 'Injured' ? '#FEE2E2' : '#FEF3C7',
                          paddingHorizontal: 10,
                          paddingVertical: 6,
                          borderRadius: 8,
                        }}
                        onPress={() => {
                          const order: Array<'Available' | 'Injured' | 'Rested'> = ['Available', 'Injured', 'Rested'];
                          const next = order[(order.indexOf(avail) + 1) % order.length];
                          setPlayerAvailability((prev) => ({ ...prev, [p.id]: next }));
                          if (next === 'Injured' && isInXI) {
                            setSelectedXIIds((prev) => prev.filter((id) => id !== p.id));
                          }
                        }}
                      >
                        <Text style={{ color: avail === 'Available' ? '#065F46' : avail === 'Injured' ? '#991B1B' : '#92400E', fontSize: 11, fontWeight: '800' }}>
                          {avail}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={{ backgroundColor: isInXI ? '#16A36A' : '#E2E8F0', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                        onPress={() => {
                          if (squadLockedLive) {
                            Alert.alert('Locked', 'Match is currently live; Playing XI cannot be modified.');
                            return;
                          }
                          if (!isInXI && avail === 'Injured') {
                            Alert.alert('Player Injured', 'Mark player as Available before adding to Playing XI.');
                            return;
                          }
                          if (isInXI) {
                            setSelectedXIIds((prev) => prev.filter((id) => id !== p.id));
                          } else {
                            if (selectedXIIds.length >= 11) {
                              Alert.alert('Playing XI Full', 'Maximum 11 players allowed in Playing XI.');
                              return;
                            }
                            setSelectedXIIds((prev) => [...prev, p.id]);
                          }
                        }}
                      >
                        <Text style={{ color: isInXI ? '#FFFFFF' : '#334155', fontSize: 11, fontWeight: '800' }}>
                          {isInXI ? 'In XI ✓' : '+ Add to XI'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={{ backgroundColor: '#102D24', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                        onPress={() => {
                          if (isEditingThis) {
                            setEditingPlayerId(null);
                          } else {
                            setEditingPlayerId(p.id);
                            setEditPlayerName(p.full_name || p.name || '');
                            setEditPlayerRole(currentRole);
                            setEditPlayerBatting(p.batting_style || 'Right Hand');
                            setEditPlayerBowling(p.bowling_style || 'Right-arm Medium');
                            setEditPlayerJersey(p.jersey_number ? String(p.jersey_number) : '');
                            setEditPlayerPhone(p.phone || '');
                          }
                        }}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>
                          {isEditingThis ? 'Close Editor' : 'Edit Full Profile'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={{ backgroundColor: '#0369A1', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                        onPress={async () => {
                          const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
                          if (!perm.granted) {
                            Alert.alert('Permission Needed', 'Please allow gallery access to upload player photo.');
                            return;
                          }
                          const pick = await ImagePicker.launchImageLibraryAsync({
                            mediaTypes: ['images'],
                            allowsEditing: true,
                            aspect: [1, 1],
                            quality: 0.65,
                            base64: true,
                          });
                          if (!pick.canceled && pick.assets?.[0]?.base64) {
                            const up = await uploadMobileMediaToDrive({
                              fileName: `player_${p.id}_${Date.now()}.jpg`,
                              mimeType: pick.assets[0].mimeType || 'image/jpeg',
                              base64Data: pick.assets[0].base64,
                              folder: 'players',
                            });
                            if (up.success && up.url) {
                              await updateMobilePlayerInSupabase(p.id, { avatar_url: up.url });
                              loadCaptainSquad();
                              Alert.alert('Photo Updated', 'Player photo saved successfully.');
                            } else {
                              Alert.alert('Upload Failed', up.error || 'Could not upload photo.');
                            }
                          }
                        }}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>
                          Photo
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={{ backgroundColor: '#DC2626', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                        onPress={async () => {
                          await deleteMobilePlayerInSupabase(p.id);
                          loadCaptainSquad();
                        }}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>
                          Remove
                        </Text>
                      </TouchableOpacity>
                    </View>
                    {isEditingThis && (
                      <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#E2E8F0', gap: 6 }}>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#334155' }}>Full Name</Text>
                        <TextInput
                          style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 8, color: '#0F172A' }}
                          value={editPlayerName}
                          onChangeText={setEditPlayerName}
                          placeholder="Player Full Name"
                        />
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#334155' }}>Playing Role</Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                          {rolesList.map((r) => (
                            <TouchableOpacity
                              key={r}
                              onPress={() => setEditPlayerRole(r)}
                              style={{
                                paddingHorizontal: 8,
                                paddingVertical: 5,
                                borderRadius: 6,
                                backgroundColor: editPlayerRole === r ? '#16A36A' : '#E2E8F0',
                              }}
                            >
                              <Text style={{ fontSize: 10, fontWeight: '800', color: editPlayerRole === r ? '#FFFFFF' : '#334155' }}>{r}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#334155' }}>Batting Style</Text>
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          {['Right Hand', 'Left Hand'].map((b) => (
                            <TouchableOpacity
                              key={b}
                              onPress={() => setEditPlayerBatting(b)}
                              style={{
                                flex: 1,
                                paddingVertical: 6,
                                borderRadius: 6,
                                alignItems: 'center',
                                backgroundColor: editPlayerBatting === b ? '#102D24' : '#E2E8F0',
                              }}
                            >
                              <Text style={{ fontSize: 10, fontWeight: '800', color: editPlayerBatting === b ? '#FFFFFF' : '#334155' }}>{b}</Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#334155' }}>Bowling Style</Text>
                        <TextInput
                          style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 8, color: '#0F172A' }}
                          value={editPlayerBowling}
                          onChangeText={setEditPlayerBowling}
                          placeholder="e.g. Right-arm Fast / Spin / None"
                        />
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#334155', marginBottom: 4 }}>Jersey #</Text>
                            <TextInput
                              style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 8, color: '#0F172A' }}
                              value={editPlayerJersey}
                              onChangeText={setEditPlayerJersey}
                              keyboardType="number-pad"
                              placeholder="e.g. 18"
                            />
                          </View>
                          <View style={{ flex: 2 }}>
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#334155', marginBottom: 4 }}>Phone / WhatsApp</Text>
                            <TextInput
                              style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 8, color: '#0F172A' }}
                              value={editPlayerPhone}
                              onChangeText={setEditPlayerPhone}
                              keyboardType="phone-pad"
                              placeholder="Optional mobile"
                            />
                          </View>
                        </View>
                        <TouchableOpacity
                          disabled={savingPlayerEdit}
                          style={{ backgroundColor: '#16A36A', paddingVertical: 9, borderRadius: 8, alignItems: 'center', marginTop: 4 }}
                          onPress={async () => {
                            if (!editPlayerName.trim()) {
                              Alert.alert('Required', 'Player name cannot be empty.');
                              return;
                            }
                            const parsedJersey = parseInt(editPlayerJersey, 10);
                            if (Number.isFinite(parsedJersey)) {
                              const conflict = squadPlayers.find(
                                (sp) => sp.id !== p.id && Number(sp.jersey_number) === parsedJersey
                              );
                              if (conflict) {
                                Alert.alert(
                                  'Jersey # Conflict',
                                  `Jersey #${parsedJersey} is already assigned to ${conflict.full_name || conflict.name}. Please choose a different number.`
                                );
                                return;
                              }
                            }
                            setSavingPlayerEdit(true);
                            const ok = await updateMobilePlayerInSupabase(p.id, {
                              full_name: editPlayerName.trim(),
                              playing_role: editPlayerRole,
                              batting_style: editPlayerBatting,
                              bowling_style: editPlayerBowling.trim() || 'None',
                              ...(Number.isFinite(parsedJersey) ? { jersey_number: parsedJersey } : {}),
                              ...(editPlayerPhone.trim() ? { phone: editPlayerPhone.trim() } : {}),
                            });
                            setSavingPlayerEdit(false);
                            if (ok) {
                              setEditingPlayerId(null);
                              loadCaptainSquad();
                              Alert.alert('Saved', 'Player profile updated!');
                            } else {
                              Alert.alert('Error', 'Could not update player profile.');
                            }
                          }}
                        >
                          <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>
                            {savingPlayerEdit ? 'Saving...' : 'Save Player Profile'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Role Selection Modal */}
      <Modal
        visible={showRoleModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowRoleModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Official Account Access</Text>
              <TouchableOpacity onPress={() => setShowRoleModal(false)}>
                <Ionicons name="close" size={24} color="#1E293B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll}>
              <View style={{ flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 10, padding: 4, marginBottom: 12 }}>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 8, borderRadius: 8, backgroundColor: loginMethod === 'password' ? '#FFFFFF' : 'transparent', alignItems: 'center' }}
                  onPress={() => setLoginMethod('password')}
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', color: loginMethod === 'password' ? '#102D24' : '#64748B' }}>Password</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 8, borderRadius: 8, backgroundColor: loginMethod === 'email_otp' ? '#FFFFFF' : 'transparent', alignItems: 'center' }}
                  onPress={() => setLoginMethod('email_otp')}
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', color: loginMethod === 'email_otp' ? '#102D24' : '#64748B' }}>Email & OTP</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 8, borderRadius: 8, backgroundColor: loginMethod === 'register' ? '#FFFFFF' : 'transparent', alignItems: 'center' }}
                  onPress={() => setLoginMethod('register')}
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', color: loginMethod === 'register' ? '#16A36A' : '#64748B' }}>Register</Text>
                </TouchableOpacity>
              </View>

              {loginMethod === 'register' ? (
                <>
                  <Text style={styles.toolSub}>How are you registering?</Text>
                  <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                    {[
                      { id: 'organizer' as const, label: 'Organizer' },
                      { id: 'team_manager' as const, label: 'Captain' },
                      { id: 'both' as const, label: 'Both' },
                    ].map((opt) => {
                      const active = regAccountRole === opt.id;
                      if (showScorerModal) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <TouchableOpacity
            onPress={() => setShowScorerModal(false)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1' }}
          >
            <Ionicons name="arrow-back" size={16} color="#102D24" />
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#102D24' }}>Back</Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 16, fontWeight: '900', color: '#102D24' }}>Create Scorer Account</Text>
          <View style={{ width: 60 }} />
        </View>
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' }}>
          <Text style={styles.toolSub}>Scorer Full Name *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter scorer full name"
            value={scorerName}
            onChangeText={setScorerName}
          />
          <Text style={styles.toolSub}>Scorer Email ID *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter scorer email address"
            value={scorerUsername}
            onChangeText={setScorerUsername}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <Text style={styles.toolSub}>Password *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Min 6 characters"
            value={scorerPassword}
            onChangeText={setScorerPassword}
            secureTextEntry
          />
          <Text style={styles.toolSub}>WhatsApp / Mobile</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter 10-digit mobile number"
            value={scorerPhone}
            onChangeText={setScorerPhone}
            keyboardType="phone-pad"
          />
          <Text style={styles.toolSub}>Assign Tournament *</Text>
          {adminTournaments.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {adminTournaments.slice(0, 12).map((t) => {
                  const active = scorerTournament === t.name;
                  return (
                    <TouchableOpacity
                      key={t.id}
                      onPress={() => setScorerTournament(t.name)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: active ? '#102D24' : '#CBD5E1',
                        backgroundColor: active ? '#102D24' : '#F8FAFC',
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: active ? '#FFFFFF' : '#334155' }}>
                        {t.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          )}
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 12, color: '#0F172A' }}
            placeholder="Select above or enter tournament name"
            value={scorerTournament}
            onChangeText={setScorerTournament}
          />
          <TouchableOpacity
            style={[styles.switchRoleBtn, { justifyContent: 'center', backgroundColor: '#16A36A' }]}
            disabled={creatingScorer}
            onPress={async () => {
              if (!scorerName.trim() || !scorerUsername.trim() || scorerPassword.trim().length < 6) {
                Alert.alert('Invalid Input', 'Enter scorer name, email ID, and min 6-char password.');
                return;
              }
              setCreatingScorer(true);
              const res = await createMobileScorerAccount({
                name: scorerName,
                username: scorerUsername,
                password: scorerPassword,
                phone: scorerPhone,
                tournamentName: scorerTournament,
              });
              setCreatingScorer(false);
              if (res.success) {
                Alert.alert('Scorer Created', `Login ID "${scorerUsername.trim().toLowerCase()}" created successfully!`);
                setScorerName('');
                setScorerUsername('');
                setScorerPassword('');
                setScorerPhone('');
                setShowScorerModal(false);
              } else {
                Alert.alert('Failed', res.error || 'Could not create scorer account.');
              }
            }}
          >
            <Text style={[styles.switchRoleBtnText, { flex: 0, color: '#FFFFFF' }]}>
              {creatingScorer ? 'Creating...' : 'Create Scorer Account'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  if (showMatchModal) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <TouchableOpacity
            onPress={() => setShowMatchModal(false)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1' }}
          >
            <Ionicons name="arrow-back" size={16} color="#102D24" />
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#102D24' }}>Back</Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 16, fontWeight: '900', color: '#102D24' }}>Schedule New Match</Text>
          <View style={{ width: 60 }} />
        </View>
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' }}>
          {adminRegs.filter((r) => r.status === 'approved').length > 0 && (
            <View style={{ marginBottom: 10 }}>
              <Text style={styles.toolSub}>Tap Approved Teams (Quick Select)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 4 }}>
                {adminRegs
                  .filter((r) => r.status === 'approved')
                  .map((r) => (
                    <TouchableOpacity
                      key={r.id}
                      onPress={() => {
                        if (!matchTeamA) setMatchTeamA(r.team_name);
                        else if (!matchTeamB && r.team_name !== matchTeamA) setMatchTeamB(r.team_name);
                        else setMatchTeamA(r.team_name);
                      }}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 8,
                        backgroundColor:
                          matchTeamA === r.team_name || matchTeamB === r.team_name ? '#16A36A' : '#ECFDF5',
                        borderWidth: 1,
                        borderColor: '#16A36A',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '800',
                          color: matchTeamA === r.team_name || matchTeamB === r.team_name ? '#FFFFFF' : '#102D24',
                        }}
                      >
                        {r.team_name}
                      </Text>
                    </TouchableOpacity>
                  ))}
              </ScrollView>
            </View>
          )}
          <Text style={styles.toolSub}>Team A Name *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter Team A name"
            value={matchTeamA}
            onChangeText={setMatchTeamA}
          />
          <Text style={styles.toolSub}>Team B Name *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter Team B name"
            value={matchTeamB}
            onChangeText={setMatchTeamB}
          />
          <Text style={styles.toolSub}>Ground / Venue</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter ground / venue"
            value={matchVenue}
            onChangeText={setMatchVenue}
          />
          <Text style={styles.toolSub}>Field Umpire(s) Name (Optional — No ID Needed)</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter umpire names"
            value={matchUmpires}
            onChangeText={setMatchUmpires}
          />
          <Text style={styles.toolSub}>Match Timing &amp; Lighting Mode</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {(['Day', 'Day-Night', 'Night', 'Multi-Day Daily'] as const).map((mode) => (
              <TouchableOpacity
                key={mode}
                onPress={() => setMatchTimingMode(mode)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 8,
                  backgroundColor: matchTimingMode === mode ? '#102D24' : '#E2E8F0',
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: matchTimingMode === mode ? '#FFFFFF' : '#334155' }}>
                  {mode}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.toolSub}>Match Time Slot</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {(['09:00 AM', '01:30 PM', '04:00 PM', '07:30 PM'] as const).map((slot) => (
              <TouchableOpacity
                key={slot}
                onPress={() => setMatchTimeSlot(slot)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 8,
                  backgroundColor: matchTimeSlot === slot ? '#16A36A' : '#E2E8F0',
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: matchTimeSlot === slot ? '#FFFFFF' : '#334155' }}>
                  {slot}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.toolSub}>Overs</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 12, color: '#0F172A' }}
            value={matchOvers}
            onChangeText={setMatchOvers}
            keyboardType="number-pad"
          />
          <TouchableOpacity
            style={[styles.switchRoleBtn, { justifyContent: 'center', backgroundColor: '#16A36A' }]}
            disabled={creatingMatch}
            onPress={async () => {
              if (!matchTeamA.trim() || !matchTeamB.trim()) {
                Alert.alert('Missing Teams', 'Please enter both Team A and Team B names.');
                return;
              }
              setCreatingMatch(true);
              const ok = await createMobileMatchInSupabase({
                teamA: matchTeamA,
                teamB: matchTeamB,
                venue: matchVenue,
                overs: parseInt(matchOvers, 10) || 10,
                umpires: matchUmpires,
                scheduleMode: `${matchTimingMode} • ${matchTimeSlot}`,
              });
              setCreatingMatch(false);
              if (ok) {
                Alert.alert('Match Scheduled', `${matchTeamA.trim()} vs ${matchTeamB.trim()} added!`);
                setMatchTeamA('');
                setMatchTeamB('');
                setMatchUmpires('');
                setShowMatchModal(false);
              } else {
                Alert.alert('Failed', 'Could not schedule match. Please try again.');
              }
            }}
          >
            <Text style={[styles.switchRoleBtnText, { flex: 0, color: '#FFFFFF' }]}>
              {creatingMatch ? 'Scheduling...' : 'Create Match Fixture'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  return (
                        <TouchableOpacity
                          key={opt.id}
                          style={{
                            flex: 1,
                            paddingVertical: 8,
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor: active ? '#16A36A' : '#CBD5E1',
                            backgroundColor: active ? '#ECFDF5' : '#F8FAFC',
                            alignItems: 'center',
                          }}
                          onPress={() => setRegAccountRole(opt.id)}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '800', color: active ? '#102D24' : '#475569' }}>
                            {opt.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={styles.toolSub}>Full Name</Text>
                  <TextInput
                    style={{
                      backgroundColor: '#F8FAFC',
                      borderWidth: 1,
                      borderColor: '#CBD5E1',
                      borderRadius: 10,
                      padding: 10,
                      marginBottom: 8,
                      color: '#0F172A',
                    }}
                    placeholder="Enter full name"
                    value={regFullName}
                    onChangeText={setRegFullName}
                  />

                  <Text style={styles.toolSub}>
                    {regAccountRole === 'team_manager' ? 'Team / Squad Name' : 'Cricket Club / Committee Name'}
                  </Text>
                  <TextInput
                    style={{
                      backgroundColor: '#F8FAFC',
                      borderWidth: 1,
                      borderColor: '#CBD5E1',
                      borderRadius: 10,
                      padding: 10,
                      marginBottom: 8,
                      color: '#0F172A',
                    }}
                    placeholder={regAccountRole === 'team_manager' ? 'Enter team name' : 'Enter club or organization name'}
                    value={regClubName}
                    onChangeText={setRegClubName}
                  />

                  <Text style={styles.toolSub}>WhatsApp Mobile Number</Text>
                  <TextInput
                    style={{
                      backgroundColor: '#F8FAFC',
                      borderWidth: 1,
                      borderColor: '#CBD5E1',
                      borderRadius: 10,
                      padding: 10,
                      marginBottom: 8,
                      color: '#0F172A',
                    }}
                    placeholder="Enter 10-digit mobile number"
                    value={regPhone}
                    onChangeText={setRegPhone}
                    keyboardType="phone-pad"
                  />

                  <Text style={styles.toolSub}>Email ID</Text>
                  <TextInput
                    style={{
                      backgroundColor: '#F8FAFC',
                      borderWidth: 1,
                      borderColor: '#CBD5E1',
                      borderRadius: 10,
                      padding: 10,
                      marginBottom: 8,
                      color: '#0F172A',
                    }}
                    placeholder="Enter email address"
                    value={regUsername}
                    onChangeText={setRegUsername}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />

                  <Text style={styles.toolSub}>Password (min 6 chars)</Text>
                  <View style={{ position: 'relative', marginBottom: 8 }}>
                    <TextInput
                      style={{
                        backgroundColor: '#F8FAFC',
                        borderWidth: 1,
                        borderColor: '#CBD5E1',
                        borderRadius: 10,
                        padding: 10,
                        paddingRight: 40,
                        color: '#0F172A',
                      }}
                      placeholder="Create password"
                      value={regPassword}
                      onChangeText={setRegPassword}
                      secureTextEntry={!showAuthPassword}
                    />
                    <TouchableOpacity
                      onPress={() => setShowAuthPassword((p) => !p)}
                      style={{ position: 'absolute', right: 12, top: 12 }}
                    >
                      <Ionicons name={showAuthPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color="#64748B" />
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.toolSub}>Confirm Password</Text>
                  <TextInput
                    style={{
                      backgroundColor: '#F8FAFC',
                      borderWidth: 1,
                      borderColor: '#CBD5E1',
                      borderRadius: 10,
                      padding: 10,
                      marginBottom: 10,
                      color: '#0F172A',
                    }}
                    placeholder="Re-enter password"
                    value={regConfirmPassword}
                    onChangeText={setRegConfirmPassword}
                    secureTextEntry={!showAuthPassword}
                  />

                  <TouchableOpacity
                    onPress={() => setRegAgreed((v) => !v)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}
                  >
                    <Ionicons name={regAgreed ? 'checkbox' : 'square-outline'} size={20} color="#16A36A" />
                    <Text style={{ fontSize: 11, color: '#334155', flex: 1 }}>
                      I agree to CricketMitra fair-play and verified ground scoring rules.
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.switchRoleBtn, { justifyContent: 'center', marginBottom: 12, backgroundColor: '#16A36A' }]}
                    disabled={regLoading}
                    onPress={async () => {
                      if (!regFullName.trim() || !regClubName.trim() || !regPhone.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regUsername.trim()) || regPassword.trim().length < 6) {
                        Alert.alert('Missing Details', 'Please fill all fields, enter a valid Email ID, and use at least a 6-character password.');
                        return;
                      }
                      if (regPassword.trim() !== regConfirmPassword.trim()) {
                        Alert.alert('Password Mismatch', 'Password and Confirm Password do not match.');
                        return;
                      }
                      if (!regAgreed) {
                        Alert.alert('Agreement Required', 'Please accept the CricketMitra fair-play commitment.');
                        return;
                      }
                      setRegLoading(true);
                      const cleanUser = regUsername.trim().toLowerCase();
                      const targetRole = regAccountRole === 'team_manager' ? 'team_manager' : 'organizer';
                      const createRes = await createMobileManagedAccount({
                        role: targetRole,
                        name: regFullName.trim(),
                        username: cleanUser,
                        password: regPassword.trim(),
                        phone: regPhone.trim(),
                        tournamentName: regClubName.trim(),
                      });
                      if (!createRes.success) {
                        setRegLoading(false);
                        Alert.alert('Registration Failed', createRes.error || 'Could not create account.');
                        return;
                      }
                      const signRes = await loginMobileAccount(cleanUser, regPassword.trim());
                      setRegLoading(false);
                      if (signRes.success && signRes.user) {
                        authStore.setUserProfile({
                          id: signRes.user.id,
                          username: signRes.user.username,
                          name: signRes.user.name,
                          phone: signRes.user.phone,
                          role: signRes.user.role,
                          locality: signRes.user.locality || 'Godda, Jharkhand',
                          baseGround: 'CricketMitra Ground',
                          digitalId: signRes.user.digitalId,
                          inaamTokens: 0,
                          teams: signRes.user.teams,
                          avatarUrl: signRes.user.avatarUrl,
                          hasDualRole: regAccountRole === 'both',
                        });
                        setRegPassword('');
                        setShowRoleModal(false);
                        Alert.alert('Account Created', `Welcome ${signRes.user.name}!`);
                      } else {
                        Alert.alert('Account Created', 'Your account is ready. Please sign in.');
                        setLoginMethod('password');
                        setLoginId(cleanUser);
                      }
                    }}
                  >
                    <Text style={[styles.switchRoleBtnText, { flex: 0, color: '#FFFFFF' }]}>
                      {regLoading ? 'Creating Account...' : 'Create Account & Sign In'}
                    </Text>
                  </TouchableOpacity>
                </>
              ) : loginMethod === 'forgot' ? (
                <>
                  <Text style={styles.toolSub}>Registered Email ID</Text>
                  <TextInput
                    style={{
                      backgroundColor: '#F8FAFC',
                      borderWidth: 1,
                      borderColor: '#CBD5E1',
                      borderRadius: 10,
                      padding: 10,
                      marginBottom: 8,
                      color: '#0F172A',
                    }}
                    placeholder="Enter email address"
                    value={forgotEmail}
                    onChangeText={setForgotEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    editable={!forgotOtpSent}
                  />
                  {forgotOtpSent && (
                    <>
                      <Text style={styles.toolSub}>6-Digit Email OTP</Text>
                      <TextInput
                        style={{
                          backgroundColor: '#F8FAFC',
                          borderWidth: 1,
                          borderColor: '#CBD5E1',
                          borderRadius: 10,
                          padding: 10,
                          marginBottom: 8,
                          color: '#0F172A',
                        }}
                        placeholder="Enter 6-digit OTP"
                        value={forgotOtp}
                        onChangeText={setForgotOtp}
                        keyboardType="number-pad"
                        maxLength={6}
                      />
                      <Text style={styles.toolSub}>New Password (min 6 chars)</Text>
                      <View style={{ position: 'relative', marginBottom: 10 }}>
                        <TextInput
                          style={{
                            backgroundColor: '#F8FAFC',
                            borderWidth: 1,
                            borderColor: '#CBD5E1',
                            borderRadius: 10,
                            padding: 10,
                            paddingRight: 40,
                            color: '#0F172A',
                          }}
                          placeholder="Enter new password"
                          value={forgotNewPass}
                          onChangeText={setForgotNewPass}
                          secureTextEntry={!showAuthPassword}
                        />
                        <TouchableOpacity
                          onPress={() => setShowAuthPassword((p) => !p)}
                          style={{ position: 'absolute', right: 12, top: 12 }}
                        >
                          <Ionicons name={showAuthPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color="#64748B" />
                        </TouchableOpacity>
                      </View>
                    </>
                  )}
                  <TouchableOpacity
                    style={[styles.switchRoleBtn, { justifyContent: 'center', marginBottom: 10, backgroundColor: '#102D24' }]}
                    disabled={forgotLoading}
                    onPress={async () => {
                      const cleanEmail = forgotEmail.trim().toLowerCase();
                      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
                        Alert.alert('Invalid Email', 'Please enter your registered Email ID.');
                        return;
                      }
                      setForgotLoading(true);
                      if (!forgotOtpSent) {
                        const reqRes = await requestMobileEmailOtp(cleanEmail);
                        setForgotLoading(false);
                        if (reqRes.success) {
                          setForgotOtpSent(true);
                          Alert.alert('OTP Sent', `A 6-digit OTP has been sent to ${cleanEmail}.`);
                        } else {
                          Alert.alert('OTP Error', reqRes.error || 'Could not send OTP.');
                        }
                      } else {
                        if (forgotNewPass.trim().length < 6) {
                          setForgotLoading(false);
                          Alert.alert('Invalid Password', 'New password must be at least 6 characters.');
                          return;
                        }
                        const verifyRes = await loginMobileWithEmailOtp(cleanEmail, forgotOtp);
                        if (!verifyRes.success || !verifyRes.user) {
                          setForgotLoading(false);
                          Alert.alert('OTP Failed', verifyRes.error || 'Invalid or expired OTP.');
                          return;
                        }
                        const passRes = await changeMobilePasswordInSupabase({
                          username: verifyRes.user.username,
                          newPassword: forgotNewPass.trim(),
                        });
                        setForgotLoading(false);
                        if (passRes.ok) {
                          authStore.setUserProfile({
                            id: verifyRes.user.id,
                            username: verifyRes.user.username,
                            name: verifyRes.user.name,
                            phone: verifyRes.user.phone,
                            role: verifyRes.user.role,
                            locality: verifyRes.user.locality || 'Godda, Jharkhand',
                            baseGround: 'CricketMitra Ground',
                            digitalId: verifyRes.user.digitalId,
                            inaamTokens: 0,
                            teams: verifyRes.user.teams,
                            avatarUrl: verifyRes.user.avatarUrl,
                          });
                          setForgotEmail('');
                          setForgotOtp('');
                          setForgotNewPass('');
                          setForgotOtpSent(false);
                          setLoginMethod('password');
                          setShowRoleModal(false);
                          Alert.alert('Password Updated', 'Your password has been reset and you are now signed in.');
                        } else {
                          Alert.alert('Reset Failed', passRes.error || 'Could not update password.');
                        }
                      }
                    }}
                  >
                    <Text style={[styles.switchRoleBtnText, { flex: 0, color: '#FFFFFF' }]}>
                      {forgotLoading ? 'Please wait...' : forgotOtpSent ? 'Verify OTP & Reset Password' : 'Send Reset OTP'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      setForgotOtpSent(false);
                      setForgotOtp('');
                      setLoginMethod('password');
                    }}
                    style={{ alignItems: 'center', marginBottom: 12 }}
                  >
                    <Text style={{ color: '#16A36A', fontSize: 12, fontWeight: '700' }}>← Back to Password Sign In</Text>
                  </TouchableOpacity>
                </>
              ) : loginMethod === 'password' ? (
                <>
                  <Text style={styles.toolSub}>Email ID or Mobile Number</Text>
                  <TextInput
                    style={{
                      backgroundColor: '#F8FAFC',
                      borderWidth: 1,
                      borderColor: '#CBD5E1',
                      borderRadius: 10,
                      padding: 10,
                      marginBottom: 8,
                      color: '#0F172A',
                    }}
                    placeholder="Enter email or mobile number"
                    value={loginId}
                    onChangeText={setLoginId}
                    autoCapitalize="none"
                  />
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={styles.toolSub}>Password</Text>
                    <TouchableOpacity onPress={() => setLoginMethod('forgot')}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#16A36A', marginBottom: 4 }}>Forgot Password?</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={{ position: 'relative', marginBottom: 12 }}>
                    <TextInput
                      style={{
                        backgroundColor: '#F8FAFC',
                        borderWidth: 1,
                        borderColor: '#CBD5E1',
                        borderRadius: 10,
                        padding: 10,
                        paddingRight: 40,
                        color: '#0F172A',
                      }}
                      placeholder="Enter password"
                      value={loginPass}
                      onChangeText={setLoginPass}
                      secureTextEntry={!showAuthPassword}
                    />
                    <TouchableOpacity
                      onPress={() => setShowAuthPassword((p) => !p)}
                      style={{ position: 'absolute', right: 12, top: 12 }}
                    >
                      <Ionicons name={showAuthPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color="#64748B" />
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity
                    style={[styles.switchRoleBtn, { justifyContent: 'center', marginBottom: 12, backgroundColor: '#102D24' }]}
                    disabled={loginLoading}
                    onPress={async () => {
                      setLoginLoading(true);
                      const res = await loginMobileAccount(loginId, loginPass);
                      setLoginLoading(false);
                      if (res.success && res.user) {
                        authStore.setUserProfile({
                          id: res.user.id,
                          username: res.user.username,
                          name: res.user.name,
                          phone: res.user.phone,
                          role: res.user.role,
                          locality: res.user.locality || 'Godda, Jharkhand',
                          baseGround: 'CricketMitra Ground',
                          digitalId: res.user.digitalId,
                          inaamTokens: 0,
                          teams: res.user.teams,
                          avatarUrl: res.user.avatarUrl,
                        });
                        setLoginPass('');
                        setShowRoleModal(false);
                        Alert.alert('Signed In', `Logged in as ${res.user.name} (${res.user.role.toUpperCase()})`);
                      } else {
                        Alert.alert('Sign In Failed', res.error || 'Invalid credentials');
                      }
                    }}
                  >
                    <Text style={[styles.switchRoleBtnText, { flex: 0, color: '#FFFFFF' }]}>
                      {loginLoading ? 'Signing In...' : 'Sign In'}
                    </Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <Text style={styles.toolSub}>Registered Email ID</Text>
                  <TextInput
                    style={{
                      backgroundColor: '#F8FAFC',
                      borderWidth: 1,
                      borderColor: '#CBD5E1',
                      borderRadius: 10,
                      padding: 10,
                      marginBottom: 8,
                      color: '#0F172A',
                    }}
                    placeholder="Enter email address"
                    value={loginEmail}
                    onChangeText={setLoginEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    editable={!loginOtpSent}
                  />
                  {loginOtpSent && (
                    <>
                      <Text style={styles.toolSub}>6-Digit OTP</Text>
                      <TextInput
                        style={{
                          backgroundColor: '#F8FAFC',
                          borderWidth: 1,
                          borderColor: '#CBD5E1',
                          borderRadius: 10,
                          padding: 10,
                          marginBottom: 8,
                          color: '#0F172A',
                        }}
                        placeholder="Enter 6-digit OTP"
                        value={loginOtp}
                        onChangeText={setLoginOtp}
                        keyboardType="number-pad"
                        maxLength={6}
                      />
                      <TouchableOpacity
                        onPress={() => {
                          setLoginOtpSent(false);
                          setLoginOtp('');
                        }}
                        style={{ marginBottom: 10 }}
                      >
                        <Text style={{ color: '#16A36A', fontSize: 12, fontWeight: '700' }}>Change Email ID</Text>
                      </TouchableOpacity>
                    </>
                  )}
                  <TouchableOpacity
                    style={[styles.switchRoleBtn, { justifyContent: 'center', marginBottom: 12, backgroundColor: '#102D24' }]}
                    disabled={loginLoading}
                    onPress={async () => {
                      setLoginLoading(true);
                      if (!loginOtpSent) {
                        const reqRes = await requestMobileEmailOtp(loginEmail);
                        setLoginLoading(false);
                        if (reqRes.success) {
                          setLoginOtpSent(true);
                          Alert.alert('OTP Sent', `A 6-digit OTP has been sent to ${loginEmail.trim()}.`);
                        } else {
                          Alert.alert('OTP Error', reqRes.error || 'Failed to send OTP.');
                        }
                      } else {
                        const res = await loginMobileWithEmailOtp(loginEmail, loginOtp);
                        setLoginLoading(false);
                        if (res.success && res.user) {
                          authStore.setUserProfile({
                            id: res.user.id,
                            username: res.user.username,
                            name: res.user.name,
                            phone: res.user.phone,
                            role: res.user.role,
                            locality: res.user.locality || 'Godda, Jharkhand',
                            baseGround: 'CricketMitra Ground',
                            digitalId: res.user.digitalId,
                            inaamTokens: 0,
                            teams: res.user.teams,
                            avatarUrl: res.user.avatarUrl,
                          });
                          setLoginEmail('');
                          setLoginOtp('');
                          setLoginOtpSent(false);
                          setShowRoleModal(false);
                          Alert.alert('Signed In', `Logged in as ${res.user.name} (${res.user.role.toUpperCase()})`);
                        } else {
                          Alert.alert('OTP Verification Failed', res.error || 'Invalid OTP');
                        }
                      }
                    }}
                  >
                    <Text style={[styles.switchRoleBtnText, { flex: 0, color: '#FFFFFF' }]}>
                      {loginLoading ? 'Please wait...' : loginOtpSent ? 'Verify OTP & Sign In' : 'Send OTP'}
                    </Text>
                  </TouchableOpacity>
                </>
              )}

              {currentUser.role !== 'spectator' && (
                <TouchableOpacity
                  style={[styles.switchRoleBtn, { justifyContent: 'center', marginBottom: 14, backgroundColor: '#FEE2E2' }]}
                  onPress={() => {
                    authStore.logout();
                    setShowRoleModal(false);
                    Alert.alert('Logged Out', 'Signed out successfully.');
                  }}
                >
                  <Text style={[styles.switchRoleBtnText, { flex: 0, color: '#DC2626' }]}>
                    Logout
                  </Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Admin Control Center Modal (Approve / Reject / Edit / Delete) */}
      <Modal
        visible={showAdminModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowAdminModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {currentUser.role === 'admin' ? 'Admin CMS' : 'Tournament Host Dashboard'}
              </Text>
              <TouchableOpacity onPress={() => setShowAdminModal(false)}>
                <Ionicons name="close" size={24} color="#1E293B" />
              </TouchableOpacity>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 40, marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {(currentUser.role === 'admin'
                  ? (['dashboard', 'tournaments', 'teams', 'players', 'matches', 'registrations', 'accounts', 'settings'] as const)
                  : (['dashboard', 'tournaments', 'registrations', 'matches', 'accounts'] as const)
                ).map((tab) => (
                  <TouchableOpacity
                    key={tab}
                    onPress={() => setAdminTab(tab)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 10,
                      backgroundColor: adminTab === tab ? '#102D24' : '#F1F5F9',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: adminTab === tab ? '#FFFFFF' : '#334155' }}>
                      {tab.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <ScrollView style={styles.modalScroll}>
              {adminLoading && <Text style={styles.toolSub}>Loading live records...</Text>}

              {adminTab === 'dashboard' && (
                <View style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {[
                      {
                        label: 'Tournaments',
                        count: adminTournaments.length,
                        sub: `${adminTournaments.filter((t) => t.status === 'published' || t.status === 'ongoing').length} Live • ${adminTournaments.filter((t) => t.status === 'draft').length} Pending`,
                        color: '#102D24',
                        tab: 'tournaments' as const,
                      },
                      {
                        label: 'Teams',
                        count: adminTeams.length,
                        sub: 'Registered Clubs',
                        color: '#16A36A',
                        tab: 'teams' as const,
                      },
                      {
                        label: 'Players',
                        count: adminPlayers.length,
                        sub: 'Verified Profiles',
                        color: '#0369A1',
                        tab: 'players' as const,
                      },
                      {
                        label: 'Matches',
                        count: adminMatches.length,
                        sub: `${adminMatches.filter((m) => m.status === 'in_progress').length} Live • ${adminMatches.filter((m) => m.status === 'upcoming').length} Upcoming`,
                        color: '#B45309',
                        tab: 'matches' as const,
                      },
                      {
                        label: 'Registrations',
                        count: adminRegs.length,
                        sub: `${adminRegs.filter((r) => r.status === 'pending').length} Pending Approval`,
                        color: '#DC2626',
                        tab: 'registrations' as const,
                      },
                      {
                        label: 'Official IDs',
                        count: adminAccounts.length,
                        sub: `${adminAccounts.filter((a) => a.status === 'active').length} Active Accounts`,
                        color: '#7C3AED',
                        tab: 'accounts' as const,
                      },
                    ]
                      .filter((c) => currentUser.role === 'admin' || c.tab === 'tournaments' || c.tab === 'registrations' || c.tab === 'matches' || c.tab === 'accounts')
                      .map((card) => (
                        <TouchableOpacity
                          key={card.label}
                          onPress={() => setAdminTab(card.tab)}
                          style={{
                            width: '48%',
                            backgroundColor: '#F8FAFC',
                            borderWidth: 1,
                            borderColor: '#E2E8F0',
                            borderRadius: 12,
                            padding: 12,
                          }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '800', color: '#64748B' }}>{card.label}</Text>
                          <Text style={{ fontSize: 24, fontWeight: '900', color: card.color, marginVertical: 2 }}>
                            {card.count}
                          </Text>
                          <Text style={{ fontSize: 10, fontWeight: '700', color: '#475569' }}>{card.sub}</Text>
                        </TouchableOpacity>
                      ))}
                  </View>
                </View>
              )}

              {adminTab === 'registrations' && (
                <View>
                  <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                    {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => (
                      <TouchableOpacity
                        key={f}
                        onPress={() => setRegFilter(f)}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 8,
                          backgroundColor: regFilter === f ? '#16A36A' : '#E2E8F0',
                        }}
                      >
                        <Text style={{ fontSize: 10, fontWeight: '800', color: regFilter === f ? '#FFFFFF' : '#334155' }}>
                          {f.toUpperCase()}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  {adminRegs
                    .filter((r) => regFilter === 'all' || r.status === regFilter)
                    .map((reg) => (
                <View key={reg.id} style={[styles.roleOptionCard, { marginBottom: 8 }]}>
                  <Text style={styles.roleOptionTitle}>{reg.team_name} ({reg.status})</Text>
                  <Text style={styles.roleOptionSub}>Captain: {reg.captain_name} • {reg.city_village}</Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                    <TouchableOpacity
                      style={{ backgroundColor: '#16A36A', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 }}
                      onPress={async () => {
                        await updateMobileRegistrationStatus(reg.id, 'approved', 'verified');
                        loadAdminData();
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Approve</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ backgroundColor: '#DC2626', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 }}
                      onPress={async () => {
                        await updateMobileRegistrationStatus(reg.id, 'rejected');
                        loadAdminData();
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Reject</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
                </View>
              )}

              {adminTab === 'tournaments' && (
                <View>
                  <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
                    {(['all', 'published', 'draft', 'completed'] as const).map((f) => (
                      <TouchableOpacity
                        key={f}
                        onPress={() => setTournamentFilter(f)}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 8,
                          backgroundColor: tournamentFilter === f ? '#16A36A' : '#E2E8F0',
                        }}
                      >
                        <Text style={{ fontSize: 10, fontWeight: '800', color: tournamentFilter === f ? '#FFFFFF' : '#334155' }}>
                          {f === 'draft' ? 'PENDING' : f.toUpperCase()}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  {adminTournaments
                    .filter((t) => tournamentFilter === 'all' || t.status === tournamentFilter)
                    .map((t) => (
                <View key={t.id} style={[styles.roleOptionCard, { marginBottom: 8 }]}>
                  <Text style={styles.roleOptionTitle}>{t.name}</Text>
                  <Text style={styles.roleOptionSub}>Status: {t.status} • {t.overs || 10} Overs</Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                    <TouchableOpacity
                      style={{ backgroundColor: '#16A36A', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                      onPress={async () => {
                        await updateMobileTournamentInSupabase(t.id, { status: 'ongoing' });
                        loadAdminData();
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Set Live</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ backgroundColor: '#0F172A', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                      onPress={async () => {
                        await updateMobileTournamentInSupabase(t.id, { status: 'completed' });
                        loadAdminData();
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Complete</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ backgroundColor: '#DC2626', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                      onPress={async () => {
                        await deleteMobileTournamentInSupabase(t.id);
                        loadAdminData();
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
                </View>
              )}

              {adminTab === 'players' && adminPlayers.map((p) => (
                <View key={p.id} style={[styles.roleOptionCard, { marginBottom: 8 }]}>
                  <Text style={styles.roleOptionTitle}>{p.full_name || p.name}</Text>
                  <Text style={styles.roleOptionSub}>{p.playing_role || p.role || 'All-Rounder'} • {p.city || 'Godda'}</Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                    <TouchableOpacity
                      style={{ backgroundColor: '#0369A1', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                      onPress={async () => {
                        await updateMobilePlayerInSupabase(p.id, { role: 'All-Rounder' });
                        loadAdminData();
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Set All-Rounder</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ backgroundColor: '#DC2626', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                      onPress={async () => {
                        await deleteMobilePlayerInSupabase(p.id);
                        loadAdminData();
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

              {adminTab === 'matches' && adminMatches.map((m) => (
                <View key={m.id} style={[styles.roleOptionCard, { marginBottom: 8 }]}>
                  <Text style={styles.roleOptionTitle}>{m.round_name || m.match_type || 'Match'} • {m.status}</Text>
                  <Text style={styles.roleOptionSub}>{m.venue} • {m.overs} Overs</Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                    <TouchableOpacity
                      style={{ backgroundColor: '#16A36A', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                      onPress={async () => {
                        await updateMobileMatchInSupabase(m.id, { status: 'in_progress' });
                        loadAdminData();
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Set Live</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ backgroundColor: '#0F172A', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                      onPress={async () => {
                        await updateMobileMatchInSupabase(m.id, { status: 'completed' });
                        loadAdminData();
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Complete</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ backgroundColor: '#DC2626', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                      onPress={async () => {
                        await deleteMobileMatchInSupabase(m.id);
                        loadAdminData();
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

              {adminTab === 'teams' && adminTeams.map((tm) => (
                <View key={tm.id} style={[styles.roleOptionCard, { marginBottom: 8 }]}>
                  <Text style={styles.roleOptionTitle}>{tm.name} ({tm.short_name})</Text>
                  <Text style={styles.roleOptionSub}>{tm.city || 'Godda'} • Won {tm.matches_won || 0}</Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                    <TouchableOpacity
                      style={{ backgroundColor: '#DC2626', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                      onPress={async () => {
                        await deleteMobileTeamInSupabase(tm.id);
                        loadAdminData();
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Delete Team</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

              {adminTab === 'settings' && (
                <View style={{ gap: 10 }}>
                  <Text style={styles.toolSub}>Platform Name</Text>
                  <TextInput
                    style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, color: '#0F172A' }}
                    value={siteNameSetting}
                    onChangeText={setSiteNameSetting}
                  />
                  <Text style={styles.toolSub}>Official Support Email</Text>
                  <TextInput
                    style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, color: '#0F172A' }}
                    value={supportEmailSetting}
                    onChangeText={setSupportEmailSetting}
                    autoCapitalize="none"
                  />
                  <Text style={styles.toolSub}>Support Phone / WhatsApp</Text>
                  <TextInput
                    style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, color: '#0F172A' }}
                    value={supportPhoneSetting}
                    onChangeText={setSupportPhoneSetting}
                  />
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                    <TouchableOpacity
                      onPress={() => setRegsOpenSetting((v) => !v)}
                      style={{ flex: 1, padding: 10, borderRadius: 10, backgroundColor: regsOpenSetting ? '#DCFCE7' : '#FEE2E2', alignItems: 'center' }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '800', color: regsOpenSetting ? '#166534' : '#991B1B' }}>
                        Registrations: {regsOpenSetting ? 'OPEN' : 'CLOSED'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setMaintenanceSetting((v) => !v)}
                      style={{ flex: 1, padding: 10, borderRadius: 10, backgroundColor: maintenanceSetting ? '#FEF3C7' : '#F1F5F9', alignItems: 'center' }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '800', color: maintenanceSetting ? '#92400E' : '#334155' }}>
                        Maintenance: {maintenanceSetting ? 'ON' : 'OFF'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity
                    disabled={savingSettings}
                    style={{ backgroundColor: '#102D24', paddingVertical: 12, borderRadius: 10, alignItems: 'center', marginTop: 6 }}
                    onPress={async () => {
                      setSavingSettings(true);
                      const res = await saveMobilePlatformSettings({
                        site_name: siteNameSetting.trim() || 'CricketMitra',
                        support_email: supportEmailSetting.trim(),
                        support_phone: supportPhoneSetting.trim(),
                        registrations_open: regsOpenSetting,
                        maintenance_mode: maintenanceSetting,
                      });
                      setSavingSettings(false);
                      if (res.ok) {
                        Alert.alert('Settings Saved', 'Platform settings updated successfully!');
                      } else {
                        Alert.alert('Database Error', res.error || 'Could not save platform settings.');
                      }
                    }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>
                      {savingSettings ? 'Saving Settings...' : 'Save Platform Settings'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {adminTab === 'accounts' && (
                <View>
                  <View style={[styles.roleOptionCard, { marginBottom: 12, backgroundColor: '#F8FAFC' }]}>
                    <Text style={styles.roleOptionTitle}>Create Organizer / Scorer / Captain ID</Text>
                    <View style={{ flexDirection: 'row', gap: 6, marginVertical: 8 }}>
                      {(['organizer', 'scorer', 'team_manager'] as const).map((r) => (
                        <TouchableOpacity
                          key={r}
                          onPress={() => setNewAccRole(r)}
                          style={{
                            flex: 1,
                            paddingVertical: 6,
                            borderRadius: 8,
                            backgroundColor: newAccRole === r ? '#16A36A' : '#E2E8F0',
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: '800', color: newAccRole === r ? '#FFFFFF' : '#334155' }}>
                            {r === 'organizer' ? 'ORGANIZER' : r === 'team_manager' ? 'CAPTAIN' : 'SCORER'}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <TextInput
                      style={{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 8, marginBottom: 6, color: '#0F172A' }}
                      placeholder="Full Name"
                      value={newAccName}
                      onChangeText={setNewAccName}
                    />
                    <TextInput
                      style={{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 8, marginBottom: 6, color: '#0F172A' }}
                      placeholder="Email ID"
                      value={newAccUsername}
                      onChangeText={setNewAccUsername}
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                    <TextInput
                      style={{ backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 8, marginBottom: 8, color: '#0F172A' }}
                      placeholder="Password (min 6 chars)"
                      value={newAccPassword}
                      onChangeText={setNewAccPassword}
                      secureTextEntry
                    />
                    <TouchableOpacity
                      style={{ backgroundColor: '#102D24', paddingVertical: 8, borderRadius: 8, alignItems: 'center' }}
                      onPress={async () => {
                        if (!newAccName.trim() || !newAccUsername.trim() || newAccPassword.trim().length < 6) {
                          Alert.alert('Invalid Input', 'Enter name, email ID, and min 6-char password.');
                          return;
                        }
                        const res = await createMobileManagedAccount({
                          role: newAccRole,
                          name: newAccName,
                          username: newAccUsername,
                          password: newAccPassword,
                          phone: currentUser.phone || '',
                          tournamentName: 'CricketMitra',
                        });
                        if (res.success) {
                          setNewAccName('');
                          setNewAccUsername('');
                          setNewAccPassword('');
                          loadAdminData();
                          Alert.alert('Created', 'Account created successfully!');
                        } else {
                          Alert.alert('Error', res.error || 'Failed to create account.');
                        }
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Create Account</Text>
                    </TouchableOpacity>
                  </View>

                  {adminAccounts.filter((a) => a.role !== 'admin' && a.username?.toLowerCase() !== 'cricketmitraofficial@gmail.com').map((acc) => (
                    <View key={acc.id} style={[styles.roleOptionCard, { marginBottom: 8 }]}>
                      <Text style={styles.roleOptionTitle}>
                        {acc.name} ({String(acc.role || '').toUpperCase()})
                      </Text>
                      <Text style={styles.roleOptionSub}>
                        ID: {acc.username} • Status: {acc.status}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                        {(
                          [
                            { id: 'organizer', label: 'Organizer' },
                            { id: 'team_manager', label: 'Captain' },
                            { id: 'scorer', label: 'Scorer' },
                          ] as const
                        ).map((r) => {
                          const active = acc.role === r.id;
                          if (showScorerModal) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <TouchableOpacity
            onPress={() => setShowScorerModal(false)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1' }}
          >
            <Ionicons name="arrow-back" size={16} color="#102D24" />
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#102D24' }}>Back</Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 16, fontWeight: '900', color: '#102D24' }}>Create Scorer Account</Text>
          <View style={{ width: 60 }} />
        </View>
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' }}>
          <Text style={styles.toolSub}>Scorer Full Name *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter scorer full name"
            value={scorerName}
            onChangeText={setScorerName}
          />
          <Text style={styles.toolSub}>Scorer Email ID *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter scorer email address"
            value={scorerUsername}
            onChangeText={setScorerUsername}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <Text style={styles.toolSub}>Password *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Min 6 characters"
            value={scorerPassword}
            onChangeText={setScorerPassword}
            secureTextEntry
          />
          <Text style={styles.toolSub}>WhatsApp / Mobile</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter 10-digit mobile number"
            value={scorerPhone}
            onChangeText={setScorerPhone}
            keyboardType="phone-pad"
          />
          <Text style={styles.toolSub}>Assign Tournament *</Text>
          {adminTournaments.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {adminTournaments.slice(0, 12).map((t) => {
                  const active = scorerTournament === t.name;
                  return (
                    <TouchableOpacity
                      key={t.id}
                      onPress={() => setScorerTournament(t.name)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: active ? '#102D24' : '#CBD5E1',
                        backgroundColor: active ? '#102D24' : '#F8FAFC',
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: active ? '#FFFFFF' : '#334155' }}>
                        {t.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          )}
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 12, color: '#0F172A' }}
            placeholder="Select above or enter tournament name"
            value={scorerTournament}
            onChangeText={setScorerTournament}
          />
          <TouchableOpacity
            style={[styles.switchRoleBtn, { justifyContent: 'center', backgroundColor: '#16A36A' }]}
            disabled={creatingScorer}
            onPress={async () => {
              if (!scorerName.trim() || !scorerUsername.trim() || scorerPassword.trim().length < 6) {
                Alert.alert('Invalid Input', 'Enter scorer name, email ID, and min 6-char password.');
                return;
              }
              setCreatingScorer(true);
              const res = await createMobileScorerAccount({
                name: scorerName,
                username: scorerUsername,
                password: scorerPassword,
                phone: scorerPhone,
                tournamentName: scorerTournament,
              });
              setCreatingScorer(false);
              if (res.success) {
                Alert.alert('Scorer Created', `Login ID "${scorerUsername.trim().toLowerCase()}" created successfully!`);
                setScorerName('');
                setScorerUsername('');
                setScorerPassword('');
                setScorerPhone('');
                setShowScorerModal(false);
              } else {
                Alert.alert('Failed', res.error || 'Could not create scorer account.');
              }
            }}
          >
            <Text style={[styles.switchRoleBtnText, { flex: 0, color: '#FFFFFF' }]}>
              {creatingScorer ? 'Creating...' : 'Create Scorer Account'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  if (showMatchModal) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <TouchableOpacity
            onPress={() => setShowMatchModal(false)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1' }}
          >
            <Ionicons name="arrow-back" size={16} color="#102D24" />
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#102D24' }}>Back</Text>
          </TouchableOpacity>
          <Text style={{ fontSize: 16, fontWeight: '900', color: '#102D24' }}>Schedule New Match</Text>
          <View style={{ width: 60 }} />
        </View>
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E2E8F0' }}>
          {adminRegs.filter((r) => r.status === 'approved').length > 0 && (
            <View style={{ marginBottom: 10 }}>
              <Text style={styles.toolSub}>Tap Approved Teams (Quick Select)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 4 }}>
                {adminRegs
                  .filter((r) => r.status === 'approved')
                  .map((r) => (
                    <TouchableOpacity
                      key={r.id}
                      onPress={() => {
                        if (!matchTeamA) setMatchTeamA(r.team_name);
                        else if (!matchTeamB && r.team_name !== matchTeamA) setMatchTeamB(r.team_name);
                        else setMatchTeamA(r.team_name);
                      }}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 8,
                        backgroundColor:
                          matchTeamA === r.team_name || matchTeamB === r.team_name ? '#16A36A' : '#ECFDF5',
                        borderWidth: 1,
                        borderColor: '#16A36A',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '800',
                          color: matchTeamA === r.team_name || matchTeamB === r.team_name ? '#FFFFFF' : '#102D24',
                        }}
                      >
                        {r.team_name}
                      </Text>
                    </TouchableOpacity>
                  ))}
              </ScrollView>
            </View>
          )}
          <Text style={styles.toolSub}>Team A Name *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter Team A name"
            value={matchTeamA}
            onChangeText={setMatchTeamA}
          />
          <Text style={styles.toolSub}>Team B Name *</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter Team B name"
            value={matchTeamB}
            onChangeText={setMatchTeamB}
          />
          <Text style={styles.toolSub}>Ground / Venue</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter ground / venue"
            value={matchVenue}
            onChangeText={setMatchVenue}
          />
          <Text style={styles.toolSub}>Field Umpire(s) Name (Optional — No ID Needed)</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10, color: '#0F172A' }}
            placeholder="Enter umpire names"
            value={matchUmpires}
            onChangeText={setMatchUmpires}
          />
          <Text style={styles.toolSub}>Match Timing &amp; Lighting Mode</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {(['Day', 'Day-Night', 'Night', 'Multi-Day Daily'] as const).map((mode) => (
              <TouchableOpacity
                key={mode}
                onPress={() => setMatchTimingMode(mode)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 8,
                  backgroundColor: matchTimingMode === mode ? '#102D24' : '#E2E8F0',
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: matchTimingMode === mode ? '#FFFFFF' : '#334155' }}>
                  {mode}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.toolSub}>Match Time Slot</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {(['09:00 AM', '01:30 PM', '04:00 PM', '07:30 PM'] as const).map((slot) => (
              <TouchableOpacity
                key={slot}
                onPress={() => setMatchTimeSlot(slot)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 8,
                  backgroundColor: matchTimeSlot === slot ? '#16A36A' : '#E2E8F0',
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: matchTimeSlot === slot ? '#FFFFFF' : '#334155' }}>
                  {slot}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.toolSub}>Overs</Text>
          <TextInput
            style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 12, color: '#0F172A' }}
            value={matchOvers}
            onChangeText={setMatchOvers}
            keyboardType="number-pad"
          />
          <TouchableOpacity
            style={[styles.switchRoleBtn, { justifyContent: 'center', backgroundColor: '#16A36A' }]}
            disabled={creatingMatch}
            onPress={async () => {
              if (!matchTeamA.trim() || !matchTeamB.trim()) {
                Alert.alert('Missing Teams', 'Please enter both Team A and Team B names.');
                return;
              }
              setCreatingMatch(true);
              const ok = await createMobileMatchInSupabase({
                teamA: matchTeamA,
                teamB: matchTeamB,
                venue: matchVenue,
                overs: parseInt(matchOvers, 10) || 10,
                umpires: matchUmpires,
                scheduleMode: `${matchTimingMode} • ${matchTimeSlot}`,
              });
              setCreatingMatch(false);
              if (ok) {
                Alert.alert('Match Scheduled', `${matchTeamA.trim()} vs ${matchTeamB.trim()} added!`);
                setMatchTeamA('');
                setMatchTeamB('');
                setMatchUmpires('');
                setShowMatchModal(false);
              } else {
                Alert.alert('Failed', 'Could not schedule match. Please try again.');
              }
            }}
          >
            <Text style={[styles.switchRoleBtnText, { flex: 0, color: '#FFFFFF' }]}>
              {creatingMatch ? 'Scheduling...' : 'Create Match Fixture'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  return (
                            <TouchableOpacity
                              key={r.id}
                              style={{
                                paddingHorizontal: 8,
                                paddingVertical: 4,
                                borderRadius: 6,
                                backgroundColor: active ? '#102D24' : '#E2E8F0',
                              }}
                              onPress={async () => {
                                if (active) return;
                                const ok = await updateMobileAccountRole(acc.id, r.id);
                                if (ok) {
                                  Alert.alert('Role Updated', `${acc.name} is now ${r.label}.`);
                                  loadAdminData();
                                }
                              }}
                            >
                              <Text style={{ fontSize: 10, fontWeight: '800', color: active ? '#F4B942' : '#334155' }}>
                                {r.label}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                        <TouchableOpacity
                          style={{ backgroundColor: '#0369A1', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                          onPress={async () => {
                            await toggleMobileAccountStatus(
                              acc.id,
                              acc.status === 'active' ? 'disabled' : 'active'
                            );
                            loadAdminData();
                          }}
                        >
                          <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>
                            {acc.status === 'active' ? 'Disable' : 'Enable'}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={{ backgroundColor: '#DC2626', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                          onPress={async () => {
                            await deleteMobileManagedAccount(acc.id);
                            loadAdminData();
                          }}
                        >
                          <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Delete</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F7F5',
    padding: 16,
  },
  digitalCard: {
    backgroundColor: '#102D24',
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#F4B942',
    elevation: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  cardBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandTitle: {
    color: '#F4B942',
    fontWeight: '900',
    fontSize: 14,
  },
  verifiedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 4,
  },
  verifiedTagText: {
    color: '#166534',
    fontSize: 10,
    fontWeight: 'bold',
  },
  cardBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 14,
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F4B942',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarLetters: {
    fontSize: 20,
    fontWeight: '900',
    color: '#102D24',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  userRoleBadge: {
    color: '#F4B942',
    fontSize: 11,
    fontWeight: 'bold',
    marginTop: 2,
  },
  userIdText: {
    color: '#A7D4C3',
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
  userPhoneText: {
    color: '#FFFFFF',
    fontSize: 11,
    marginTop: 2,
  },
  userLocText: {
    color: '#A7D4C3',
    fontSize: 11,
    marginTop: 1,
  },
  qrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    padding: 10,
    gap: 10,
  },
  qrBox: {
    backgroundColor: '#FFFFFF',
    padding: 4,
    borderRadius: 8,
  },
  qrTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  qrSub: {
    fontSize: 10,
    color: '#A7D4C3',
    marginTop: 2,
    lineHeight: 14,
  },
  inaamCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
  },
  inaamLeft: {
    flex: 1,
  },
  inaamLabel: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  inaamAmount: {
    fontSize: 20,
    fontWeight: '900',
    color: '#B45309',
    marginTop: 2,
  },
  inaamSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
    elevation: 1,
  },
  sectionHeader: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#102D24',
    marginBottom: 4,
  },
  sectionDesc: {
    fontSize: 11,
    color: '#64748B',
    marginBottom: 12,
    lineHeight: 16,
  },
  switchRoleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  switchRoleBtnText: {
    flex: 1,
    fontSize: 12,
    fontWeight: 'bold',
    color: '#102D24',
  },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 12,
  },
  toolIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  toolTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  toolSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  settingLabel: {
    fontSize: 12,
    color: '#475569',
  },
  settingVal: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#102D24',
  },
  clearStorageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
    gap: 6,
  },
  clearStorageText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#DC2626',
  },
  appInfoBox: {
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  appInfoTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#102D24',
  },
  appInfoSub: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  modalContent: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingTop: 44,
    paddingHorizontal: 18,
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#102D24',
  },
  modalScroll: {
    marginTop: 14,
  },
  roleOptionCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  roleOptionCardActive: {
    borderColor: '#16A36A',
    backgroundColor: '#F0FDF4',
  },
  roleOptionTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  roleOptionTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#102D24',
  },
  roleOptionSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 3,
  },
});
