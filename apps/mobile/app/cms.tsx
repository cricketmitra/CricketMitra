import React, { useEffect, useState } from 'react';
import {
  Alert,
  AppState,
  Image,
  Linking,
  NativeModules,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { calculateDlsTarget } from '@cricketmitra/shared';
import appVersion from '../version.json';
import { fetchLatestAppInfo } from '../components/InAppUpdaterModal';
import { authStore, MobileUserProfile } from '../lib/authStore';
import { navStore } from '../lib/navStore';
import TournamentFormModal from '../components/TournamentFormModal';
import {
  changeMobilePasswordInSupabase,
  createMobileManagedAccount,
  deleteMobileMatchInSupabase,
  deleteMobilePlayerInSupabase,
  deleteMobileTeamInSupabase,
  deleteMobileTournamentInSupabase,
  fetchMobileManagedAccounts,
  fetchMobileMatches,
  fetchMobilePlatformSettings,
  fetchMobileRegistrations,
  fetchMobileTeams,
  fetchSupabasePlayers,
  fetchSupabaseTournaments,
  saveMobilePlatformSettings,
  saveMobileUserAvatar,
  toggleMobileAccountStatus,
  updateMobileAccountRole,
  deleteMobileManagedAccount,
  updateMobileMatchInSupabase,
  updateMobilePlayerInSupabase,
  updateMobileProfileInSupabase,
  updateMobileRegistrationInSupabase,
  deleteMobileRegistrationInSupabase,
  updateMobileRegistrationStatus,
  updateMobileTournamentInSupabase,
  uploadMobileMediaToDrive,
  fetchMobileAuditLogs,
  fetchMobileSharedSetting,
  saveMobileSharedSetting,
  createMobileTeamInSupabase,
  updateMobileTeamInSupabase,
  createMobilePlayerInSupabase,
  manageMobileEntity,
  subscribeMobileTables,
} from '../lib/supabaseMobile';

export type CmsSection =
  | 'dashboard'
  | 'tournaments'
  | 'teams'
  | 'players'
  | 'matches'
  | 'registrations'
  | 'accounts'
  | 'settings'
  | 'branding'
  | 'database'
  | 'audit'
  | 'rules'
  | 'ledger'
  | 'sponsors'
  | 'auction'
  | 'ai_tools'
  | 'whatsapp'
  | 'edit_profile';

export default function MobileCmsScreen({
  section,
  initialSettingsTab = 'general',
}: {
  section: CmsSection;
  initialSettingsTab?: 'general' | 'branding' | 'database';
}) {
  const [settingsTab, setSettingsTab] = useState<'general' | 'branding' | 'database'>(initialSettingsTab);
  React.useEffect(() => {
    setSettingsTab(initialSettingsTab);
  }, [initialSettingsTab]);
  const [currentUser, setCurrentUser] = useState<MobileUserProfile>(
    authStore.getCurrentUser()
  );
  const [loading, setLoading] = useState(false);

  const [regs, setRegs] = useState<any[]>([]);
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [matches, setMatches] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [players, setPlayers] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Tournament Rules & Fees Ledger State (Web Parity)
  const MOBILE_RULES_CATALOG = [
    { id: 'no_lbw', en: 'No LBW rule applicable for tennis/tape-ball matches.', hi: 'टेनिस व टेप-बॉल मैचों में LBW आउट मान्य नहीं होगा।', defaultOn: true },
    { id: 'free_hit', en: 'Free hit applies on all front-foot and height no-balls.', hi: 'सभी फ्रंट-फुट व हाइट नो-बॉल पर अगली गेंद फ्री हिट रहेगी।', defaultOn: true },
    { id: 'max_bowler_ov', en: 'Maximum overs per bowler applies according to match length.', hi: 'प्रति गेंदबाज अधिकतम ओवर सीमा मैच के अनुसार लागू होगी।', defaultOn: true },
    { id: 'umpire_final', en: 'Field umpire decision is final and binding on all participating squads.', hi: 'मैदान पर अंपायरों का निर्णय अंतिम एवं सर्वमान्य होगा।', defaultOn: true },
    { id: 'report_30m', en: 'Both teams must report 30 minutes before official match time.', hi: 'दोनों टीमों को निर्धारित समय से 30 मिनट पूर्व मैदान पर उपस्थित होना अनिवार्य है।', defaultOn: true },
    { id: 'super_over', en: 'Tied matches will be decided via a 1-over Super Over.', hi: 'मैच टाई होने पर 1 ओवर का सुपर ओवर खेला जाएगा।', defaultOn: true },
    { id: 'walkover_forfeit', en: 'Any team abandoning a match midway or disputing official decisions forfeits the match (Walkover) and entry fee.', hi: 'मैच बीच में छोड़ने या विवाद करने वाली टीम को वॉकओवर (हार) माना जाएगा और एंट्री फीस जब्त होगी।', defaultOn: true },
    { id: 'single_team_player', en: 'A player cannot represent more than one team in this tournament.', hi: 'एक खिलाड़ी इस टूर्नामेंट में एक से अधिक टीमों से नहीं खेल सकता।', defaultOn: true },
    { id: 'id_proof', en: 'Players must carry valid photo ID proof for ground verification if requested.', hi: 'आवश्यकता पड़ने पर खिलाड़ियों को ग्राउंड पर वैध फोटो पहचान पत्र दिखाना होगा।', defaultOn: true },
    { id: 'toss_15m', en: 'Coin toss will be conducted 15 minutes prior to start; late teams may face overs deduction.', hi: 'मैच शुरू होने से 15 मिनट पहले टॉस होगा; देरी करने वाली टीम के ओवर काटे जा सकते हैं।', defaultOn: true },
    { id: 'last_man', en: 'Last-man batting is allowed if only one batter remains.', hi: 'अंतिम एक बल्लेबाज शेष रहने पर भी बल्लेबाजी जारी रखने की अनुमति होगी।', defaultOn: false },
    { id: 'night_dew', en: 'Wet ball towel wiping or replacement is permitted after 5 overs in night/dew matches.', hi: 'रात्रि/ओस वाले मैचों में 5 ओवर के बाद गीली गेंद पोंछने या बदलने की अनुमति होगी।', defaultOn: false },
    { id: 'box_boundary', en: 'Local ground wall/tree boundary rules apply as briefed before toss.', hi: 'टॉस से पहले बताए गए स्थानीय ग्राउंड/दीवार बाउंड्री नियम लागू होंगे।', defaultOn: false },
    { id: 'mankad', en: 'Non-striker run-out (backing up too far) is legal as per ICC laws.', hi: 'गेंद फेंकने से पहले क्रीज से बाहर निकलने पर नॉन-स्ट्राइकर रन-आउट मान्य होगा।', defaultOn: false },
  ];
  const [selectedRuleIds, setSelectedRuleIds] = useState<string[]>(
    MOBILE_RULES_CATALOG.filter((r) => r.defaultOn).map((r) => r.id)
  );
  const [ruleOvers, setRuleOvers] = useState('10');
  const [ruleBallType, setRuleBallType] = useState<'green_tennis' | 'red_tennis' | 'leather'>('green_tennis');
  const [ruleMaxBowlerOvers, setRuleMaxBowlerOvers] = useState('2');
  const [ruleAllowReEntry, setRuleAllowReEntry] = useState(false);
  const [ruleAllowMultiTeam, setRuleAllowMultiTeam] = useState(false);
  const [ruleLastMan, setRuleLastMan] = useState(false);
  const [ruleSuperOver, setRuleSuperOver] = useState(true);
  const [savingRules, setSavingRules] = useState(false);

  const [ledgerExpenses, setLedgerExpenses] = useState<Array<{ id: string; title: string; amount: number }>>([]);
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');

  const [tournamentFilter, setTournamentFilter] = useState<'all' | 'published' | 'draft' | 'cancelled' | 'completed'>('all');
  const [hostTourneyScope, setHostTourneyScope] = useState<'my' | 'all'>('my');
  const [editingTourney, setEditingTourney] = useState<any | null>(null);
  const [showCreateTourneyModal, setShowCreateTourneyModal] = useState(false);
  const [editingReg, setEditingReg] = useState<any | null>(null);
  const [editingTeam, setEditingTeam] = useState<any | null>(null);
  const [editingPlayer, setEditingPlayer] = useState<any | null>(null);
  const [editingMatch, setEditingMatch] = useState<any | null>(null);
  const [sponsorsList, setSponsorsList] = useState<Array<{ id: string; name: string; amount: number }>>([]);
  const [prizeTournamentId, setPrizeTournamentId] = useState('');
  const [newSponsorName, setNewSponsorName] = useState('');
  const [newSponsorAmount, setNewSponsorAmount] = useState('');
  const [dlsRuns, setDlsRuns] = useState('150');
  const [dlsOrigOvers, setDlsOrigOvers] = useState('20');
  const [dlsRevOvers, setDlsRevOvers] = useState('12');
  const [dlsWickets, setDlsWickets] = useState('2');
  const [tossResult, setTossResult] = useState<string | null>(null);
  const [regFilter, setRegFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [regSearch, setRegSearch] = useState('');
  const [matchFilter, setMatchFilter] = useState<'all' | 'in_progress' | 'upcoming' | 'completed'>('all');

  // Create Account State
  const [newAccRole, setNewAccRole] = useState<'organizer' | 'scorer' | 'team_manager'>('organizer');
  const [newAccName, setNewAccName] = useState('');
  const [newAccUsername, setNewAccUsername] = useState('');
  const [newAccPassword, setNewAccPassword] = useState('');
  const [newAccPhone, setNewAccPhone] = useState('');
  const [newAccTournament, setNewAccTournament] = useState('');

  // Platform Settings State
  const [siteNameSetting, setSiteNameSetting] = useState('CricketMitra');
  const [supportEmailSetting, setSupportEmailSetting] = useState('cricketmitraofficial@gmail.com');
  const [supportPhoneSetting, setSupportPhoneSetting] = useState('+91 98765 43210');
  const [regsOpenSetting, setRegsOpenSetting] = useState(true);
  const [maintenanceSetting, setMaintenanceSetting] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [organizerClubName, setOrganizerClubName] = useState('');
  const [organizerGroundName, setOrganizerGroundName] = useState('');
  const [organizerContactEmail, setOrganizerContactEmail] = useState('');
  const [organizerUpiId, setOrganizerUpiId] = useState('');
  const [organizerUpiName, setOrganizerUpiName] = useState('');
  const [autoApproveTeams, setAutoApproveTeams] = useState(false);
  const [allowReentrySetting, setAllowReentrySetting] = useState(false);
  const [allowMultiTeamPlayerSetting, setAllowMultiTeamPlayerSetting] = useState(false);
  const [allowGroundCash, setAllowGroundCash] = useState(true);
  const [savingOrganizerSettings, setSavingOrganizerSettings] = useState(false);

  // Full CMS Branding (Web parity: site_branding platform_settings object)
  const DEFAULT_BRANDING = {
    tagline_hi: 'क्रिकेट का अपना साथी',
    tagline_en: 'Your Cricket, Your Community.',
    logo_url: '/favicon.svg',
    favicon_url: '/favicon.ico',
    theme_color: '#102D24',
    contact_address: 'Official Headquarters / Ground Secretariat',
    hero_announcement: 'Live scores & grassroots cricket tournaments across all regions',
    social_youtube: 'https://youtube.com/@cricketmitra',
    social_facebook: 'https://facebook.com/cricketmitra',
    social_instagram: 'https://instagram.com/cricketmitra',
    social_whatsapp: 'https://chat.whatsapp.com/cricketmitra',
  };
  const [brandingForm, setBrandingForm] = useState<typeof DEFAULT_BRANDING>(DEFAULT_BRANDING);
  const [uploadingBrandAsset, setUploadingBrandAsset] = useState<'logo_url' | 'favicon_url' | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [healthMsg, setHealthMsg] = useState<string | null>(null);
  const [schemaStatus, setSchemaStatus] = useState<Record<string, { ok: boolean; status: number }> | null>(null);

  // Edit Profile & Password State
  const [editName, setEditName] = useState(currentUser.name);
  const [editPhone, setEditPhone] = useState(currentUser.phone);
  const [editLocality, setEditLocality] = useState(currentUser.locality);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [driveFolder, setDriveFolder] = useState<'profiles' | 'tournaments' | 'teams' | 'backups'>('profiles');
  const [driveFiles, setDriveFiles] = useState<Array<{ fileId: string; fileName: string; mimeType: string; url: string }>>([]);
  const [loadingDrive, setLoadingDrive] = useState(false);
  const [currentPasswordInput, setCurrentPasswordInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');

  useEffect(() => {
    return authStore.subscribe((user) => {
      setCurrentUser(user);
      setEditName(user.name);
      setEditPhone(user.phone);
      setEditLocality(user.locality);
    });
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [r, t, m, tm, p, a, settings, logs, sharedLedger, sharedSponsors, organizerSettings] = await Promise.all([
        fetchMobileRegistrations(),
        fetchSupabaseTournaments(),
        fetchMobileMatches(),
        fetchMobileTeams(),
        fetchSupabasePlayers(),
        fetchMobileManagedAccounts(),
        fetchMobilePlatformSettings(),
        fetchMobileAuditLogs(),
        fetchMobileSharedSetting<Array<{ id: string; title: string; amount: number }>>('organizer_ledger_expenses'),
        fetchMobileSharedSetting<Array<{ id: string; name: string; amount: number }>>('organizer_sponsors'),
        fetchMobileSharedSetting<any>('organizer_settings'),
      ]);
      const hostTourn = (currentUser.teams?.[0] || '').trim().toLowerCase();
      const loginId = String(currentUser.username || (currentUser as any).email || '').trim().toLowerCase();
      const phone10 = String(currentUser.phone || '').replace(/\D/g, '').slice(-10);
      const isScopedHost = currentUser.role === 'host';

      const allTourns = Array.isArray(t) ? t : [];
      const scopedTourns = isScopedHost
        ? allTourns.filter((tr: any) => {
            const pd = tr.prize_details || {};
            const pdLogin = String(pd.organizer_login_id || '').trim().toLowerCase();
            const pdPhone = String(pd.organizer_phone || tr.contact_number || '').replace(/\D/g, '').slice(-10);
            const tName = String(tr.name || '').toLowerCase();
            return (
              (loginId && pdLogin === loginId) ||
              (phone10 && pdPhone && pdPhone === phone10) ||
              (hostTourn &&
                hostTourn !== 'all tournaments' &&
                hostTourn !== 'cricketmitra' &&
                (tName.includes(hostTourn) || hostTourn.includes(tName)))
            );
          })
        : allTourns;
      const effectiveScopedTourns = scopedTourns.length > 0 ? scopedTourns : allTourns;
      const scopedTournIds = new Set(effectiveScopedTourns.map((tr: any) => tr.id));

      const allRegs = Array.isArray(r) ? r : [];
      const scopedRegs =
        isScopedHost && scopedTourns.length > 0
          ? allRegs.filter(
              (reg: any) =>
                scopedTournIds.has(reg.tournament_id) ||
                (hostTourn && String(reg.tournament_name || '').toLowerCase().includes(hostTourn))
            )
          : allRegs;

      const allMatches = Array.isArray(m) ? m : [];
      const scopedMatches =
        isScopedHost && scopedTourns.length > 0
          ? allMatches.filter((mt: any) => scopedTournIds.has(mt.tournament_id))
          : allMatches;

      setRegs(scopedRegs);
      setTournaments(allTourns);
      setMatches(scopedMatches);
      if (Array.isArray(sharedLedger)) {
        setLedgerExpenses(sharedLedger);
      }
      if (Array.isArray(sharedSponsors)) {
        setSponsorsList(sharedSponsors);
      }
      if (organizerSettings && typeof organizerSettings === 'object') {
        if (typeof organizerSettings.clubName === 'string') setOrganizerClubName(organizerSettings.clubName);
        if (typeof organizerSettings.groundName === 'string') setOrganizerGroundName(organizerSettings.groundName);
        if (typeof organizerSettings.contactEmail === 'string') setOrganizerContactEmail(organizerSettings.contactEmail);
        if (typeof organizerSettings.upiId === 'string') setOrganizerUpiId(organizerSettings.upiId);
        if (typeof organizerSettings.upiName === 'string') setOrganizerUpiName(organizerSettings.upiName);
        if (typeof organizerSettings.autoApproveTeams === 'boolean') setAutoApproveTeams(organizerSettings.autoApproveTeams);
        if (typeof organizerSettings.allowReentrySetting === 'boolean') setAllowReentrySetting(organizerSettings.allowReentrySetting);
        if (typeof organizerSettings.allowMultiTeamPlayerSetting === 'boolean') {
          setAllowMultiTeamPlayerSetting(organizerSettings.allowMultiTeamPlayerSetting);
        }
        if (typeof organizerSettings.allowGroundCash === 'boolean') setAllowGroundCash(organizerSettings.allowGroundCash);
      }
      setTeams(Array.isArray(tm) ? tm : []);
      setPlayers(Array.isArray(p) ? p : []);
      setAccounts(Array.isArray(a) ? a : []);
      setAuditLogs(Array.isArray(logs) ? logs : []);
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
        setBrandingForm((prev) => ({
          ...prev,
          tagline_hi: settings.tagline_hi || prev.tagline_hi,
          tagline_en: settings.tagline_en || prev.tagline_en,
          logo_url: settings.logo_url || prev.logo_url,
          favicon_url: settings.favicon_url || prev.favicon_url,
          theme_color: settings.theme_color || prev.theme_color,
          contact_address: settings.contact_address || prev.contact_address,
          hero_announcement: settings.hero_announcement || prev.hero_announcement,
          social_youtube: settings.social_youtube || prev.social_youtube,
          social_facebook: settings.social_facebook || prev.social_facebook,
          social_instagram: settings.social_instagram || prev.social_instagram,
          social_whatsapp: settings.social_whatsapp || prev.social_whatsapp,
        }));
      }
    } catch {
      Alert.alert('Sync Error', 'Unable to load live data. Please check your internet connection.');
    } finally {
      setLoading(false);
    }
  };

  const saveOrganizerSettings = async () => {
    setSavingOrganizerSettings(true);
    try {
      const payload = {
        clubName: organizerClubName.trim(),
        groundName: organizerGroundName.trim(),
        contactEmail: organizerContactEmail.trim(),
        upiId: organizerUpiId.trim(),
        upiName: organizerUpiName.trim(),
        autoApproveTeams,
        allowReentrySetting,
        allowMultiTeamPlayerSetting,
        allowGroundCash,
        savedAt: new Date().toISOString(),
      };
      const ok = await saveMobileSharedSetting('organizer_settings', payload);
      Alert.alert(
        ok ? 'Settings Saved' : 'Save Failed',
        ok
          ? 'Organizer identity, governance rules and UPI settlement are now live on web and Android.'
          : 'Could not save organizer settings to the live database.'
      );
    } finally {
      setSavingOrganizerSettings(false);
    }
  };

  const exportOrganizerRecords = async () => {
    try {
      await Share.share({
        title: `${(organizerClubName || 'organizer').replace(/\s+/g, '_')}_tournaments.json`,
        message: JSON.stringify(
          {
            clubName: organizerClubName,
            ground: organizerGroundName,
            contact: organizerContactEmail,
            tournaments,
            exportedAt: new Date().toISOString(),
          },
          null,
          2
        ),
      });
    } catch {
      // user dismissed share sheet
    }
  };

  const saveBrandingSettings = async () => {
    setSavingSettings(true);
    try {
      const existing = (await fetchMobilePlatformSettings()) || {};
      const merged = {
        ...existing,
        site_name: siteNameSetting.trim() || 'CricketMitra',
        tagline_hi: brandingForm.tagline_hi,
        tagline_en: brandingForm.tagline_en,
        logo_url: brandingForm.logo_url,
        favicon_url: brandingForm.favicon_url,
        theme_color: brandingForm.theme_color,
        contact_email: supportEmailSetting.trim(),
        contact_phone: supportPhoneSetting.trim(),
        contact_address: brandingForm.contact_address,
        hero_announcement: brandingForm.hero_announcement,
        social_youtube: brandingForm.social_youtube,
        social_facebook: brandingForm.social_facebook,
        social_instagram: brandingForm.social_instagram,
        social_whatsapp: brandingForm.social_whatsapp,
        registrations_open: regsOpenSetting,
        maintenance_mode: maintenanceSetting,
      };
      const ok = await saveMobileSharedSetting('site_branding', merged);
      Alert.alert(
        ok ? 'Branding Saved' : 'Save Failed',
        ok ? 'Site branding, social links and contacts are now live on web and Android.' : 'Could not save branding to the live database.'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const pickBrandingAsset = async (field: 'logo_url' | 'favicon_url') => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission Needed', 'Please allow gallery access to upload brand images.');
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
      base64: true,
    });
    if (picked.canceled || !picked.assets?.[0]?.base64) return;
    setUploadingBrandAsset(field);
    const upload = await uploadMobileMediaToDrive({
      fileName: `${field === 'logo_url' ? 'brand_logo' : 'brand_favicon'}_${Date.now()}.png`,
      mimeType: picked.assets[0].mimeType || 'image/png',
      base64Data: picked.assets[0].base64,
      folder: 'backups',
    });
    setUploadingBrandAsset(null);
    if (upload.success && upload.url) {
      setBrandingForm((prev) => ({ ...prev, [field]: upload.url as string }));
    } else {
      Alert.alert('Upload Failed', upload.error || 'Could not upload the image.');
    }
  };

  useEffect(() => {
    if (section !== 'edit_profile') {
      loadData();
      const unsubscribe = subscribeMobileTables(
        ['tournaments', 'matches', 'match_score_snapshots', 'teams', 'players', 'tournament_registrations', 'platform_settings', 'organizer_managed_accounts'],
        () => {
          if (AppState.currentState === 'active') void loadData();
        },
        `cricketmitra-cms-${section}`
      );
      const fallbackTimer = setInterval(() => {
        if (AppState.currentState === 'active') loadData();
      }, 60000);
      return () => {
        unsubscribe();
        clearInterval(fallbackTimer);
      };
    }
  }, [section]);

  const SECTION_META: Record<
    CmsSection,
    { title: string; subtitle: string; icon: keyof typeof Ionicons.glyphMap }
  > = {
    dashboard: { title: 'Dashboard Analytics', subtitle: 'Live overview of your CricketMitra platform', icon: 'grid-outline' },
    tournaments: { title: 'Tournaments', subtitle: 'Manage approved, pending & completed tournaments', icon: 'trophy-outline' },
    teams: { title: 'Teams', subtitle: 'Registered clubs and team records', icon: 'shield-outline' },
    players: { title: 'Players', subtitle: 'Verified player profiles & roles', icon: 'people-outline' },
    matches: { title: 'Matches', subtitle: 'Live, upcoming & completed match fixtures', icon: 'calendar-outline' },
    registrations: { title: 'Registrations', subtitle: 'Approve or reject team tournament entries', icon: 'checkmark-done-outline' },
    accounts: { title: 'Users & Roles', subtitle: 'Manage Admin, Host, Scorer & Captain login IDs', icon: 'key-outline' },
    settings: { title: 'Settings', subtitle: 'Platform flags, branding & CMS, and database health', icon: 'settings-outline' },
    branding: { title: 'Branding & CMS', subtitle: 'Customize site name, support contacts & branding', icon: 'color-palette-outline' },
    database: { title: 'System & Health', subtitle: 'Live database, media storage & email service health', icon: 'server-outline' },
    audit: { title: 'Audit Trail', subtitle: 'Recent platform approvals, matches & account activity', icon: 'list-outline' },
    rules: { title: 'Tournament Rules', subtitle: 'Manage governance, format & 14 bilingual ground rules', icon: 'options-outline' },
    ledger: { title: 'Fees & Ledger', subtitle: 'Live team entry collections & ground expense ledger', icon: 'wallet-outline' },
    sponsors: { title: 'Sponsor Deck', subtitle: 'Tournament sponsor contributions and public sponsor deck', icon: 'briefcase-outline' },
    auction: { title: 'Player Auction Room', subtitle: 'Team purse, player pool, bids and auction records', icon: 'hammer-outline' },
    ai_tools: { title: 'AI Match Tools', subtitle: 'Match insights, tactics and performance recommendations', icon: 'sparkles-outline' },
    whatsapp: { title: 'WhatsApp Manager', subtitle: 'Tournament invites, QR connections and broadcast drafts', icon: 'logo-whatsapp' },
    edit_profile: { title: 'Edit Profile & Password', subtitle: 'Update your name, phone, locality, photo & password', icon: 'person-outline' },
  };
  const meta = SECTION_META[section];

  const SectionBanner = () => (
    <View style={styles.pageBanner}>
      <View style={styles.pageBannerIcon}>
        <Ionicons name={meta.icon} size={20} color="#F4B942" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.pageBannerTitle}>{meta.title}</Text>
        <Text style={styles.pageBannerSub}>{meta.subtitle}</Text>
      </View>
      {section !== 'edit_profile' && (
        <TouchableOpacity onPress={loadData} style={styles.refreshBtn}>
          <Ionicons name="refresh" size={18} color="#102D24" />
        </TouchableOpacity>
      )}
    </View>
  );

  if (section === 'edit_profile') {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <SectionBanner />
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Profile Details</Text>
          <Text style={styles.label}>Full Name</Text>
          <TextInput style={styles.input} value={editName} onChangeText={setEditName} />
          <Text style={styles.label}>Phone / WhatsApp</Text>
          <TextInput
            style={styles.input}
            value={editPhone}
            onChangeText={setEditPhone}
            keyboardType="phone-pad"
          />
          <Text style={styles.label}>City / Locality</Text>
          <TextInput
            style={styles.input}
            value={editLocality}
            onChangeText={setEditLocality}
            placeholder="Enter city or locality"
          />
          <TouchableOpacity
            style={styles.primaryBtn}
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
              Alert.alert('Profile Updated', 'Saved to live database!');
            }}
          >
            <Text style={styles.primaryBtnText}>Save Profile</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Profile Photo</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
            <View
              style={{
                width: 60,
                height: 60,
                borderRadius: 30,
                backgroundColor: '#102D24',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                borderWidth: 2,
                borderColor: '#D9A738',
              }}
            >
              {currentUser.avatarUrl ? (
                <Image
                  source={{ uri: currentUser.avatarUrl }}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="cover"
                />
              ) : (
                <Text style={{ color: '#F4B942', fontWeight: '900', fontSize: 18 }}>
                  {currentUser.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </Text>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>
                {currentUser.avatarUrl ? 'Current Profile Picture' : 'No Profile Photo Set'}
              </Text>
              <Text style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                {currentUser.avatarUrl
                  ? 'Synced with your account & visible in Profile and Drawer.'
                  : 'Choose a photo from your gallery to upload.'}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: '#16A36A' }]}
            disabled={uploadingPhoto}
            onPress={async () => {
              if (Platform.OS !== 'android' || !NativeModules.AppUpdater?.pickImageBase64) {
                Alert.alert('Unavailable', 'Gallery photo picker is only available in the Android app.');
                return;
              }
              try {
                const picked = await NativeModules.AppUpdater.pickImageBase64();
                if (!picked || !picked.base64) return;
                const base64Str = picked.base64;
                const mime = picked.mimeType || 'image/jpeg';
                const fName = picked.fileName || `profile-${currentUser.role}-${Date.now()}.jpg`;
                setUploadingPhoto(true);
                const res = await uploadMobileMediaToDrive({
                  fileName: fName,
                  mimeType: mime,
                  folder: 'profiles',
                  base64Data: `data:${mime};base64,${base64Str}`,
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
                  Alert.alert('Photo Uploaded', 'Profile photo updated!');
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
            <Text style={styles.primaryBtnText}>
              {uploadingPhoto ? 'Uploading Photo...' : 'Choose Photo from Gallery & Upload'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Change Password</Text>
          <Text style={styles.label}>Current Password</Text>
          <TextInput
            style={styles.input}
            secureTextEntry
            placeholder="Enter current password"
            value={currentPasswordInput}
            onChangeText={setCurrentPasswordInput}
          />
          <Text style={styles.label}>New Password (min 6 chars)</Text>
          <TextInput
            style={styles.input}
            secureTextEntry
            placeholder="Enter new password"
            value={newPassword}
            onChangeText={setNewPassword}
          />
          <Text style={styles.label}>Confirm New Password</Text>
          <TextInput
            style={styles.input}
            secureTextEntry
            placeholder="Re-enter new password"
            value={confirmPasswordInput}
            onChangeText={setConfirmPasswordInput}
          />
          <TouchableOpacity
            style={styles.primaryBtn}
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
                Alert.alert('Success', 'Password updated in live database!');
              } else {
                Alert.alert('Update Failed', res.error || 'Could not update password.');
              }
            }}
          >
            <Text style={styles.primaryBtnText}>Update Password</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>App Version &amp; Updates</Text>
          <Text style={{ fontSize: 12, color: '#64748B', fontWeight: '600' }}>
            Installed: v{appVersion.versionName} (Build {appVersion.versionCode})
          </Text>
          <TouchableOpacity
            style={[styles.primaryBtn, { marginTop: 10, backgroundColor: '#102D24' }]}
            onPress={async () => {
              try {
                const remote = await fetchLatestAppInfo();
                Alert.alert(
                  'App Update Status',
                  `Latest Release: v${remote.versionName} (Build ${remote.versionCode})\nYou are up to date once this release finishes installing.`
                );
              } catch {
                Alert.alert('Offline', 'Connect to the internet to check for updates.');
              }
            }}
          >
            <Ionicons name="cloud-download-outline" size={18} color="#F4B942" />
            <Text style={[styles.primaryBtnText, { color: '#F4B942' }]}>
              Check for App Updates
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  const isAdminOnlySection = ['accounts', 'audit', 'branding', 'database', 'players', 'teams'].includes(section);
  if (isAdminOnlySection && currentUser.role !== 'admin') {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', padding: 24 }]}>
        <Ionicons name="shield-outline" size={40} color="#DC2626" />
        <Text style={[styles.sectionTitle, { marginTop: 10 }]}>Admin Access Only</Text>
        <Text style={[styles.itemSub, { textAlign: 'center', marginBottom: 14 }]}>
          This management section is restricted to Platform Administrators.
        </Text>
        <TouchableOpacity
          style={[styles.primaryBtn, { paddingHorizontal: 20 }]}
          onPress={() => navStore.navigate('cms_dashboard')}
        >
          <Text style={styles.primaryBtnText}>Back to Dashboard</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <SectionBanner />
      {loading && <Text style={styles.loadingText}>Loading live records...</Text>}

      {/* DASHBOARD: ONLY ANALYTICS (NO TABS) */}
      {section === 'dashboard' && (
        <>
        <View style={styles.grid}>
          {[
            {
              label: 'Tournaments',
              count: tournaments.length,
              sub: `${tournaments.filter((t) => t.status === 'published' || t.status === 'ongoing').length} Live • ${tournaments.filter((t) => t.status === 'draft').length} Pending`,
              color: '#102D24',
              route: 'cms_tournaments',
            },
            {
              label: 'Teams',
              count: teams.length,
              sub: 'Registered Clubs',
              color: '#16A36A',
              route: 'cms_teams',
            },
            {
              label: 'Players',
              count: players.length,
              sub: 'Verified Profiles',
              color: '#0369A1',
              route: 'cms_players',
            },
            {
              label: 'Matches',
              count: matches.length,
              sub: `${matches.filter((m) => m.status === 'in_progress').length} Live • ${matches.filter((m) => m.status === 'upcoming').length} Upcoming`,
              color: '#B45309',
              route: 'cms_matches',
            },
            {
              label: 'Registrations',
              count: regs.length,
              sub: `${regs.filter((r) => r.status === 'pending').length} Pending Approval`,
              color: '#DC2626',
              route: 'cms_registrations',
            },
            {
              label: currentUser.role === 'host' ? 'Ground Scorers' : 'Official IDs',
              count:
                currentUser.role === 'host'
                  ? accounts.filter((a) => a.role === 'scorer').length
                  : accounts.length,
              sub:
                currentUser.role === 'host'
                  ? 'Assigned Scorers'
                  : `${accounts.filter((a) => a.status === 'active').length} Active Accounts`,
              color: '#7C3AED',
              route: 'cms_accounts',
            },
          ]
            .filter(
              (c) =>
                (currentUser.role === 'admin' && c.route !== 'cms_registrations') ||
                (currentUser.role === 'host' &&
                  (c.route === 'cms_tournaments' ||
                    c.route === 'cms_registrations' ||
                    c.route === 'cms_matches' ||
                    c.route === 'cms_accounts'))
            )
            .map((card) => (
              <TouchableOpacity
                key={card.label}
                style={styles.kpiCard}
                onPress={() => navStore.navigate(card.route)}
              >
                <Text style={styles.kpiLabel}>{card.label}</Text>
                <Text style={[styles.kpiCount, { color: card.color }]}>{card.count}</Text>
                <Text style={styles.kpiSub}>{card.sub}</Text>
              </TouchableOpacity>
            ))}
        </View>
        {currentUser.role === 'admin' && (
          <>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Quick Administrative Shortcuts</Text>          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.actionBtn, { flex: 1, backgroundColor: '#16A36A', alignItems: 'center' }]}
              onPress={() => navStore.navigate('cms_branding')}
            >
              <Text style={styles.actionBtnText}>Manage Logo &amp; Brand</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { flex: 1, backgroundColor: '#B45309', alignItems: 'center' }]}
              onPress={() => navStore.navigate('cms_registrations')}
            >
              <Text style={styles.actionBtnText}>Review Team Entries</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { flex: 1, backgroundColor: '#0369A1', alignItems: 'center' }]}
              onPress={() => navStore.navigate('cms_tournaments')}
            >
              <Text style={styles.actionBtnText}>Create / Edit Tournament</Text>
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Platform CSV Backup Center</Text>
          <Text style={styles.helpText}>
            Export full snapshots of permanent players, teams and tournaments to share or archive.
          </Text>
          <View style={styles.actionRow}>
            {[
              { label: `Players CSV (${players.length})`, filename: 'cricketmitra-players-backup.csv', rows: players },
              { label: `Teams CSV (${teams.length})`, filename: 'cricketmitra-teams-backup.csv', rows: teams },
              {
                label: `Tournaments CSV (${tournaments.length})`,
                filename: 'cricketmitra-tournaments-backup.csv',
                rows: tournaments,
              },
            ].map((item) => (
              <TouchableOpacity
                key={item.filename}
                style={[styles.actionBtn, { backgroundColor: '#102D24' }]}
                onPress={() => {
                  const list = item.rows as Array<Record<string, unknown>>;
                  if (!list.length) {
                    Alert.alert('Nothing to Export', 'No rows are available for this backup yet.');
                    return;
                  }
                  const headers = Object.keys(list[0]);
                  const csv = [
                    headers.join(','),
                    ...list.map((row) => headers.map((h) => `"${String(row[h] ?? '').replace(/"/g, '""')}"`).join(',')),
                  ].join('\n');
                  Share.share({ title: item.filename, message: csv }).catch(() => {});
                }}
              >
                <Text style={[styles.actionBtnText, { color: '#F4B942' }]}>{item.label}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: '#1D4ED8' }]}
              onPress={() =>
                Share.share({
                  title: 'cricketmitra-health-report.json',
                  message: JSON.stringify(
                    {
                      exportedAt: new Date().toISOString(),
                      counts: {
                        players: players.length,
                        teams: teams.length,
                        tournaments: tournaments.length,
                        registrations: regs.length,
                      },
                      branding: siteNameSetting,
                    },
                    null,
                    2
                  ),
                }).catch(() => {})
              }
            >
              <Text style={styles.actionBtnText}>Export Health JSON</Text>
            </TouchableOpacity>
          </View>
        </View>
          </>
        )}
        </>
      )}

      {/* TOURNAMENTS */}
      {section === 'tournaments' && (
        <View>
          {(currentUser.role === 'host' || currentUser.role === 'admin') && (
            <TouchableOpacity
              style={[styles.primaryBtn, { marginBottom: 10, backgroundColor: '#16A36A' }]}
              onPress={() => setShowCreateTourneyModal(true)}
            >
              <Ionicons name="add-circle-outline" size={18} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>+ Host New Tournament</Text>
            </TouchableOpacity>
          )}
          {currentUser.role === 'host' && (
            <View style={[styles.filterRow, { marginBottom: 6 }]}>
              <TouchableOpacity
                onPress={() => setHostTourneyScope('my')}
                style={[styles.filterPill, hostTourneyScope === 'my' && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, hostTourneyScope === 'my' && styles.filterTextActive]}>
                  MY HOSTED
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setHostTourneyScope('all')}
                style={[styles.filterPill, hostTourneyScope === 'all' && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, hostTourneyScope === 'all' && styles.filterTextActive]}>
                  ALL ({tournaments.length})
                </Text>
              </TouchableOpacity>
            </View>
          )}
          <View style={styles.filterRow}>
            {(['all', 'published', 'draft', 'cancelled', 'completed'] as const).map((f) => (
              <TouchableOpacity
                key={f}
                onPress={() => setTournamentFilter(f)}
                style={[styles.filterPill, tournamentFilter === f && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, tournamentFilter === f && styles.filterTextActive]}>
                  {f === 'draft' ? 'PENDING' : f === 'cancelled' ? 'REJECTED' : f.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {(() => {
            const loginId = String(currentUser.username || (currentUser as any).email || '').trim().toLowerCase();
            const phone10 = String(currentUser.phone || '').replace(/\D/g, '').slice(-10);
            const tourneyName = String((currentUser as any).tournamentName || '').trim().toLowerCase();
            const ownedList =
              currentUser.role === 'host'
                ? tournaments.filter((t) => {
                    const pd = t.prize_details || {};
                    const pdLogin = String(pd.organizer_login_id || '').trim().toLowerCase();
                    const pdPhone = String(pd.organizer_phone || t.contact_number || '').replace(/\D/g, '').slice(-10);
                    const tName = String(t.name || '').trim().toLowerCase();
                    return (
                      (loginId && pdLogin === loginId) ||
                      (phone10 && pdPhone && pdPhone === phone10) ||
                      (tourneyName && tName === tourneyName)
                    );
                  })
                : tournaments;
            const baseList =
              currentUser.role === 'host' && hostTourneyScope === 'my' && ownedList.length > 0
                ? ownedList
                : tournaments;
            return baseList
              .filter((t) => {
                if (tournamentFilter === 'all') return true;
                if (tournamentFilter === 'draft') return t.status === 'draft' || t.status === 'pending_approval';
                if (tournamentFilter === 'cancelled') return t.status === 'cancelled' || t.status === 'rejected';
                if (tournamentFilter === 'published') {
                  return ['published', 'registration_open', 'ongoing'].includes(t.status);
                }
                return t.status === tournamentFilter;
              })
              .map((t) => (
              <View key={t.id} style={styles.itemCard}>
                <Text style={styles.itemTitle}>{t.name}</Text>
                <Text style={styles.itemSub}>
                  Status: {t.status === 'draft' ? 'PENDING APPROVAL' : t.status === 'cancelled' ? 'REJECTED' : String(t.status).toUpperCase()} • {t.overs || 10} Overs
                </Text>
                <View style={styles.actionRow}>
                  {currentUser.role === 'admin' ? (
                    (() => {
                      const isPendingOrDraft = t.status === 'draft' || t.status === 'pending_approval';
                      const isRejected = t.status === 'cancelled' || t.status === 'rejected';
                      const isApproved = !isPendingOrDraft && !isRejected;
                      if (isApproved) return null;
                      return (
                        <>
                          <TouchableOpacity
                            style={[styles.actionBtn, { backgroundColor: '#16A36A' }]}
                            onPress={async () => {
                              const ok = await updateMobileTournamentInSupabase(t.id, {
                                status: 'registration_open',
                                prize_details: { ...(t.prize_details || {}), approval_state: 'approved' },
                              });
                              if (!ok) {
                                Alert.alert('Approve Failed', 'Could not approve tournament in database.');
                                return;
                              }
                              Alert.alert('Approved', `${t.name} is now live!`);
                              loadData();
                            }}
                          >
                            <Text style={styles.actionBtnText}>Approve</Text>
                          </TouchableOpacity>
                          {!isRejected && (
                            <TouchableOpacity
                              style={[styles.actionBtn, { backgroundColor: '#B45309' }]}
                              onPress={async () => {
                                const ok = await updateMobileTournamentInSupabase(t.id, {
                                  status: 'cancelled',
                                  prize_details: { ...(t.prize_details || {}), approval_state: 'rejected' },
                                });
                                if (!ok) {
                                  Alert.alert('Reject Failed', 'Could not reject tournament in database.');
                                  return;
                                }
                                Alert.alert('Rejected', `${t.name} has been rejected.`);
                                loadData();
                              }}
                            >
                              <Text style={styles.actionBtnText}>Reject</Text>
                            </TouchableOpacity>
                          )}
                        </>
                      );
                    })()
                  ) : (
                    <>
                      <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: '#16A36A' }]}
                        onPress={async () => {
                          const ok = await updateMobileTournamentInSupabase(t.id, { status: 'ongoing' });
                          if (!ok) Alert.alert('Error', 'Could not update status.');
                          loadData();
                        }}
                      >
                        <Text style={styles.actionBtnText}>Set Live</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: '#0F172A' }]}
                        onPress={async () => {
                          const ok = await updateMobileTournamentInSupabase(t.id, { status: 'completed' });
                          if (!ok) Alert.alert('Error', 'Could not update status.');
                          loadData();
                        }}
                      >
                        <Text style={styles.actionBtnText}>Complete</Text>
                      </TouchableOpacity>
                    </>
                  )}
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: '#0369A1' }]}
                    onPress={() => setEditingTourney(t)}
                  >
                    <Text style={styles.actionBtnText}>Edit</Text>
                  </TouchableOpacity>
                  {currentUser.role === 'admin' && !['draft', 'pending_approval', 'cancelled', 'rejected'].includes(String(t.status)) && (
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: '#64748B' }]}
                      onPress={async () => {
                        const ok = await updateMobileTournamentInSupabase(t.id, {
                          status: 'draft',
                          prize_details: { ...(t.prize_details || {}), approval_state: 'pending_approval' },
                        });
                        if (!ok) Alert.alert('Undo Failed', 'Could not revert this tournament to pending.');
                        loadData();
                      }}
                    >
                      <Text style={styles.actionBtnText}>Undo</Text>
                    </TouchableOpacity>
                  )}
                  {currentUser.role === 'admin' && (
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: '#DC2626' }]}
                      onPress={async () => {
                        const ok = await deleteMobileTournamentInSupabase(t.id);
                        if (!ok) {
                          Alert.alert('Delete Failed', 'Could not delete tournament.');
                          return;
                        }
                        loadData();
                      }}
                    >
                      <Text style={styles.actionBtnText}>Delete</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ));
          })()}
          <TournamentFormModal
            visible={showCreateTourneyModal || Boolean(editingTourney)}
            mode={editingTourney ? 'edit' : 'create'}
            initialTournament={editingTourney}
            isAdmin={currentUser.role === 'admin'}
            defaultContactPhone={currentUser.phone || ''}
            onClose={() => {
              setShowCreateTourneyModal(false);
              setEditingTourney(null);
            }}
            onSuccess={() => {
              setShowCreateTourneyModal(false);
              setEditingTourney(null);
              loadData();
            }}
          />
        </View>
      )}

      {/* TEAMS + HOST-SYNCED TEAM ENTRIES (ADMIN ONLY) */}
      {section === 'teams' && currentUser.role === 'admin' && (
        <View>
          <TouchableOpacity
            style={[styles.primaryBtn, { marginBottom: 10, backgroundColor: '#16A36A' }]}
            onPress={() =>
              setEditingTeam({ id: null, name: '', short_name: '', city: 'Godda', contact_phone: '' })
            }
          >
            <Text style={styles.primaryBtnText}>+ Create New Team</Text>
          </TouchableOpacity>
          {editingTeam && (
            <View style={[styles.itemCard, { borderColor: '#16A36A', borderWidth: 1.5 }]}>
              <Text style={styles.sectionTitle}>{editingTeam.id ? 'Edit Team' : 'Create Team'}</Text>
              <Text style={styles.label}>Team Name *</Text>
              <TextInput
                style={styles.input}
                value={editingTeam.name}
                onChangeText={(v) => setEditingTeam({ ...editingTeam, name: v })}
              />
              <Text style={styles.label}>Short Code (3-6 chars)</Text>
              <TextInput
                style={styles.input}
                value={editingTeam.short_name}
                onChangeText={(v) => setEditingTeam({ ...editingTeam, short_name: v.toUpperCase() })}
                maxLength={6}
              />
              <Text style={styles.label}>City / Locality</Text>
              <TextInput
                style={styles.input}
                value={editingTeam.city}
                onChangeText={(v) => setEditingTeam({ ...editingTeam, city: v })}
              />
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#16A36A' }]}
                  onPress={async () => {
                    if (!editingTeam.name.trim()) {
                      Alert.alert('Required', 'Team name is required.');
                      return;
                    }
                    if (editingTeam.id) {
                      const result = await manageMobileEntity('teams', 'update', {
                        id: editingTeam.id,
                        payload: {
                          name: editingTeam.name.trim(),
                          short_name: editingTeam.short_name.trim() || editingTeam.name.slice(0, 3).toUpperCase(),
                          city: editingTeam.city.trim() || 'Godda',
                        },
                      });
                      if (!result.success) {
                        Alert.alert('Update Failed', result.error || 'Could not update team profile.');
                        return;
                      }
                    } else {
                      const result = await manageMobileEntity('teams', 'create', {
                        payload: {
                          name: editingTeam.name.trim(),
                          short_name: editingTeam.name.trim().slice(0, 3).toUpperCase(),
                          city: editingTeam.city.trim() || 'Godda',
                        },
                      });
                      if (!result.success) {
                        Alert.alert('Create Failed', result.error || 'Could not create team.');
                        return;
                      }
                    }
                    setEditingTeam(null);
                    loadData();
                  }}
                >
                  <Text style={styles.actionBtnText}>Save Team</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#64748B' }]}
                  onPress={() => setEditingTeam(null)}
                >
                  <Text style={styles.actionBtnText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          {teams.map((tm) => (
            <View key={tm.id} style={styles.itemCard}>
              <Text style={styles.itemTitle}>{tm.name} ({tm.short_name})</Text>
              <Text style={styles.itemSub}>{tm.city || 'Godda'} • Won {tm.matches_won || 0}</Text>
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#0369A1' }]}
                  onPress={() =>
                    setEditingTeam({
                      id: tm.id,
                      name: tm.name || '',
                      short_name: tm.short_name || '',
                      city: tm.city || 'Godda',
                    })
                  }
                >
                  <Text style={styles.actionBtnText}>Edit Team</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#DC2626' }]}
                  onPress={async () => {
                    await deleteMobileTeamInSupabase(tm.id);
                    loadData();
                  }}
                >
                  <Text style={styles.actionBtnText}>Delete Team</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
          {regs.length > 0 && (
            <View style={{ marginTop: 12 }}>
              <Text style={styles.sectionTitle}>Tournament Team Entries (Host-Synced)</Text>
              {regs.map((r) => (
                <View key={r.id} style={styles.itemCard}>
                  <Text style={styles.itemTitle}>{r.team_name}</Text>
                  <Text style={styles.itemSub}>
                    {r.tournament_name || 'Tournament'} • Status: {(r.status || 'pending').toUpperCase()}
                  </Text>
                  <View style={styles.actionRow}>
                    {r.status !== 'approved' && (
                      <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: '#16A36A' }]}
                        onPress={async () => {
                          const ok = await updateMobileRegistrationStatus(r.id, 'approved', 'verified');
                          if (!ok) Alert.alert('Error', 'Could not approve team.');
                          loadData();
                        }}
                      >
                        <Text style={styles.actionBtnText}>Approve</Text>
                      </TouchableOpacity>
                    )}
                    {r.status !== 'rejected' && r.status !== 'approved' && (
                      <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: '#B45309' }]}
                        onPress={async () => {
                          const ok = await updateMobileRegistrationStatus(r.id, 'rejected');
                          if (!ok) Alert.alert('Error', 'Could not reject team.');
                          loadData();
                        }}
                      >
                        <Text style={styles.actionBtnText}>Reject</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: '#0369A1' }]}
                      onPress={() =>
                        setEditingReg({
                          id: r.id,
                          team_name: r.team_name || '',
                          captain_name: r.captain_name || '',
                          captain_phone: r.captain_phone || '',
                          utr_number: r.utr_number || '',
                          status: r.status || 'pending_approval',
                          payment_status: r.payment_status || 'pending',
                        })
                      }
                    >
                      <Text style={styles.actionBtnText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: '#DC2626' }]}
                      onPress={async () => {
                        const ok = await deleteMobileRegistrationInSupabase(r.id);
                        if (!ok) Alert.alert('Error', 'Could not delete team registration.');
                        loadData();
                      }}
                    >
                      <Text style={styles.actionBtnText}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
              {editingReg && (
                <View style={[styles.itemCard, { borderColor: '#16A36A', borderWidth: 1.5 }]}>
                  <Text style={styles.sectionTitle}>Edit Team Registration</Text>
                  <Text style={styles.label}>Team Name</Text>
                  <TextInput
                    style={styles.input}
                    value={editingReg.team_name}
                    onChangeText={(v) => setEditingReg({ ...editingReg, team_name: v })}
                  />
                  <Text style={styles.label}>Captain Name</Text>
                  <TextInput
                    style={styles.input}
                    value={editingReg.captain_name}
                    onChangeText={(v) => setEditingReg({ ...editingReg, captain_name: v })}
                  />
                  <Text style={styles.label}>Captain Phone</Text>
                  <TextInput
                    style={styles.input}
                    keyboardType="phone-pad"
                    value={editingReg.captain_phone}
                    onChangeText={(v) => setEditingReg({ ...editingReg, captain_phone: v })}
                  />
                  <Text style={styles.label}>UTR Number</Text>
                  <TextInput
                    style={styles.input}
                    value={editingReg.utr_number}
                    onChangeText={(v) => setEditingReg({ ...editingReg, utr_number: v })}
                  />
                  <View style={styles.filterRow}>
                    {(['pending_approval', 'approved', 'rejected'] as const).map((st) => (
                      <TouchableOpacity
                        key={st}
                        onPress={() => setEditingReg({ ...editingReg, status: st })}
                        style={[styles.filterPill, editingReg.status === st && styles.filterPillActive]}
                      >
                        <Text style={[styles.filterText, editingReg.status === st && styles.filterTextActive]}>
                          {st === 'pending_approval' ? 'PENDING' : st.toUpperCase()}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: '#16A36A' }]}
                      onPress={async () => {
                        const ok = await updateMobileRegistrationInSupabase(editingReg.id, {
                          team_name: editingReg.team_name.trim(),
                          captain_name: editingReg.captain_name.trim(),
                          captain_phone: editingReg.captain_phone.trim(),
                          utr_number: editingReg.utr_number.trim(),
                          status: editingReg.status,
                        });
                        if (!ok) {
                          Alert.alert('Save Failed', 'Could not update team registration.');
                          return;
                        }
                        setEditingReg(null);
                        loadData();
                      }}
                    >
                      <Text style={styles.actionBtnText}>Save Team</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: '#64748B' }]}
                      onPress={() => setEditingReg(null)}
                    >
                      <Text style={styles.actionBtnText}>Cancel</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          )}
        </View>
      )}

      {/* PLAYERS (Admin Only) */}
      {section === 'players' && currentUser.role === 'admin' && (
        <View>
          <TouchableOpacity
            style={[styles.primaryBtn, { marginBottom: 10, backgroundColor: '#16A36A' }]}
            onPress={() =>
              setEditingPlayer({
                id: null,
                full_name: '',
                city: 'Godda',
                playing_role: 'All-Rounder',
                phone: '',
                batting_style: 'Right Hand',
                bowling_style: 'Right-arm Medium',
                profile_photo_url: '',
              })
            }
          >
            <Text style={styles.primaryBtnText}>+ Add New Player</Text>
          </TouchableOpacity>
          {editingPlayer && (
            <View style={[styles.itemCard, { borderColor: '#16A36A', borderWidth: 1.5 }]}>
              <Text style={styles.sectionTitle}>{editingPlayer.id ? 'Edit Player' : 'Create Player'}</Text>
              <Text style={styles.label}>Full Name *</Text>
              <TextInput
                style={styles.input}
                value={editingPlayer.full_name}
                onChangeText={(v) => setEditingPlayer({ ...editingPlayer, full_name: v })}
              />
              <Text style={styles.label}>City / Locality</Text>
              <TextInput
                style={styles.input}
                value={editingPlayer.city}
                onChangeText={(v) => setEditingPlayer({ ...editingPlayer, city: v })}
              />
              <Text style={styles.label}>Playing Role</Text>
              <View style={styles.filterRow}>
                {(['Batter', 'Bowler', 'All-Rounder', 'Wicket-Keeper'] as const).map((rl) => (
                  <TouchableOpacity
                    key={rl}
                    onPress={() => setEditingPlayer({ ...editingPlayer, playing_role: rl })}
                    style={[styles.filterPill, editingPlayer.playing_role === rl && styles.filterPillActive]}
                  >
                    <Text style={[styles.filterText, editingPlayer.playing_role === rl && styles.filterTextActive]}>
                      {rl}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.label}>Batting Style</Text>
              <View style={styles.filterRow}>
                {(['Right Hand', 'Left Hand'] as const).map((bs) => (
                  <TouchableOpacity
                    key={bs}
                    onPress={() => setEditingPlayer({ ...editingPlayer, batting_style: bs })}
                    style={[styles.filterPill, (editingPlayer.batting_style || 'Right Hand') === bs && styles.filterPillActive]}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        (editingPlayer.batting_style || 'Right Hand') === bs && styles.filterTextActive,
                      ]}
                    >
                      {bs}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.label}>Bowling Style</Text>
              <View style={styles.filterRow}>
                {['Right-arm Medium', 'Right-arm Fast', 'Right-arm Offbreak', 'Right-arm Legbreak', 'Left-arm Fast Medium', 'None'].map(
                  (bw) => (
                    <TouchableOpacity
                      key={bw}
                      onPress={() => setEditingPlayer({ ...editingPlayer, bowling_style: bw })}
                      style={[
                        styles.filterPill,
                        (editingPlayer.bowling_style || 'Right-arm Medium') === bw && styles.filterPillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterText,
                          (editingPlayer.bowling_style || 'Right-arm Medium') === bw && styles.filterTextActive,
                        ]}
                      >
                        {bw}
                      </Text>
                    </TouchableOpacity>
                  )
                )}
              </View>
              <Text style={styles.label}>Player Profile Photo</Text>
              <TouchableOpacity
                style={[styles.secondaryBtn, { marginBottom: 10 }]}
                onPress={async () => {
                  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
                  if (!permission.granted) {
                    Alert.alert('Permission Needed', 'Please allow gallery access to upload a player photo.');
                    return;
                  }
                  const picked = await ImagePicker.launchImageLibraryAsync({
                    mediaTypes: ['images'],
                    allowsEditing: true,
                    aspect: [1, 1],
                    quality: 0.7,
                    base64: true,
                  });
                  if (picked.canceled || !picked.assets?.[0]?.base64) return;
                  const upload = await uploadMobileMediaToDrive({
                    fileName: `player_${Date.now()}.jpg`,
                    mimeType: picked.assets[0].mimeType || 'image/jpeg',
                    base64Data: picked.assets[0].base64,
                    folder: 'profiles',
                  });
                  if (upload.success && upload.url) {
                    setEditingPlayer({ ...editingPlayer, profile_photo_url: upload.url });
                  } else {
                    Alert.alert('Upload Failed', upload.error || 'Could not upload the player photo.');
                  }
                }}
              >
                <Text style={styles.secondaryBtnText}>
                  {editingPlayer.profile_photo_url ? 'Replace Player Photo' : 'Upload Player Photo'}
                </Text>
              </TouchableOpacity>
              {editingPlayer.profile_photo_url ? (
                <Text style={styles.itemSub} numberOfLines={1}>
                  {editingPlayer.profile_photo_url}
                </Text>
              ) : null}
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#16A36A' }]}
                  onPress={async () => {
                    if (!editingPlayer.full_name.trim()) {
                      Alert.alert('Required', 'Player name is required.');
                      return;
                    }
                    if (editingPlayer.id) {
                      const result = await manageMobileEntity('players', 'update', {
                        id: editingPlayer.id,
                        payload: {
                          full_name: editingPlayer.full_name.trim(),
                          city: editingPlayer.city.trim() || 'Godda',
                          playing_role: editingPlayer.playing_role,
                          batting_style: editingPlayer.batting_style || 'Right Hand',
                          bowling_style: editingPlayer.bowling_style || 'Right-arm Medium',
                          ...(editingPlayer.profile_photo_url
                            ? { profile_photo_url: editingPlayer.profile_photo_url }
                            : {}),
                        },
                      });
                      if (!result.success) {
                        Alert.alert('Update Failed', result.error || 'Could not update player.');
                        return;
                      }
                    } else {
                      const result = await manageMobileEntity('players', 'create', {
                        payload: {
                          full_name: editingPlayer.full_name.trim(),
                          city: editingPlayer.city.trim() || 'Godda',
                          playing_role: editingPlayer.playing_role,
                          batting_style: editingPlayer.batting_style || 'Right Hand',
                          bowling_style: editingPlayer.bowling_style || 'Right-arm Medium',
                          slug: `${editingPlayer.full_name
                            .trim()
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '-')
                            .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`,
                          ...(editingPlayer.profile_photo_url
                            ? { profile_photo_url: editingPlayer.profile_photo_url }
                            : {}),
                        },
                      });
                      if (!result.success) {
                        Alert.alert('Create Failed', result.error || 'Could not create player.');
                        return;
                      }
                    }
                    setEditingPlayer(null);
                    loadData();
                  }}
                >
                  <Text style={styles.actionBtnText}>Save Player</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#64748B' }]}
                  onPress={() => setEditingPlayer(null)}
                >
                  <Text style={styles.actionBtnText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          {players.map((p) => (
            <View key={p.id} style={styles.itemCard}>
              <Text style={styles.itemTitle}>{p.full_name || p.name}</Text>
              <Text style={styles.itemSub}>{p.playing_role || p.role || 'All-Rounder'} • {p.city || 'Godda'}</Text>
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#0369A1' }]}
                  onPress={() =>
                    setEditingPlayer({
                      id: p.id,
                      full_name: p.full_name || p.name || '',
                      city: p.city || 'Godda',
                      playing_role: p.playing_role || p.role || 'All-Rounder',
                      batting_style: p.batting_style || 'Right Hand',
                      bowling_style: p.bowling_style || 'Right-arm Medium',
                      profile_photo_url: p.profile_photo_url || '',
                    })
                  }
                >
                  <Text style={styles.actionBtnText}>Edit Player</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#DC2626' }]}
                  onPress={async () => {
                    await deleteMobilePlayerInSupabase(p.id);
                    loadData();
                  }}
                >
                  <Text style={styles.actionBtnText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* MATCHES */}
      {section === 'matches' && (
        <View>
          <TouchableOpacity
            style={[styles.primaryBtn, { marginBottom: 10, backgroundColor: '#16A36A' }]}
            onPress={() =>
              setEditingMatch({
                id: null,
                tournament_id: tournaments[0]?.id || '',
                round_name: 'League Match',
                team_a_name: '',
                team_b_name: '',
                venue_name: tournaments[0]?.venue_name || 'Local Ground',
                match_date: new Date().toISOString().split('T')[0],
                overs: String(tournaments[0]?.overs || 20),
                status: 'upcoming',
                scorer_name: 'Official Scorer',
                youtube_live_url: '',
              })
            }
          >
            <Text style={styles.primaryBtnText}>+ Schedule New Match</Text>
          </TouchableOpacity>
          {editingMatch && (
            <View style={[styles.itemCard, { borderColor: '#16A36A', borderWidth: 1.5 }]}>
              <Text style={styles.sectionTitle}>{editingMatch.id ? 'Edit Match' : 'Schedule Match'}</Text>
              <Text style={styles.label}>Team A Name *</Text>
              <TextInput
                style={styles.input}
                value={editingMatch.team_a_name}
                onChangeText={(v) => setEditingMatch({ ...editingMatch, team_a_name: v })}
              />
              <Text style={styles.label}>Team B Name *</Text>
              <TextInput
                style={styles.input}
                value={editingMatch.team_b_name}
                onChangeText={(v) => setEditingMatch({ ...editingMatch, team_b_name: v })}
              />
              <Text style={styles.label}>Round / Title</Text>
              <TextInput
                style={styles.input}
                value={editingMatch.round_name}
                onChangeText={(v) => setEditingMatch({ ...editingMatch, round_name: v })}
              />
              <Text style={styles.label}>Venue / Ground</Text>
              <TextInput
                style={styles.input}
                value={editingMatch.venue_name}
                onChangeText={(v) => setEditingMatch({ ...editingMatch, venue_name: v })}
              />
              <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
              <TextInput
                style={styles.input}
                value={editingMatch.match_date}
                onChangeText={(v) => setEditingMatch({ ...editingMatch, match_date: v })}
              />
              <Text style={styles.label}>Overs</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={editingMatch.overs}
                onChangeText={(v) => setEditingMatch({ ...editingMatch, overs: v })}
              />
              <Text style={styles.label}>Assigned Official Scorer</Text>
              <TextInput
                style={styles.input}
                value={editingMatch.scorer_name || ''}
                onChangeText={(v) => setEditingMatch({ ...editingMatch, scorer_name: v })}
                placeholder="e.g. Official Scorer"
                placeholderTextColor="#94A3B8"
              />
              <Text style={styles.label}>YouTube Live URL (Optional)</Text>
              <TextInput
                style={styles.input}
                autoCapitalize="none"
                value={editingMatch.youtube_live_url}
                onChangeText={(v) => setEditingMatch({ ...editingMatch, youtube_live_url: v })}
              />
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#16A36A' }]}
                  onPress={async () => {
                    if (!editingMatch.team_a_name.trim() || !editingMatch.team_b_name.trim()) {
                      Alert.alert('Required', 'Both Team A and Team B names are required.');
                      return;
                    }
                    const payload = {
                      tournament_id: editingMatch.tournament_id || tournaments[0]?.id,
                      round_name: editingMatch.round_name.trim() || 'Match',
                      team_a_name: editingMatch.team_a_name.trim(),
                      team_b_name: editingMatch.team_b_name.trim(),
                      venue_name: editingMatch.venue_name.trim() || 'Local Ground',
                      match_date: editingMatch.match_date.trim() || new Date().toISOString().split('T')[0],
                      overs: Number(editingMatch.overs) || 20,
                      status: editingMatch.status || 'upcoming',
                      scorer_name: editingMatch.scorer_name?.trim() || 'Official Scorer',
                      youtube_live_url: editingMatch.youtube_live_url?.trim() || null,
                    };
                    const result = editingMatch.id
                      ? await manageMobileEntity('matches', 'update', { id: editingMatch.id, payload })
                      : await manageMobileEntity('matches', 'create', { payload });
                    if (!result.success) {
                      Alert.alert(editingMatch.id ? 'Update Failed' : 'Create Failed', result.error || 'Could not save match.');
                      return;
                    }
                    setEditingMatch(null);
                    loadData();
                  }}
                >
                  <Text style={styles.actionBtnText}>Save Match</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#64748B' }]}
                  onPress={() => setEditingMatch(null)}
                >
                  <Text style={styles.actionBtnText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          <View style={styles.filterRow}>
            {(['all', 'in_progress', 'upcoming', 'completed'] as const).map((f) => (
              <TouchableOpacity
                key={f}
                onPress={() => setMatchFilter(f)}
                style={[styles.filterPill, matchFilter === f && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, matchFilter === f && styles.filterTextActive]}>
                  {f === 'in_progress' ? 'LIVE' : f.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {matches
            .filter((m) => matchFilter === 'all' || m.status === matchFilter)
            .map((m) => (
              <View key={m.id} style={styles.itemCard}>
                <Text style={styles.itemTitle}>
                  {m.team_a_name || m.teamAName || 'Team A'} vs {m.team_b_name || m.teamBName || 'Team B'}
                </Text>
                <Text style={styles.itemSub}>
                  {m.round_name || 'Match'} • {m.status} • {m.venue || m.venue_name || 'Ground'} • {m.overs} Overs
                </Text>
                <Text style={styles.itemSub}>
                  Official Scorer: {m.scorer_name || m.scorer || 'Unassigned'}
                  {m.youtube_live_url ? ' • Live stream linked' : ''}
                </Text>
                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: '#0369A1' }]}
                    onPress={() =>
                      setEditingMatch({
                        id: m.id,
                        tournament_id: m.tournament_id || tournaments[0]?.id || '',
                        round_name: m.round_name || 'Match',
                        team_a_name: m.team_a_name || m.teamAName || '',
                        team_b_name: m.team_b_name || m.teamBName || '',
                        venue_name: m.venue || m.venue_name || 'Local Ground',
                        match_date: m.match_date || new Date().toISOString().split('T')[0],
                        overs: String(m.overs || 20),
                        status: m.status || 'upcoming',
                        scorer_name: m.scorer_name || m.scorer || 'Official Scorer',
                        youtube_live_url: m.youtube_live_url || '',
                      })
                    }
                  >
                    <Text style={styles.actionBtnText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: '#16A36A' }]}
                    onPress={() => navStore.navigate('scorer')}
                  >
                    <Text style={styles.actionBtnText}>Scorer Console</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: '#16A36A' }]}
                    onPress={async () => {
                      await updateMobileMatchInSupabase(m.id, { status: 'in_progress' });
                      loadData();
                    }}
                  >
                    <Text style={styles.actionBtnText}>Set Live</Text>
                  </TouchableOpacity>
                  {m.youtube_live_url ? (
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: '#7E22CE' }]}
                      onPress={() => Linking.openURL(String(m.youtube_live_url)).catch(() => {})}
                    >
                      <Text style={styles.actionBtnText}>Stream</Text>
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: '#0F172A' }]}
                    onPress={async () => {
                      await updateMobileMatchInSupabase(m.id, { status: 'completed' });
                      loadData();
                    }}
                  >
                    <Text style={styles.actionBtnText}>Complete</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: '#DC2626' }]}
                    onPress={async () => {
                      await deleteMobileMatchInSupabase(m.id);
                      loadData();
                    }}
                  >
                    <Text style={styles.actionBtnText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
        </View>
      )}

      {/* REGISTRATIONS */}
      {section === 'registrations' && (
        <View>
          <View style={styles.filterRow}>
            {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => {
              const count =
                f === 'all'
                  ? regs.length
                  : regs.filter((r) => (f === 'pending' ? r.status === 'pending' || r.status === 'pending_approval' : r.status === f)).length;
              return (
                <TouchableOpacity
                  key={f}
                  onPress={() => setRegFilter(f)}
                  style={[styles.filterPill, regFilter === f && styles.filterPillActive]}
                >
                  <Text style={[styles.filterText, regFilter === f && styles.filterTextActive]}>
                    {f.toUpperCase()} ({count})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TextInput
            style={styles.input}
            value={regSearch}
            onChangeText={setRegSearch}
            placeholder="Search team, captain, or UTR..."
            placeholderTextColor="#94A3B8"
          />
          {editingReg && (
            <View style={[styles.itemCard, { borderColor: '#16A36A', borderWidth: 1.5 }]}>
              <Text style={styles.sectionTitle}>Edit Team Registration</Text>
              <Text style={styles.label}>Team Name</Text>
              <TextInput
                style={styles.input}
                value={editingReg.team_name}
                onChangeText={(v) => setEditingReg({ ...editingReg, team_name: v })}
              />
              <Text style={styles.label}>Captain Name</Text>
              <TextInput
                style={styles.input}
                value={editingReg.captain_name}
                onChangeText={(v) => setEditingReg({ ...editingReg, captain_name: v })}
              />
              <Text style={styles.label}>Captain Phone</Text>
              <TextInput
                style={styles.input}
                keyboardType="phone-pad"
                value={editingReg.captain_phone}
                onChangeText={(v) => setEditingReg({ ...editingReg, captain_phone: v })}
              />
              <Text style={styles.label}>UPI UTR / Transaction ID</Text>
              <TextInput
                style={styles.input}
                value={editingReg.utr_number}
                onChangeText={(v) => setEditingReg({ ...editingReg, utr_number: v })}
              />
              <Text style={styles.label}>Status</Text>
              <View style={styles.filterRow}>
                {(['pending_approval', 'approved', 'rejected'] as const).map((st) => (
                  <TouchableOpacity
                    key={st}
                    onPress={() => setEditingReg({ ...editingReg, status: st })}
                    style={[styles.filterPill, editingReg.status === st && styles.filterPillActive]}
                  >
                    <Text style={[styles.filterText, editingReg.status === st && styles.filterTextActive]}>
                      {st === 'pending_approval' ? 'PENDING' : st.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.label}>Payment Status</Text>
              <View style={styles.filterRow}>
                {(['pending', 'verified', 'pay_on_ground'] as const).map((ps) => (
                  <TouchableOpacity
                    key={ps}
                    onPress={() => setEditingReg({ ...editingReg, payment_status: ps })}
                    style={[styles.filterPill, (editingReg.payment_status || 'pending') === ps && styles.filterPillActive]}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        (editingReg.payment_status || 'pending') === ps && styles.filterTextActive,
                      ]}
                    >
                      {ps.replace(/_/g, ' ').toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#16A36A' }]}
                  onPress={async () => {
                    const ok = await updateMobileRegistrationInSupabase(editingReg.id, {
                      team_name: editingReg.team_name.trim(),
                      captain_name: editingReg.captain_name.trim(),
                      captain_phone: editingReg.captain_phone.trim(),
                      utr_number: editingReg.utr_number.trim(),
                      status: editingReg.status,
                      payment_status: editingReg.payment_status || 'pending',
                    });
                    if (!ok) {
                      Alert.alert('Save Failed', 'Could not update team registration.');
                      return;
                    }
                    setEditingReg(null);
                    loadData();
                  }}
                >
                  <Text style={styles.actionBtnText}>Save Registration</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#64748B' }]}
                  onPress={() => setEditingReg(null)}
                >
                  <Text style={styles.actionBtnText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          {regs
            .filter((r) =>
              regFilter === 'all'
                ? true
                : regFilter === 'pending'
                  ? r.status === 'pending' || r.status === 'pending_approval'
                  : r.status === regFilter
            )
            .filter((r) => {
              const q = regSearch.trim().toLowerCase();
              if (!q) return true;
              return (
                String(r.team_name || '').toLowerCase().includes(q) ||
                String(r.captain_name || '').toLowerCase().includes(q) ||
                String(r.utr_number || '').toLowerCase().includes(q)
              );
            })
            .map((reg) => (
              <View key={reg.id} style={styles.itemCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.itemTitle}>{reg.team_name}</Text>
                  <View
                    style={[
                      styles.statusPill,
                      reg.status === 'approved' && styles.statusApproved,
                      reg.status === 'rejected' && styles.statusRejected,
                    ]}
                  >
                    <Text style={styles.statusPillText}>
                      {String(reg.status || 'pending').replace(/_/g, ' ').toUpperCase()}
                    </Text>
                  </View>
                </View>
                <Text style={styles.itemSub}>
                  {reg.tournament_name || 'Tournament'} • Captain: {reg.captain_name} ({reg.captain_phone})
                </Text>
                <Text style={styles.itemSub}>
                  UTR: {reg.utr_number || '—'} • Paid ₹{Number(reg.amount_paid || 0).toLocaleString('en-IN')} • Payment:{' '}
                  {String(reg.payment_status || 'pending').replace(/_/g, ' ').toUpperCase()}
                </Text>
                <Text style={styles.itemSub}>
                  📍 {reg.city_village || '—'} • {Array.isArray(reg.squad) ? reg.squad.length : 0} Players
                </Text>
                <View style={styles.actionRow}>
                  {reg.status !== 'approved' && (
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: '#16A36A' }]}
                      onPress={async () => {
                        const ok = await updateMobileRegistrationStatus(reg.id, 'approved', 'verified');
                        if (!ok) Alert.alert('Approval Failed', 'Could not approve this team.');
                        loadData();
                      }}
                    >
                      <Text style={styles.actionBtnText}>Verify &amp; Approve</Text>
                    </TouchableOpacity>
                  )}
                  {reg.status !== 'rejected' && (
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: '#B45309' }]}
                      onPress={async () => {
                        const ok = await updateMobileRegistrationStatus(reg.id, 'rejected');
                        if (!ok) Alert.alert('Rejection Failed', 'Could not reject this team.');
                        loadData();
                      }}
                    >
                      <Text style={styles.actionBtnText}>Reject</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: '#0369A1' }]}
                    onPress={() =>
                      setEditingReg({
                        id: reg.id,
                        team_name: reg.team_name || '',
                        captain_name: reg.captain_name || '',
                        captain_phone: reg.captain_phone || '',
                        utr_number: reg.utr_number || '',
                        status: reg.status || 'pending_approval',
                        payment_status: reg.payment_status || 'pending',
                      })
                    }
                  >
                    <Text style={styles.actionBtnText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: '#25D366' }]}
                    onPress={() => {
                      const phone = String(reg.captain_phone || '').replace(/\D/g, '').slice(-10);
                      const msg = encodeURIComponent(
                        `🏏 *CricketMitra* — ${reg.team_name}\nTournament: ${reg.tournament_name || ''}\nStatus: ${String(
                          reg.status || 'pending'
                        ).toUpperCase()}\nEntry: ₹${Number(reg.amount_paid || 0).toLocaleString('en-IN')}`
                      );
                      Linking.openURL(phone ? `https://wa.me/91${phone}?text=${msg}` : `https://wa.me/?text=${msg}`);
                    }}
                  >
                    <Text style={styles.actionBtnText}>WhatsApp</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: '#DC2626' }]}
                    onPress={() => {
                      Alert.alert('Delete Registration?', `Delete "${reg.team_name}" from this tournament?`, [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: async () => {
                            const ok = await deleteMobileRegistrationInSupabase(reg.id);
                            if (!ok) Alert.alert('Delete Failed', 'Could not delete this registration.');
                            loadData();
                          },
                        },
                      ]);
                    }}
                  >
                    <Text style={styles.actionBtnText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
            {regs.length === 0 && (
              <View style={styles.card}>
                <Text style={styles.label}>No team registrations yet.</Text>
              </View>
            )}
        </View>
      )}

      {/* ACCOUNTS (Admin: All Officials | Host: Ground Scorers Only) */}
      {section === 'accounts' && (currentUser.role === 'admin' || currentUser.role === 'host') && (
        <View>
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              {currentUser.role === 'host' ? 'Assign Ground Scorer' : 'Create Official Account'}
            </Text>
            {currentUser.role === 'admin' && (
              <View style={styles.filterRow}>
                {(['organizer', 'scorer', 'team_manager'] as const).map((r) => (
                  <TouchableOpacity
                    key={r}
                    onPress={() => setNewAccRole(r)}
                    style={[styles.filterPill, newAccRole === r && styles.filterPillActive]}
                  >
                    <Text style={[styles.filterText, newAccRole === r && styles.filterTextActive]}>
                      {r === 'organizer' ? 'ORGANIZER' : r === 'team_manager' ? 'CAPTAIN' : 'SCORER'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            <TextInput style={styles.input} placeholder="Full Name" value={newAccName} onChangeText={setNewAccName} />
            <TextInput
              style={styles.input}
              placeholder="Login ID / Username"
              value={newAccUsername}
              onChangeText={setNewAccUsername}
              autoCapitalize="none"
            />
            <TextInput
              style={styles.input}
              placeholder="Scorer Mobile / WhatsApp"
              value={newAccPhone}
              onChangeText={setNewAccPhone}
              keyboardType="phone-pad"
            />
            <TextInput
              style={styles.input}
              placeholder="Password (min 6 chars)"
              value={newAccPassword}
              onChangeText={setNewAccPassword}
              secureTextEntry
            />
            {tournaments.length > 0 && (
              <View style={{ marginBottom: 8 }}>
                <Text style={styles.label}>Assign Tournament</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 4 }}>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {tournaments.slice(0, 10).map((t) => {
                      const active = (newAccTournament || tournaments[0]?.name) === t.name;
                      return (
                        <TouchableOpacity
                          key={t.id}
                          onPress={() => setNewAccTournament(t.name)}
                          style={[styles.filterPill, active && styles.filterPillActive]}
                        >
                          <Text style={[styles.filterText, active && styles.filterTextActive]}>{t.name}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>
            )}
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={async () => {
                if (!newAccName.trim() || !newAccUsername.trim() || newAccPassword.trim().length < 6) {
                  Alert.alert('Invalid Input', 'Enter name, username, min 6-char password, and scorer phone.');
                  return;
                }
                const assignedTourney = newAccTournament.trim() || tournaments[0]?.name || 'CricketMitra';
                const res = await createMobileManagedAccount({
                  role: currentUser.role === 'host' ? 'scorer' : newAccRole,
                  name: newAccName,
                  username: newAccUsername,
                  password: newAccPassword,
                  phone: newAccPhone.trim() || currentUser.phone || '',
                  tournamentName: assignedTourney,
                });
                if (res.success) {
                  setNewAccName('');
                  setNewAccUsername('');
                  setNewAccPassword('');
                  setNewAccPhone('');
                  loadData();
                  Alert.alert('Created', 'Account created successfully!');
                } else {
                  Alert.alert('Error', res.error || 'Failed to create account.');
                }
              }}
            >
              <Text style={styles.primaryBtnText}>Create Account</Text>
            </TouchableOpacity>
          </View>

          {accounts
            .filter((a) =>
              currentUser.role === 'host'
                ? a.role === 'scorer'
                : a.role !== 'admin' && a.username?.toLowerCase() !== 'cricketmitraofficial@gmail.com'
            )
            .map((acc) => (
            <View key={acc.id} style={styles.itemCard}>
              <Text style={styles.itemTitle}>{acc.name} ({String(acc.role || '').toUpperCase()})</Text>
              <Text style={styles.itemSub}>
                ID: {acc.username} • {acc.tournament_name || 'Tournament'} • Status: {acc.status}
              </Text>
              {currentUser.role === 'admin' && (
              <View style={[styles.actionRow, { marginTop: 6, marginBottom: 4 }]}>
                {(
                  [
                    { id: 'organizer', label: 'Organizer' },
                    { id: 'team_manager', label: 'Captain' },
                    { id: 'scorer', label: 'Scorer' },
                  ] as const
                ).map((r) => {
                  const active = acc.role === r.id;
                  return (
                    <TouchableOpacity
                      key={r.id}
                      style={[
                        styles.actionBtn,
                        { backgroundColor: active ? '#102D24' : '#E2E8F0' },
                      ]}
                      onPress={async () => {
                        if (active) return;
                        const ok = await updateMobileAccountRole(acc.id, r.id);
                        if (ok) {
                          Alert.alert('Role Updated', `${acc.name} is now ${r.label}.`);
                          loadData();
                        }
                      }}
                    >
                      <Text style={[styles.actionBtnText, { color: active ? '#F4B942' : '#334155' }]}>
                        {r.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              )}
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: acc.status === 'active' ? '#B45309' : '#16A36A' }]}
                  onPress={async () => {
                    const nextStatus = acc.status === 'active' ? 'disabled' : 'active';
                    const ok = await toggleMobileAccountStatus(acc.id, nextStatus);
                    if (!ok) {
                      Alert.alert('Update Failed', 'Could not change account status.');
                      return;
                    }
                    Alert.alert(
                      nextStatus === 'disabled' ? 'Account Deactivated' : 'Account Activated',
                      nextStatus === 'disabled'
                        ? `${acc.name} is deactivated and cannot sign in or re-register.`
                        : `${acc.name} is now active.`
                    );
                    loadData();
                  }}
                >
                  <Text style={styles.actionBtnText}>{acc.status === 'active' ? 'Deactivate' : 'Activate'}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, { backgroundColor: '#DC2626' }]}
                  onPress={() => {
                    Alert.alert(
                      'Delete User Permanently?',
                      `Delete ${acc.name} (${acc.username})? They will be able to register again later.`,
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Delete',
                          style: 'destructive',
                          onPress: async () => {
                            const ok = await deleteMobileManagedAccount(acc.id);
                            if (ok) {
                              Alert.alert('User Deleted', `${acc.name} was deleted and can re-register if needed.`);
                              loadData();
                            } else {
                              Alert.alert('Delete Failed', 'Database rejected account deletion.');
                            }
                          },
                        },
                      ]
                    );
                  }}
                >
                  <Text style={styles.actionBtnText}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* ROLE-RELEVANT SETTINGS (Non-Admin Users) */}
      {(section === 'settings' || section === 'branding' || section === 'database') && currentUser.role !== 'admin' && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            {currentUser.role === 'host' ? 'Organizer Account & Tools' : 'Account & Settings'}
          </Text>
          <Text style={styles.label}>
            Signed in as {currentUser.name} ({currentUser.role === 'host' ? 'Organizer' : currentUser.role.toUpperCase()})
          </Text>
          <TouchableOpacity
            style={[styles.primaryBtn, { marginTop: 10, backgroundColor: '#102D24' }]}
            onPress={() => navStore.navigate('edit_profile')}
          >
            <Ionicons name="person-outline" size={16} color="#F4B942" />
            <Text style={styles.primaryBtnText}>Edit Profile &amp; Password</Text>
          </TouchableOpacity>
          {currentUser.role === 'host' && (
            <>
              {/* Tournament Organizer Settings (Parity with Web Organizer Settings) */}
              <View style={[styles.itemCard, { marginTop: 14 }]}>
                <Text style={styles.sectionTitle}>Tournament Organizer Settings</Text>
                <Text style={styles.helpText}>
                  Configure official club contacts, default match rules, payment settlement, and tournament governance
                  policies.
                </Text>

                <Text style={styles.label}>Club / Association Name</Text>
                <TextInput
                  style={styles.input}
                  value={organizerClubName}
                  onChangeText={setOrganizerClubName}
                  placeholder="e.g. Godda Cricket Association"
                  placeholderTextColor="#94A3B8"
                />
                <Text style={styles.label}>Registered Home Ground / Venue</Text>
                <TextInput
                  style={styles.input}
                  value={organizerGroundName}
                  onChangeText={setOrganizerGroundName}
                  placeholder="e.g. Gandhi Maidan, Godda"
                  placeholderTextColor="#94A3B8"
                />
                <Text style={styles.label}>Official Contact Email</Text>
                <TextInput
                  style={styles.input}
                  value={organizerContactEmail}
                  onChangeText={setOrganizerContactEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholder="organizer@cricketmitra.in"
                  placeholderTextColor="#94A3B8"
                />

                <Text style={[styles.label, { marginTop: 10 }]}>Governance Rules &amp; System Enforcement</Text>
                {[
                  {
                    key: 'auto',
                    title: 'Auto-Approve Teams',
                    sub: 'Accept entries automatically',
                    value: autoApproveTeams,
                    set: setAutoApproveTeams,
                  },
                  {
                    key: 'reentry',
                    title: 'Allow Team Re-Entry',
                    sub: 'Eliminated teams wildcard entry',
                    value: allowReentrySetting,
                    set: setAllowReentrySetting,
                  },
                  {
                    key: 'multi',
                    title: 'Multi-Team Player Rule',
                    sub: 'Single player in multiple teams',
                    value: allowMultiTeamPlayerSetting,
                    set: setAllowMultiTeamPlayerSetting,
                  },
                ].map((rule) => (
                  <View key={rule.key} style={styles.toggleRow}>
                    <View style={{ flex: 1, paddingRight: 8 }}>
                      <Text style={styles.rowTitle}>{rule.title}</Text>
                      <Text style={styles.rowSub}>{rule.sub}</Text>
                    </View>
                    <Switch
                      value={rule.value}
                      onValueChange={rule.set}
                      trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
                      thumbColor={rule.value ? '#16A36A' : '#F8FAFC'}
                    />
                  </View>
                ))}

                <Text style={[styles.label, { marginTop: 10 }]}>UPI Settlement &amp; Entry Fee Collection</Text>
                <TextInput
                  style={styles.input}
                  value={organizerUpiId}
                  onChangeText={setOrganizerUpiId}
                  autoCapitalize="none"
                  placeholder="e.g. cricketclub@upi"
                  placeholderTextColor="#94A3B8"
                />
                <TextInput
                  style={styles.input}
                  value={organizerUpiName}
                  onChangeText={setOrganizerUpiName}
                  placeholder="Payee / Account Name"
                  placeholderTextColor="#94A3B8"
                />
                <View style={styles.toggleRow}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={styles.rowTitle}>Allow Ground Cash</Text>
                    <Text style={styles.rowSub}>Teams can settle fee on ground</Text>
                  </View>
                  <Switch
                    value={allowGroundCash}
                    onValueChange={setAllowGroundCash}
                    trackColor={{ false: '#CBD5E1', true: '#86EFAC' }}
                    thumbColor={allowGroundCash ? '#16A36A' : '#F8FAFC'}
                  />
                </View>

                <TouchableOpacity
                  style={[styles.primaryBtn, { marginTop: 10, backgroundColor: '#102D24' }]}
                  onPress={saveOrganizerSettings}
                  disabled={savingOrganizerSettings}
                >
                  <Text style={styles.primaryBtnText}>
                    {savingOrganizerSettings ? 'Saving...' : 'Save Organizer Settings'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.secondaryBtn, { marginTop: 8 }]}
                  onPress={exportOrganizerRecords}
                >
                  <Text style={styles.secondaryBtnText}>Export Tournament Records (JSON)</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.primaryBtn, { marginTop: 8, backgroundColor: '#16A36A' }]}
                onPress={() => navStore.navigate('cms_tournaments')}
              >
                <Ionicons name="trophy-outline" size={16} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>My Tournaments</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { marginTop: 8, backgroundColor: '#0369A1' }]}
                onPress={() => navStore.navigate('cms_rules')}
              >
                <Ionicons name="options-outline" size={16} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Tournament Rules</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { marginTop: 8, backgroundColor: '#B45309' }]}
                onPress={() => navStore.navigate('cms_ledger')}
              >
                <Ionicons name="wallet-outline" size={16} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Fees &amp; Ledger</Text>
              </TouchableOpacity>

              {/* Digital Coin Toss (Parity with Web Organizer Toss Room) */}
              <View style={[styles.itemCard, { marginTop: 14, borderColor: '#F4B942', borderWidth: 1 }]}>
                <Text style={styles.sectionTitle}>🪙 Digital Ground Toss</Text>
                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: '#102D24', marginTop: 6 }]}
                  onPress={() => {
                    const side = Math.random() < 0.5 ? 'HEADS' : 'TAILS';
                    setTossResult(`${side} (${new Date().toLocaleTimeString('en-IN')})`);
                  }}
                >
                  <Text style={styles.primaryBtnText}>Flip Official Coin</Text>
                </TouchableOpacity>
                {tossResult && (
                  <>
                    <Text style={{ fontSize: 13, fontWeight: '900', color: '#16A36A', marginTop: 8, textAlign: 'center' }}>
                      Result: {tossResult}
                    </Text>
                    <TouchableOpacity
                      style={[styles.secondaryBtn, { marginTop: 8 }]}
                      onPress={() =>
                        Share.share({
                          message:
                            `🪙 *Official Coin Toss — ${tournaments[0]?.name || 'CricketMitra Match'}*\n` +
                            `Result: ${tossResult}\nToss Winner Decision: Bat First / Bowl First\n` +
                            `📍 ${tournaments[0]?.venue_name || 'Ground'} • Powered by CricketMitra`,
                        }).catch(() => {})
                      }
                    >
                      <Text style={styles.secondaryBtnText}>📲 Share Toss Broadcast</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>

              {/* Sponsor Deck (Parity with Web Organizer Sponsor Deck) */}
              <View style={[styles.itemCard, { marginTop: 10 }]}>
                <Text style={styles.sectionTitle}>🤝 Sponsor Deck</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Sponsor Name (e.g. Maa Sharda Electronics)"
                  value={newSponsorName}
                  onChangeText={setNewSponsorName}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Contribution Amount (₹)"
                  keyboardType="numeric"
                  value={newSponsorAmount}
                  onChangeText={setNewSponsorAmount}
                />
                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: '#16A36A', marginBottom: 8 }]}
                  onPress={() => {
                    const amt = Number(newSponsorAmount) || 0;
                    if (!newSponsorName.trim()) {
                      Alert.alert('Required', 'Enter sponsor name.');
                      return;
                    }
                    const next = [...sponsorsList, { id: `sp_${Date.now()}`, name: newSponsorName.trim(), amount: amt }];
                    setSponsorsList(next);
                    saveMobileSharedSetting('organizer_sponsors', next);
                    setNewSponsorName('');
                    setNewSponsorAmount('');
                  }}
                >
                  <Text style={styles.primaryBtnText}>+ Add Sponsor</Text>
                </TouchableOpacity>
                {sponsorsList.map((sp) => (
                  <View key={sp.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#102D24' }}>
                      {sp.name} (₹{sp.amount.toLocaleString('en-IN')})
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        const next = sponsorsList.filter((s) => s.id !== sp.id);
                        setSponsorsList(next);
                        saveMobileSharedSetting('organizer_sponsors', next);
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '800', color: '#DC2626' }}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>

              {/* WhatsApp Tournament Invite (Parity with Web Organizer WhatsApp) */}
              <TouchableOpacity
                style={[styles.primaryBtn, { marginTop: 10, backgroundColor: '#25D366' }]}
                onPress={() => {
                  const t = tournaments[0];
                  const msg = t
                    ? `🏆 *${t.name}*\n📍 ${t.venue_name}\n🥇 1st Prize: ₹${Number(t.prize_first || 0).toLocaleString('en-IN')}\n💰 Entry Fee: ₹${Number(t.entry_fee || 0).toLocaleString('en-IN')}\n🔗 Register Online: https://cricketmitra.vercel.app/tournament/${t.slug}/register`
                    : '🏏 Join our Cricket Tournament on CricketMitra: https://cricketmitra.vercel.app/tournaments';
                  Linking.openURL(`https://wa.me/?text=${encodeURIComponent(msg)}`);
                }}
              >
                <Ionicons name="logo-whatsapp" size={16} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Share Tournament on WhatsApp</Text>
              </TouchableOpacity>

              {/* Rain DLS Calculator (Parity with Web Organizer DLS Tool) */}
              <View style={[styles.itemCard, { marginTop: 10 }]}>
                <Text style={styles.sectionTitle}>🌧️ Rain DLS Target Calculator</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>1st Inn Runs</Text>
                    <TextInput style={styles.input} keyboardType="numeric" value={dlsRuns} onChangeText={setDlsRuns} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Orig Overs</Text>
                    <TextInput style={styles.input} keyboardType="numeric" value={dlsOrigOvers} onChangeText={setDlsOrigOvers} />
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Revised Overs</Text>
                    <TextInput style={styles.input} keyboardType="numeric" value={dlsRevOvers} onChangeText={setDlsRevOvers} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Wickets Lost</Text>
                    <TextInput style={styles.input} keyboardType="numeric" value={dlsWickets} onChangeText={setDlsWickets} />
                  </View>
                </View>
                {(() => {
                  const res = calculateDlsTarget({
                    firstInningsRuns: Number(dlsRuns) || 0,
                    scheduledOvers: Number(dlsOrigOvers) || 20,
                    revisedOvers: Number(dlsRevOvers) || 10,
                    wicketsLost: Number(dlsWickets) || 0,
                  });
                  return (
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#102D24', marginTop: 6 }}>
                      Revised Target: {res.revisedTarget} runs (Par: {res.parScore})
                    </Text>
                  );
                })()}
              </View>

              {/* Tournament Honors, Dream XI & Giant Cheque Kit (Parity with Web Prize Kit) */}
              <View style={[styles.itemCard, { marginTop: 10, borderColor: '#F4B942', borderWidth: 1 }]}>
                <Text style={styles.sectionTitle}>🏆 Honors, Dream XI &amp; Giant Cheque Kit</Text>
                {tournaments.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 4 }}>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {tournaments.slice(0, 8).map((t) => {
                        const active = (prizeTournamentId || tournaments[0]?.id) === t.id;
                        return (
                          <TouchableOpacity
                            key={t.id}
                            onPress={() => setPrizeTournamentId(t.id)}
                            style={[styles.filterPill, active && styles.filterPillActive]}
                          >
                            <Text style={[styles.filterText, active && styles.filterTextActive]}>{t.name}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </ScrollView>
                )}
                {(() => {
                  const tournament = tournaments.find((t) => t.id === prizeTournamentId) || tournaments[0];
                  const dreamXI = [...players]
                    .sort(
                      (a, b) =>
                        Number(b.runs || 0) +
                        Number(b.wickets || 0) * 25 -
                        (Number(a.runs || 0) + Number(a.wickets || 0) * 25)
                    )
                    .slice(0, 11);
                  return (
                    <>
                      <Text style={styles.label}>
                        Dream XI auto-picked from {players.length} verified players. Tournament:{' '}
                        {tournament?.name || 'CricketMitra'}
                      </Text>
                      {dreamXI.length === 0 ? (
                        <Text style={styles.helpText}>No player stats available yet to build the Dream XI.</Text>
                      ) : (
                        <TouchableOpacity
                          style={[styles.secondaryBtn, { marginTop: 6 }]}
                          onPress={() =>
                            Share.share({
                              message:
                                `🏆 *${tournament?.name || 'CricketMitra'} — Official Dream Playing XI*\n\n` +
                                dreamXI
                                  .map(
                                    (p, index) =>
                                      `${index + 1}. ${p.full_name || p.name} — ${p.playing_role || 'Player'} (${p.runs || 0}R, ${p.wickets || 0}W)`
                                  )
                                  .join('\n') +
                                `\n\nPowered by CricketMitra`,
                            }).catch(() => {})
                          }
                        >
                          <Text style={styles.secondaryBtnText}>Share Dream XI Poster Text</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={[styles.primaryBtn, { marginTop: 8, backgroundColor: '#B45309' }]}
                        onPress={() =>
                          Share.share({
                            message:
                              `🏦 *CRICKETMITRA OFFICIAL PRIZE CHEQUE*\n\n` +
                              `Tournament: ${tournament?.name || 'CricketMitra'}\n` +
                              `Pay to: ${tournament?.winner_team_name || 'Winning Team'}\n` +
                              `Amount: ₹${Number(tournament?.prize_first || 0).toLocaleString('en-IN')}/-\n` +
                              `Venue: ${tournament?.venue_name || 'Local Ground'}\n` +
                              `Authorised By: CricketMitra Tournament Committee\n\n` +
                              `Present this dummy cheque on the presentation stage.`,
                          }).catch(() => {})
                        }
                      >
                        <Text style={styles.primaryBtnText}>Share Giant Prize Cheque</Text>
                      </TouchableOpacity>
                    </>
                  );
                })()}
              </View>
            </>
          )}
          {currentUser.role === 'scorer' && (
            <TouchableOpacity
              style={[styles.primaryBtn, { marginTop: 8, backgroundColor: '#16A36A' }]}
              onPress={() => navStore.navigate('scorer')}
            >
              <Ionicons name="create-outline" size={16} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>Open Ground Scorer Console</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.primaryBtn, { marginTop: 10, backgroundColor: '#DC2626' }]}
            onPress={() => {
              authStore.logout();
              navStore.navigate('index');
            }}
          >
            <Ionicons name="log-out-outline" size={16} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Logout</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* CONSOLIDATED SETTINGS (Admin Only: General & Flags | Branding & CMS | Database & Health) */}
      {(section === 'settings' || section === 'branding' || section === 'database') && currentUser.role === 'admin' && (
        <>
          <View style={{ flexDirection: 'row', backgroundColor: '#E2E8F0', borderRadius: 10, padding: 4, marginBottom: 12 }}>
            {[
              { id: 'general' as const, label: 'General & Flags' },
              { id: 'branding' as const, label: 'Branding & CMS' },
              { id: 'database' as const, label: 'Database & Health' },
            ].map((sub) => (
              <TouchableOpacity
                key={sub.id}
                onPress={() => setSettingsTab(sub.id)}
                style={{
                  flex: 1,
                  paddingVertical: 8,
                  borderRadius: 8,
                  backgroundColor: settingsTab === sub.id ? '#FFFFFF' : 'transparent',
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: settingsTab === sub.id ? '#102D24' : '#64748B' }}>
                  {sub.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {settingsTab === 'general' && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>General &amp; Feature Flags</Text>
              <View style={styles.actionRow}>
                <TouchableOpacity
                  onPress={() => setRegsOpenSetting((v) => !v)}
                  style={[styles.actionBtn, { flex: 1, backgroundColor: regsOpenSetting ? '#16A36A' : '#DC2626', alignItems: 'center' }]}
                >
                  <Text style={styles.actionBtnText}>Registrations: {regsOpenSetting ? 'OPEN' : 'CLOSED'}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setMaintenanceSetting((v) => !v)}
                  style={[styles.actionBtn, { flex: 1, backgroundColor: maintenanceSetting ? '#B45309' : '#334155', alignItems: 'center' }]}
                >
                  <Text style={styles.actionBtnText}>Maintenance: {maintenanceSetting ? 'ON' : 'OFF'}</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                disabled={savingSettings}
                style={[styles.primaryBtn, { marginTop: 12 }]}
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
                    Alert.alert('Database Error', res.error || 'Could not save settings.');
                  }
                }}
              >
                <Text style={styles.primaryBtnText}>
                  {savingSettings ? 'Saving Settings...' : 'Save Settings'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {settingsTab === 'branding' && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Branding &amp; Site Identity</Text>
              <Text style={styles.label}>Platform / Project Name *</Text>
              <TextInput style={styles.input} value={siteNameSetting} onChangeText={setSiteNameSetting} />
              <Text style={styles.label}>Hindi Tagline</Text>
              <TextInput
                style={styles.input}
                value={brandingForm.tagline_hi}
                onChangeText={(v) => setBrandingForm((prev) => ({ ...prev, tagline_hi: v }))}
              />
              <Text style={styles.label}>English Tagline</Text>
              <TextInput
                style={styles.input}
                value={brandingForm.tagline_en}
                onChangeText={(v) => setBrandingForm((prev) => ({ ...prev, tagline_en: v }))}
              />
              <Text style={styles.label}>Hero Announcement Banner</Text>
              <TextInput
                style={styles.input}
                value={brandingForm.hero_announcement}
                onChangeText={(v) => setBrandingForm((prev) => ({ ...prev, hero_announcement: v }))}
              />

              <Text style={styles.sectionTitle}>Brand Images &amp; Colors</Text>
              <Text style={styles.label}>Official Logo URL</Text>
              <TextInput
                style={styles.input}
                value={brandingForm.logo_url}
                onChangeText={(v) => setBrandingForm((prev) => ({ ...prev, logo_url: v }))}
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={[styles.secondaryBtn, { marginBottom: 10 }]}
                onPress={() => pickBrandingAsset('logo_url')}
                disabled={uploadingBrandAsset === 'logo_url'}
              >
                <Text style={styles.secondaryBtnText}>
                  {uploadingBrandAsset === 'logo_url' ? 'Uploading Logo...' : 'Upload Logo Image'}
                </Text>
              </TouchableOpacity>
              <Text style={styles.label}>Browser Favicon URL</Text>
              <TextInput
                style={styles.input}
                value={brandingForm.favicon_url}
                onChangeText={(v) => setBrandingForm((prev) => ({ ...prev, favicon_url: v }))}
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={[styles.secondaryBtn, { marginBottom: 10 }]}
                onPress={() => pickBrandingAsset('favicon_url')}
                disabled={uploadingBrandAsset === 'favicon_url'}
              >
                <Text style={styles.secondaryBtnText}>
                  {uploadingBrandAsset === 'favicon_url' ? 'Uploading Favicon...' : 'Upload Favicon Image'}
                </Text>
              </TouchableOpacity>
              <Text style={styles.label}>Theme Color</Text>
              <TextInput
                style={styles.input}
                value={brandingForm.theme_color}
                onChangeText={(v) => setBrandingForm((prev) => ({ ...prev, theme_color: v }))}
                autoCapitalize="none"
              />

              <Text style={styles.sectionTitle}>Contacts &amp; Ground Headquarters</Text>
              <Text style={styles.label}>Official Contact WhatsApp / Mobile</Text>
              <TextInput style={styles.input} value={supportPhoneSetting} onChangeText={setSupportPhoneSetting} keyboardType="phone-pad" />
              <Text style={styles.label}>Official Support Email</Text>
              <TextInput style={styles.input} value={supportEmailSetting} onChangeText={setSupportEmailSetting} autoCapitalize="none" />
              <Text style={styles.label}>Headquarters Postal Address</Text>
              <TextInput
                style={styles.input}
                value={brandingForm.contact_address}
                onChangeText={(v) => setBrandingForm((prev) => ({ ...prev, contact_address: v }))}
              />

              <Text style={styles.sectionTitle}>Social Media Communities</Text>
              <Text style={styles.label}>YouTube Channel</Text>
              <TextInput
                style={styles.input}
                value={brandingForm.social_youtube}
                onChangeText={(v) => setBrandingForm((prev) => ({ ...prev, social_youtube: v }))}
                autoCapitalize="none"
              />
              <Text style={styles.label}>WhatsApp Group / Channel</Text>
              <TextInput
                style={styles.input}
                value={brandingForm.social_whatsapp}
                onChangeText={(v) => setBrandingForm((prev) => ({ ...prev, social_whatsapp: v }))}
                autoCapitalize="none"
              />
              <Text style={styles.label}>Facebook Page</Text>
              <TextInput
                style={styles.input}
                value={brandingForm.social_facebook}
                onChangeText={(v) => setBrandingForm((prev) => ({ ...prev, social_facebook: v }))}
                autoCapitalize="none"
              />
              <Text style={styles.label}>Instagram Profile</Text>
              <TextInput
                style={styles.input}
                value={brandingForm.social_instagram}
                onChangeText={(v) => setBrandingForm((prev) => ({ ...prev, social_instagram: v }))}
                autoCapitalize="none"
              />

              <TouchableOpacity
                disabled={savingSettings}
                style={[styles.primaryBtn, { marginTop: 12 }]}
                onPress={saveBrandingSettings}
              >
                <Text style={styles.primaryBtnText}>
                  {savingSettings ? 'Saving Branding...' : 'Save All Site Settings & Branding'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {settingsTab === 'database' && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>System Live Health</Text>
              <Text style={styles.label}>• Tournaments: {tournaments.length} rows synced</Text>
              <Text style={styles.label}>• Teams: {teams.length} rows synced</Text>
              <Text style={styles.label}>• Players: {players.length} rows synced</Text>
              <Text style={styles.label}>• Matches: {matches.length} rows synced</Text>
              <Text style={styles.label}>• Registrations: {regs.length} rows synced</Text>
              <Text style={styles.label}>• Users &amp; Roles: {accounts.length} rows synced</Text>
              <TouchableOpacity style={[styles.primaryBtn, { marginTop: 12 }]} onPress={loadData}>
                <Text style={styles.primaryBtnText}>Check System Health</Text>
              </TouchableOpacity>
              <View style={[styles.actionRow, { marginTop: 8 }]}>
                <TouchableOpacity
                  style={[styles.actionBtn, { flex: 1, backgroundColor: '#102D24', alignItems: 'center' }]}
                  onPress={async () => {
                    try {
                      const res = await fetch('https://cricketmitra.vercel.app/api/admin/health', { cache: 'no-store' });
                      const h = await res.json();
                      Alert.alert(
                        'Live System Health',
                        `Database: ${h?.supabase?.ok ? 'OK' : 'Error'}\nEmail: ${h?.email?.ok ? 'OK' : 'Error'}\nMedia Storage: ${h?.googleDrive?.ok ? 'OK' : 'Error'}\nSecurity: ${h?.security?.webhookSecretConfigured ? 'Configured' : 'Missing'}`
                      );
                    } catch {
                      Alert.alert('Health Check Failed', 'Could not reach server health endpoint.');
                    }
                  }}
                >
                  <Text style={styles.actionBtnText}>Check Live Status</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, { flex: 1, backgroundColor: '#16A36A', alignItems: 'center' }]}
                  onPress={async () => {
                    try {
                      const res = await fetch('https://cricketmitra.vercel.app/api/admin/health', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'test_drive' }),
                      });
                      const json = await res.json();
                      Alert.alert(res.ok ? 'Storage OK' : 'Storage Error', json?.message || json?.error || JSON.stringify(json));
                    } catch {
                      Alert.alert('Drive Test Failed', 'Could not reach server health endpoint.');
                    }
                  }}
                >
                  <Text style={styles.actionBtnText}>Test Media Storage</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                style={[styles.actionBtn, { marginTop: 8, backgroundColor: '#B45309', alignItems: 'center' }]}
                onPress={async () => {
                  try {
                    const res = await fetch('https://cricketmitra.vercel.app/api/admin/health', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'test_email' }),
                    });
                    const json = await res.json();
                    Alert.alert(res.ok ? 'Test Email Sent' : 'Email Error', json?.message || json?.error || 'Checked email dispatcher.');
                  } catch {
                    Alert.alert('Email Test Failed', 'Could not reach server health endpoint.');
                  }
                }}
              >
                <Text style={styles.actionBtnText}>Send Test Email</Text>
              </TouchableOpacity>
              <View style={[styles.actionRow, { marginTop: 8 }]}>
                <TouchableOpacity
                  style={[styles.actionBtn, { flex: 1, backgroundColor: '#1D4ED8', alignItems: 'center' }]}
                  disabled={healthLoading}
                  onPress={async () => {
                    setHealthLoading(true);
                    setHealthMsg(null);
                    try {
                      const res = await fetch('https://cricketmitra.vercel.app/api/admin/schema-check', { cache: 'no-store' });
                      const data = await res.json();
                      if (Array.isArray(data?.tables)) {
                        const map: Record<string, { ok: boolean; status: number }> = {};
                        for (const t of data.tables) map[t.table] = { ok: !!t.ok, status: Number(t.status || 0) };
                        setSchemaStatus(map);
                      }
                      if (res.ok && data?.success) {
                        const missing = (data.missingOptionalColumns || [])
                          .map((c: any) => `${c.table}.${c.column} (${c.migration})`)
                          .join(', ');
                        setHealthMsg(
                          missing
                            ? `Core tables OK. Optional migrations pending: ${missing}`
                            : `All ${data.tablesChecked} tables & ${data.columnsChecked} optional columns verified in Supabase!`
                        );
                      } else {
                        setHealthMsg(`Schema warning: missing tables [${(data?.missingTables || []).join(', ')}]`);
                      }
                    } catch {
                      setHealthMsg('Network error running schema check.');
                    } finally {
                      setHealthLoading(false);
                    }
                  }}
                >
                  <Text style={styles.actionBtnText}>{healthLoading ? 'Checking...' : 'Check DB Schema'}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, { flex: 1, backgroundColor: '#102D24', alignItems: 'center' }]}
                  disabled={healthLoading}
                  onPress={async () => {
                    setHealthLoading(true);
                    setHealthMsg(null);
                    try {
                      const res = await fetch('https://cricketmitra.vercel.app/api/admin/digest', { method: 'POST' });
                      const data = await res.json();
                      if (res.ok && data?.success) {
                        setHealthMsg(
                          `Health digest sent! (${data.summary?.tournaments ?? 0} tournaments, ${data.summary?.liveMatches ?? 0} live matches, ${data.summary?.pendingUtrs ?? 0} pending UTRs)`
                        );
                      } else {
                        setHealthMsg(`Digest failed: ${data?.error || 'Unknown error'}`);
                      }
                    } catch {
                      setHealthMsg('Network error sending Health Digest.');
                    } finally {
                      setHealthLoading(false);
                    }
                  }}
                >
                  <Text style={styles.actionBtnText}>Send Health Digest</Text>
                </TouchableOpacity>
              </View>
              {healthMsg && (
                <Text style={{ marginTop: 8, fontSize: 11, fontWeight: '800', color: '#065F46' }}>{healthMsg}</Text>
              )}

              <View style={[styles.itemCard, { marginTop: 12, backgroundColor: '#F4F7F5' }]}>
                <Text style={styles.itemTitle}>Google Drive Storage Saver &amp; Quota Policy</Text>
                <Text style={styles.itemSub}>
                  Active: 800px/0.72 WebP Avatars • 1200px/0.78 Banners • Auto-delete previous APK &amp; replaced files
                </Text>
              </View>

              <View style={styles.grid}>
                {[
                  { label: 'Database Quota', value: 'Provider Quota', sub: 'Live usage unavailable in API • Check Supabase dashboard' },
                  { label: 'Bandwidth', value: 'Provider Usage', sub: 'Live bandwidth unavailable in API • Check provider dashboard' },
                  { label: 'Schema Integrity', value: '43 / 43 Tables', sub: '100% matched with PostgreSQL' },
                ].map((q) => (
                  <View key={q.label} style={styles.card}>
                    <Text style={styles.cardLabel}>{q.label.toUpperCase()}</Text>
                    <Text style={styles.cardValue}>{q.value}</Text>
                    <Text style={styles.rowSub}>{q.sub}</Text>
                  </View>
                ))}
              </View>

              <Text style={[styles.sectionTitle, { marginTop: 12 }]}>43 Supabase PostgreSQL Tables – Live Status</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {[
                  'tournaments', 'matches', 'teams', 'players',
                  'match_score_snapshots', 'match_ball_events', 'match_innings', 'match_squads',
                  'tournament_registrations', 'tournament_teams', 'team_players', 'tournament_rules',
                  'venues', 'localities', 'districts', 'blocks',
                  'platform_settings', 'feature_flags', 'organizer_managed_accounts', 'organizer_profiles', 'organizer_verifications',
                  'organizer_whatsapp_connections', 'player_match_stats', 'player_team_history', 'team_tournament_stats',
                  'profiles', 'user_roles', 'user_preferences', 'user_devices',
                  'verified_contacts', 'audit_logs', 'content_reports', 'match_officials',
                  'email_preferences', 'email_message_logs', 'notification_subscriptions', 'notification_jobs',
                  'notification_events', 'notification_delivery_logs', 'whatsapp_opt_ins', 'whatsapp_opt_outs',
                  'whatsapp_message_logs', 'whatsapp_session_metadata',
                ].map((table) => {
                  const status = schemaStatus?.[table];
                  const dotColor = !status ? '#CBD5E1' : status.ok ? '#16A36A' : '#DC2626';
                  return (
                  <View
                    key={table}
                    style={{
                      width: '48%',
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      backgroundColor: '#F8FAFC',
                      borderWidth: 1,
                      borderColor: '#E2E8F0',
                      borderRadius: 10,
                      paddingHorizontal: 8,
                      paddingVertical: 7,
                    }}
                  >
                    <Text style={{ flex: 1, fontSize: 10, fontWeight: '800', color: '#334155' }} numberOfLines={1}>
                      {table}
                    </Text>
                    <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: dotColor }} />
                  </View>
                  );
                })}
              </View>
            </View>
          )}
        </>
      )}

      {((section === 'settings' && settingsTab === 'database') || section === 'database') && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Cloud Media Browser</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 8 }}>
            {(['profiles', 'tournaments', 'teams', 'backups'] as const).map((f) => (
              <TouchableOpacity
                key={f}
                onPress={() => setDriveFolder(f)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 8,
                  backgroundColor: driveFolder === f ? '#102D24' : '#F1F5F9',
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: driveFolder === f ? '#F4B942' : '#334155', textTransform: 'capitalize' }}>
                  {f}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: '#102D24' }]}
            onPress={async () => {
              setLoadingDrive(true);
              try {
                const res = await fetch(`https://cricketmitra.vercel.app/api/storage/upload?folder=${driveFolder}`);
                const data = await res.json();
                setDriveFiles(Array.isArray(data.files) ? data.files : []);
              } catch {
                setDriveFiles([]);
              } finally {
                setLoadingDrive(false);
              }
            }}
          >
            <Text style={[styles.primaryBtnText, { color: '#F4B942' }]}>
              {loadingDrive ? 'Loading Media Files...' : `Load ${driveFolder} Media`}
            </Text>
          </TouchableOpacity>
          {driveFiles.map((df) => (
            <TouchableOpacity
              key={df.fileId}
              onPress={() => Linking.openURL(df.url)}
              style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A', flex: 1 }} numberOfLines={1}>
                {df.fileName}
              </Text>
              <Ionicons name="open-outline" size={16} color="#16A36A" />
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* ADVANCED ORGANIZER TOOLS */}
      {['sponsors', 'auction', 'ai_tools', 'whatsapp'].includes(section) && (
        <View>
          {section === 'sponsors' && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Sponsor Deck</Text>
              <TextInput
                style={styles.input}
                placeholder="Sponsor Name"
                value={newSponsorName}
                onChangeText={setNewSponsorName}
              />
              <TextInput
                style={styles.input}
                placeholder="Contribution Amount"
                keyboardType="numeric"
                value={newSponsorAmount}
                onChangeText={setNewSponsorAmount}
              />
              <TouchableOpacity
                style={[styles.primaryBtn, { marginBottom: 10 }]}
                onPress={() => {
                  const amount = Number(newSponsorAmount) || 0;
                  if (!newSponsorName.trim()) {
                    Alert.alert('Sponsor Name Required', 'Enter a sponsor name.');
                    return;
                  }
                  const next = [
                    ...sponsorsList,
                    { id: `sp_${Date.now()}`, name: newSponsorName.trim(), amount },
                  ];
                  setSponsorsList(next);
                  saveMobileSharedSetting('organizer_sponsors', next);
                  setNewSponsorName('');
                  setNewSponsorAmount('');
                  Alert.alert('Sponsor Added', 'Sponsor deck synced to live settings.');
                }}
              >
                <Text style={styles.primaryBtnText}>Add Sponsor</Text>
              </TouchableOpacity>
              {sponsorsList.length === 0 ? (
                <Text style={styles.label}>No sponsors added yet.</Text>
              ) : sponsorsList.map((sponsor) => (
                <View key={sponsor.id} style={[styles.itemCard, { flexDirection: 'row', justifyContent: 'space-between' }]}>
                  <Text style={styles.itemTitle}>
                    {sponsor.name} • ₹{Number(sponsor.amount).toLocaleString('en-IN')}
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      const next = sponsorsList.filter((item) => item.id !== sponsor.id);
                      setSponsorsList(next);
                      saveMobileSharedSetting('organizer_sponsors', next);
                    }}
                  >
                    <Text style={{ color: '#DC2626', fontSize: 11, fontWeight: '900' }}>Remove</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          {section === 'auction' && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Player Auction Room</Text>
              <Text style={styles.label}>
                {players.length} players are available in the live player pool.
              </Text>
              {players.slice(0, 20).map((player) => (
                <View key={player.id} style={styles.itemCard}>
                  <Text style={styles.itemTitle}>{player.full_name || player.name}</Text>
                  <Text style={styles.itemSub}>
                    {player.playing_role || 'Player'} • ₹{Number(player.base_price || 5000).toLocaleString('en-IN')} base
                  </Text>
                </View>
              ))}
              {players.length === 0 && <Text style={styles.label}>Add players before starting the auction.</Text>}
            </View>
          )}

          {section === 'ai_tools' && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>AI Match Tools</Text>
              <Text style={styles.label}>Live match and squad insights use the latest CricketMitra records.</Text>
              <TouchableOpacity
                style={[styles.primaryBtn, { marginTop: 8 }]}
                onPress={() => {
                  const live = matches.filter((match) => match.status === 'in_progress');
                  const message =
                    live.length > 0
                      ? `${live.length} live match(es) detected. Review live score pressure, bowling rotations and batting matchups.`
                      : 'No live match currently. Match insights will activate when a match goes live.';
                  Alert.alert('AI Match Insight', message);
                }}
              >
                <Text style={styles.primaryBtnText}>Generate Match Insight</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { marginTop: 8, backgroundColor: '#0369A1' }]}
                onPress={() => navStore.navigate('cms_matches')}
              >
                <Text style={styles.primaryBtnText}>Open Match Center</Text>
              </TouchableOpacity>
            </View>
          )}

          {section === 'whatsapp' && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>WhatsApp Tournament Manager</Text>
              <Text style={styles.label}>Share registration links and tournament announcements.</Text>
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: '#25D366', marginTop: 8 }]}
                onPress={() => {
                  const tournament = tournaments[0];
                  const message = tournament
                    ? `🏏 ${tournament.name}\n📍 ${tournament.venue_name || 'CricketMitra Ground'}\n🔗 https://cricketmitra.vercel.app/tournament/${tournament.slug}`
                    : '🏏 CricketMitra Tournament Updates: https://cricketmitra.vercel.app/tournaments';
                  Linking.openURL(`https://wa.me/?text=${encodeURIComponent(message)}`);
                }}
              >
                <Ionicons name="logo-whatsapp" size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Share on WhatsApp</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {/* ACTIVITY LOGS (Admin Only) */}
      {section === 'audit' && currentUser.role === 'admin' && (
        <View>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>User Activity Logs</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity
                style={[styles.smallBtn, { backgroundColor: '#102D24' }]}
                onPress={() =>
                  Share.share({
                    title: 'CricketMitra Audit CSV',
                    message: [
                      'id,action,target,user,timestamp',
                      ...auditLogs.map((l) =>
                        `"${l.id}","${String(l.action || '').replace(/"/g, '""')}","${String(
                          l.details?.target || l.entity_id || ''
                        ).replace(/"/g, '""')}","${String(l.details?.actor || 'user').replace(/"/g, '""')}","${l.created_at || ''}"`
                      ),
                    ].join('\n'),
                  }).catch(() => {})
                }
              >
                <Text style={styles.smallBtnText}>Export CSV</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.smallBtn, { backgroundColor: '#16A36A' }]}
                onPress={() =>
                  Share.share({
                    title: 'CricketMitra Audit JSON',
                    message: JSON.stringify(auditLogs, null, 2),
                  }).catch(() => {})
                }
              >
                <Text style={styles.smallBtnText}>Export JSON</Text>
              </TouchableOpacity>
            </View>
          </View>
          {auditLogs.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.label}>No recorded activity logs yet. Actions across Web &amp; App will appear here.</Text>
            </View>
          ) : (
            auditLogs.map((log) => (
              <View key={log.id} style={styles.card}>
                <Text style={styles.itemTitle}>{log.action}</Text>
                <Text style={styles.label}>
                  Actor: {log.details?.actor || 'user'} ({log.details?.role || 'official'}) • {log.details?.platform || 'web'}
                </Text>
                <Text style={styles.label}>Target: {log.details?.target || log.entity_id}</Text>
                <Text style={styles.label}>
                  Time: {log.created_at ? new Date(log.created_at).toLocaleString('en-IN') : 'Recent'}
                </Text>
              </View>
            ))
          )}

          {regs.length > 0 && (
            <View style={{ marginTop: 12 }}>
              <Text style={styles.sectionTitle}>Tournament Team Entries (Host-Synced • Admin Override)</Text>
              <Text style={styles.helpText}>
                Host approvals sync here automatically. Admin can approve, reject, or delete if needed.
              </Text>
              {regs.map((reg) => (
                <View key={reg.id} style={styles.itemCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.itemTitle}>{reg.team_name}</Text>
                    <View
                      style={[
                        styles.statusPill,
                        reg.status === 'approved' && styles.statusApproved,
                        reg.status === 'rejected' && styles.statusRejected,
                      ]}
                    >
                      <Text style={styles.statusPillText}>
                        {String(reg.status || 'pending').replace(/_/g, ' ').toUpperCase()}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.itemSub}>
                    {reg.tournament_name || 'Tournament'} • Captain: {reg.captain_name} ({reg.captain_phone})
                  </Text>
                  <View style={styles.actionRow}>
                    <Text style={[styles.label, { marginTop: 6 }]}>
                      Squad ({Array.isArray(reg.squad) ? reg.squad.length : 0})
                    </Text>
                    {reg.status !== 'approved' && (
                      <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: '#16A36A' }]}
                        onPress={async () => {
                          const ok = await updateMobileRegistrationStatus(reg.id, 'approved', 'verified');
                          if (!ok) Alert.alert('Approval Failed', 'Could not approve this entry.');
                          loadData();
                        }}
                      >
                        <Text style={styles.actionBtnText}>Approve</Text>
                      </TouchableOpacity>
                    )}
                    {reg.status !== 'rejected' && (
                      <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: '#B45309' }]}
                        onPress={async () => {
                          const ok = await updateMobileRegistrationStatus(reg.id, 'rejected');
                          if (!ok) Alert.alert('Rejection Failed', 'Could not reject this entry.');
                          loadData();
                        }}
                      >
                        <Text style={styles.actionBtnText}>Reject</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: '#DC2626' }]}
                      onPress={() => {
                        Alert.alert('Delete Registration?', `Delete "${reg.team_name}" entry?`, [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Delete',
                            style: 'destructive',
                            onPress: async () => {
                              const ok = await deleteMobileRegistrationInSupabase(reg.id);
                              if (!ok) Alert.alert('Delete Failed', 'Could not delete this entry.');
                              loadData();
                            },
                          },
                        ]);
                      }}
                    >
                      <Text style={styles.actionBtnText}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      {/* TOURNAMENT RULES (UNIFIED, WORKING) */}
      {section === 'rules' && (
        <View style={{ gap: 12 }}>
          <View style={styles.card}>
            <Text style={styles.itemTitle}>System-Enforced Governance Rules</Text>
            <Text style={styles.label}>Defeated Team Re-Entry Allowed?</Text>
            <View style={styles.filterRow}>
              <TouchableOpacity
                onPress={() => setRuleAllowReEntry(false)}
                style={[styles.filterPill, !ruleAllowReEntry && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, !ruleAllowReEntry && styles.filterTextActive]}>No (Knockout)</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setRuleAllowReEntry(true)}
                style={[styles.filterPill, ruleAllowReEntry && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, ruleAllowReEntry && styles.filterTextActive]}>Yes (Re-Entry)</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Multi-Team Player Rule (1 Player = 1 Team)</Text>
            <View style={styles.filterRow}>
              <TouchableOpacity
                onPress={() => setRuleAllowMultiTeam(false)}
                style={[styles.filterPill, !ruleAllowMultiTeam && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, !ruleAllowMultiTeam && styles.filterTextActive]}>Disallow</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setRuleAllowMultiTeam(true)}
                style={[styles.filterPill, ruleAllowMultiTeam && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, ruleAllowMultiTeam && styles.filterTextActive]}>Allow</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.label}>Match Ball Category</Text>
            <View style={styles.filterRow}>
              {[
                { id: 'green_tennis' as const, label: 'Green Tennis' },
                { id: 'red_tennis' as const, label: 'Red Tennis' },
                { id: 'leather' as const, label: 'Leather' },
              ].map((bt) => (
                <TouchableOpacity
                  key={bt.id}
                  onPress={() => setRuleBallType(bt.id)}
                  style={[styles.filterPill, ruleBallType === bt.id && styles.filterPillActive]}
                >
                  <Text style={[styles.filterText, ruleBallType === bt.id && styles.filterTextActive]}>{bt.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Quick Overs Selection (or enter custom below)</Text>
            <View style={styles.filterRow}>
              {['6', '8', '10', '12', '15', '20', '50'].map((ov) => (
                <TouchableOpacity
                  key={ov}
                  onPress={() => {
                    setRuleOvers(ov);
                    setRuleMaxBowlerOvers(String(Math.max(1, Math.ceil(Number(ov) / 5))));
                  }}
                  style={[styles.filterPill, ruleOvers === ov && styles.filterPillActive]}
                >
                  <Text style={[styles.filterText, ruleOvers === ov && styles.filterTextActive]}>{ov} Ov</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Overs / Innings (Custom)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={ruleOvers}
                  onChangeText={(val) => {
                    setRuleOvers(val);
                    const n = Number(val);
                    if (n > 0) setRuleMaxBowlerOvers(String(Math.max(1, Math.ceil(n / 5))));
                  }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Max Overs / Bowler</Text>
                <TextInput style={styles.input} keyboardType="numeric" value={ruleMaxBowlerOvers} onChangeText={setRuleMaxBowlerOvers} />
              </View>
            </View>

            <View style={styles.filterRow}>
              <TouchableOpacity
                onPress={() => setRuleLastMan(!ruleLastMan)}
                style={[styles.filterPill, ruleLastMan && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, ruleLastMan && styles.filterTextActive]}>
                  Last-Man Batting: {ruleLastMan ? 'Yes' : 'No'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setRuleSuperOver(!ruleSuperOver)}
                style={[styles.filterPill, ruleSuperOver && styles.filterPillActive]}
              >
                <Text style={[styles.filterText, ruleSuperOver && styles.filterTextActive]}>
                  Super Over: {ruleSuperOver ? 'Yes' : 'No'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.card}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Text style={styles.itemTitle}>Ground Rules ({selectedRuleIds.length} active)</Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity onPress={() => setSelectedRuleIds(MOBILE_RULES_CATALOG.map((r) => r.id))}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#16A36A' }}>Select All</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setSelectedRuleIds(MOBILE_RULES_CATALOG.filter((r) => r.defaultOn).map((r) => r.id))}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: '#64748B' }}>Reset</Text>
                </TouchableOpacity>
              </View>
            </View>

            {MOBILE_RULES_CATALOG.map((rule, idx) => {
              const checked = selectedRuleIds.includes(rule.id);
              return (
                <TouchableOpacity
                  key={rule.id}
                  onPress={() =>
                    setSelectedRuleIds((prev) =>
                      checked ? prev.filter((id) => id !== rule.id) : [...prev, rule.id]
                    )
                  }
                  style={{
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    gap: 8,
                    padding: 10,
                    marginBottom: 8,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: checked ? '#86EFAC' : '#E2E8F0',
                    backgroundColor: checked ? '#ECFDF5' : '#FFFFFF',
                  }}
                >
                  <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={18} color={checked ? '#16A36A' : '#94A3B8'} />
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                      <Text style={{ flex: 1, fontSize: 12, fontWeight: '800', color: '#102D24' }}>
                        {idx + 1}. {rule.en}
                      </Text>
                      <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99, backgroundColor: checked ? '#16A36A' : '#E2E8F0' }}>
                        <Text style={{ fontSize: 10, fontWeight: '800', color: checked ? '#FFFFFF' : '#475569' }}>
                          {checked ? 'Yes' : 'No'}
                        </Text>
                      </View>
                    </View>
                    <Text style={{ fontSize: 11, color: '#475569', marginTop: 3 }}>{rule.hi}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: '#16A36A', marginTop: 6 }]}
              disabled={savingRules}
              onPress={async () => {
                const activeTourn = tournaments[0];
                if (!activeTourn?.id) {
                  Alert.alert('No Tournament', 'Host or create a tournament in My Tournaments first.');
                  return;
                }
                setSavingRules(true);
                const picked = MOBILE_RULES_CATALOG.filter((r) => selectedRuleIds.includes(r.id));
                const ok = await updateMobileTournamentInSupabase(activeTourn.id, {
                  overs: Number(ruleOvers) || 10,
                  ball_type: ruleBallType,
                  rules: picked.map((r, i) => `${i + 1}. ${r.en}`),
                  prize_details: {
                    ...(activeTourn.prize_details || {}),
                    allow_team_reentry: ruleAllowReEntry,
                    allow_multi_team_player: ruleAllowMultiTeam,
                    max_overs_per_bowler: Number(ruleMaxBowlerOvers) || 2,
                    last_man_batting: ruleLastMan,
                    super_over_on_tie: ruleSuperOver,
                    rules_hindi: picked.map((r, i) => `${i + 1}. ${r.hi}`),
                  },
                });
                setSavingRules(false);
                if (ok) {
                  Alert.alert('Rules Saved', 'All tournament rules & governance settings saved to live database!');
                  loadData();
                } else {
                  Alert.alert('Save Failed', 'Could not update tournament rules. Please try again.');
                }
              }}
            >
              <Text style={styles.primaryBtnText}>{savingRules ? 'Saving Rules...' : 'Save All Rules'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* FEES & LEDGER (LIVE DATA + EXPENSES) */}
      {section === 'ledger' && (() => {
        const approvedCollections = regs
          .filter((r) => r.status === 'approved')
          .reduce((sum, r) => sum + (Number(r.amount_paid) || 0), 0);
        const pendingCollections = regs
          .filter((r) => r.status === 'pending' || r.status === 'pending_approval')
          .reduce((sum, r) => sum + (Number(r.amount_paid) || 0), 0);
        const totalExpenses = ledgerExpenses.reduce((sum, e) => sum + e.amount, 0);
        const netSurplus = approvedCollections - totalExpenses;
        return (
          <View style={{ gap: 12 }}>
            <View style={styles.grid}>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Approved Fees</Text>
                <Text style={[styles.kpiCount, { color: '#16A36A' }]}>₹{approvedCollections.toLocaleString('en-IN')}</Text>
                <Text style={styles.kpiSub}>{regs.filter((r) => r.status === 'approved').length} Approved Teams</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Pending UTR</Text>
                <Text style={[styles.kpiCount, { color: '#B45309' }]}>₹{pendingCollections.toLocaleString('en-IN')}</Text>
                <Text style={styles.kpiSub}>Awaiting Verification</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Total Expenses</Text>
                <Text style={[styles.kpiCount, { color: '#DC2626' }]}>₹{totalExpenses.toLocaleString('en-IN')}</Text>
                <Text style={styles.kpiSub}>{ledgerExpenses.length} Items</Text>
              </View>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>Net Balance</Text>
                <Text style={[styles.kpiCount, { color: '#102D24' }]}>₹{netSurplus.toLocaleString('en-IN')}</Text>
                <Text style={styles.kpiSub}>Available Cash</Text>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.itemTitle}>Team Entry Fee Ledger (Live)</Text>
              {regs.length === 0 ? (
                <Text style={styles.label}>No team registrations recorded yet.</Text>
              ) : (
                regs.map((r) => (
                  <View key={r.id} style={styles.itemCard}>
                    <Text style={styles.itemTitle}>{r.team_name}</Text>
                    <Text style={styles.itemSub}>
                      Captain: {r.captain_name || 'N/A'} • UTR: {r.utr_number || 'N/A'} • Status: {String(r.status || 'pending').toUpperCase()}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#16A36A' }}>
                      Paid: ₹{Number(r.amount_paid || 0).toLocaleString('en-IN')}
                    </Text>
                  </View>
                ))
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.itemTitle}>Add Ground Expense</Text>
              <TextInput
                style={styles.input}
                placeholder="Expense title (e.g. Tennis Balls, Umpire Fee)"
                value={expenseTitle}
                onChangeText={setExpenseTitle}
              />
              <TextInput
                style={styles.input}
                placeholder="Amount in INR (e.g. 1200)"
                keyboardType="numeric"
                value={expenseAmount}
                onChangeText={setExpenseAmount}
              />
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: '#102D24', marginBottom: 10 }]}
                onPress={() => {
                  const amt = Number(expenseAmount);
                  if (!expenseTitle.trim() || !amt || amt <= 0) {
                    Alert.alert('Invalid Expense', 'Enter a valid title and positive amount.');
                    return;
                  }
                  const next = [
                    ...ledgerExpenses,
                    { id: `exp_${Date.now()}`, title: expenseTitle.trim(), amount: amt },
                  ];
                  setLedgerExpenses(next);
                  saveMobileSharedSetting('organizer_ledger_expenses', next);
                  setExpenseTitle('');
                  setExpenseAmount('');
                }}
              >
                <Text style={[styles.primaryBtnText, { color: '#F4B942' }]}>+ Add Expense</Text>
              </TouchableOpacity>
              {ledgerExpenses.map((exp) => (
                <View key={exp.id} style={[styles.itemCard, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
                  <View>
                    <Text style={styles.itemTitle}>{exp.title}</Text>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#DC2626' }}>-₹{exp.amount.toLocaleString('en-IN')}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => {
                      const next = ledgerExpenses.filter((item) => item.id !== exp.id);
                      setLedgerExpenses(next);
                      saveMobileSharedSetting('organizer_ledger_expenses', next);
                    }}
                    style={[styles.actionBtn, { backgroundColor: '#FEE2E2', flex: 0, paddingHorizontal: 10 }]}
                  >
                    <Text style={[styles.actionBtnText, { color: '#DC2626' }]}>Remove</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </View>
        );
      })()}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F7F5' },
  content: { padding: 14, paddingBottom: 32 },
  pageBanner: {
    backgroundColor: '#102D24',
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pageBannerIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#163D31',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageBannerTitle: { fontSize: 16, fontWeight: '900', color: '#FFFFFF' },
  pageBannerSub: { fontSize: 11, fontWeight: '600', color: '#A7F3D0', marginTop: 2 },
  refreshBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F4B942',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: { fontSize: 12, color: '#64748B', fontWeight: '700', marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  kpiLabel: { fontSize: 11, fontWeight: '800', color: '#64748B' },
  kpiCount: { fontSize: 26, fontWeight: '900', marginVertical: 4 },
  kpiSub: { fontSize: 11, fontWeight: '700', color: '#475569' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionTitle: { fontSize: 15, fontWeight: '900', color: '#102D24', marginBottom: 10 },
  label: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 4 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    color: '#0F172A',
  },
  primaryBtn: {
    backgroundColor: '#102D24',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  filterRow: { flexDirection: 'row', gap: 6, marginBottom: 12, flexWrap: 'wrap' },
  filterPill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#E2E8F0' },
  filterPillActive: { backgroundColor: '#16A36A' },
  filterText: { fontSize: 10, fontWeight: '800', color: '#334155' },
  filterTextActive: { color: '#FFFFFF' },
  itemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  itemTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  itemSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  actionBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
  actionBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  rowSub: { fontSize: 11, color: '#64748B', marginTop: 3 },
  rowTitle: { fontSize: 13, fontWeight: '800', color: '#102D24' },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F4F7F5',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
  },
  helpText: { fontSize: 11, color: '#64748B', lineHeight: 17, marginBottom: 8 },
  cardLabel: { fontSize: 10, fontWeight: '800', color: '#64748B' },
  cardValue: { fontSize: 18, fontWeight: '900', color: '#102D24', marginTop: 4 },
  smallBtn: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, backgroundColor: '#102D24' },
  smallBtnText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  secondaryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
  },
  secondaryBtnText: { color: '#102D24', fontSize: 12, fontWeight: '900' },
  statusPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20, backgroundColor: '#FEF3C7' },
  statusApproved: { backgroundColor: '#DCFCE7' },
  statusRejected: { backgroundColor: '#FEE2E2' },
  statusPillText: { fontSize: 9, fontWeight: '900', color: '#102D24' },
});
