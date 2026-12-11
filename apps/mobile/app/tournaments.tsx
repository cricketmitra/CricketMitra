import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  RefreshControl,
  Share,
  Linking,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { calculateDlsTarget } from '@cricketmitra/shared';
import { cricketStore, MobileTournament } from '../lib/cricketStore';
import { authStore } from '../lib/authStore';
import { navStore } from '../lib/navStore';
import TournamentFormModal from '../components/TournamentFormModal';
import {
  insertSupabaseRegistration,
  createMobileManagedAccount,
  createMobileTournamentInSupabase,
  uploadMobileMediaToDrive,
  fetchMobileTournaments,
  fetchMobileRegistrations,
  fetchMobileMatches,
  updateMobileTournamentInSupabase,
  deleteMobileTournamentInSupabase,
  updateMobileRegistrationStatus,
  updateMobileRegistrationInSupabase,
  deleteMobileRegistrationInSupabase,
  manageMobileEntity,
  fetchMobileSharedSetting,
  saveMobileSharedSetting,
} from '../lib/supabaseMobile';

export default function MobileTournamentsScreen() {
  const [currentUser, setCurrentUser] = useState(authStore.getCurrentUser());
  useEffect(() => authStore.subscribe(setCurrentUser), []);
  useEffect(() => {
    const pending = navStore.consumePendingAction();
    if (pending === 'host_create_tournament') setShowHostModal(true);
    return navStore.subscribeAction((act) => {
      if (act === 'host_create_tournament') setShowHostModal(true);
    });
  }, []);
  const canHostTournament = currentUser.role === 'host' || currentUser.role === 'admin';
  const canJoinTournament = currentUser.role === 'captain' || currentUser.role === 'host' || currentUser.role === 'admin';

  const [filter, setFilter] = useState<'all' | 'ongoing' | 'registration_open' | 'my_hosted' | 'pending' | 'rejected'>('all');
  const [selectedTournament, setSelectedTournament] = useState<(MobileTournament & { raw?: any; winnerTrophy?: string; manOfTheSeries?: string }) | null>(null);
  const [hubTab, setHubTab] = useState<'overview' | 'teams' | 'matches' | 'points' | 'manage'>('overview');
  const [editingTournament, setEditingTournament] = useState<any | null>(null);
  const [allRegs, setAllRegs] = useState<any[]>([]);
  const [allMatches, setAllMatches] = useState<any[]>([]);
  const [editingReg, setEditingReg] = useState<any | null>(null);
  const [editingMatch, setEditingMatch] = useState<any | null>(null);
  const [ledgerExpenses, setLedgerExpenses] = useState<Array<{ id: string; title: string; amount: number }>>([]);
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [sponsorsList, setSponsorsList] = useState<Array<{ id: string; name: string; amount: number }>>([]);
  const [sponsorName, setSponsorName] = useState('');
  const [sponsorAmount, setSponsorAmount] = useState('');
  const [tossResult, setTossResult] = useState<string | null>(null);
  const [dlsRuns, setDlsRuns] = useState('150');
  const [dlsOrigOvers, setDlsOrigOvers] = useState('20');
  const [dlsRevOvers, setDlsRevOvers] = useState('12');
  const [dlsWickets, setDlsWickets] = useState('2');
  const [rulesLangTab, setRulesLangTab] = useState<'en' | 'hi'>('en');
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Team Registration Form State
  const [teamName, setTeamName] = useState('');
  const [teamCity, setTeamCity] = useState('');
  const [teamLogoUrl, setTeamLogoUrl] = useState('');
  const [captainName, setCaptainName] = useState('');
  const [captainPhone, setCaptainPhone] = useState('');
  const [captainLoginId, setCaptainLoginId] = useState('');
  const [captainPassword, setCaptainPassword] = useState('');
  const [squadCsv, setSquadCsv] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [isReEntry, setIsReEntry] = useState(false);
  const [remoteTournaments, setRemoteTournaments] = useState<MobileTournament[]>([]);

  // Host Tournament Modal State (100% parity with Web /dashboard/tournaments/new)
  const PRESET_RULES_CATALOG: Array<{ id: string; en: string; hi: string; defaultOn: boolean }> = [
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

  const [showHostModal, setShowHostModal] = useState(false);
  const [hostSubmitting, setHostSubmitting] = useState(false);
  const [hostTitle, setHostTitle] = useState('');
  const [hostVenue, setHostVenue] = useState('');
  const [hostFormat, setHostFormat] = useState<'T10' | 'T15' | 'T20' | 'ODI'>('T20');
  const [hostBallType, setHostBallType] = useState<'green_tennis' | 'red_tennis' | 'leather'>('green_tennis');
  const [hostOvers, setHostOvers] = useState('20');
  const [hostMaxBowlerOvers, setHostMaxBowlerOvers] = useState('4');
  const [hostLastManBatting, setHostLastManBatting] = useState(false);
  const [hostSuperOver, setHostSuperOver] = useState(true);
  const [hostTeamLimit, setHostTeamLimit] = useState('');
  const [hostEntryFee, setHostEntryFee] = useState('');
  const [hostFirstPrize, setHostFirstPrize] = useState('');
  const [hostSecondPrize, setHostSecondPrize] = useState('');
  const [hostContactPhone, setHostContactPhone] = useState(authStore.getCurrentUser().phone || '');
  const [hostUpiId, setHostUpiId] = useState('');
  const [hostStartDate, setHostStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [hostEndDate, setHostEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [hostBannerUrl, setHostBannerUrl] = useState('');
  const [hostAllowReEntry, setHostAllowReEntry] = useState(false);
  const [hostAllowMultiTeam, setHostAllowMultiTeam] = useState(false);
  const [selectedRuleIds, setSelectedRuleIds] = useState<string[]>(
    PRESET_RULES_CATALOG.filter((r) => r.defaultOn).map((r) => r.id)
  );
  const [extraCustomRule, setExtraCustomRule] = useState('');

  const shareTournament = async (t: MobileTournament, viaWhatsApp = false) => {
    const slug = t.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const msg = `🏆 *${t.name}*\n📍 Venue: ${t.locality}\n📅 Dates: ${t.dates}\n🏏 Format: ${t.overs} (${t.ballType} Ball)\n💰 Entry Fee: ${t.entryFee} • 1st Prize: ${t.prize}\n\nRegister your team on CricketMitra:\nhttps://cricketmitra.vercel.app/tournaments`;
    if (viaWhatsApp) {
      const url = `whatsapp://send?text=${encodeURIComponent(msg)}`;
      const supported = await Linking.canOpenURL(url).catch(() => false);
      if (supported) {
        await Linking.openURL(url);
        return;
      }
    }
    await Share.share({ title: t.name, message: `${msg}\n(${slug})` }).catch(() => {});
  };

  const pickPosterImage = async (target: 'tournament' | 'team') => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Required', 'Please allow photo library access to upload a poster or logo.');
      return;
    }
    const pick = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: target === 'tournament' ? [16, 9] : [1, 1],
      quality: 0.65,
      base64: true,
    });
    if (!pick.canceled && pick.assets?.[0]?.base64) {
      const up = await uploadMobileMediaToDrive({
        fileName: `${target}_${Date.now()}.jpg`,
        mimeType: 'image/jpeg',
        folder: target === 'tournament' ? 'tournaments' : 'teams',
        base64Data: pick.assets[0].base64,
      });
      if (up.success && up.url) {
        if (target === 'tournament') setHostBannerUrl(up.url);
        else setTeamLogoUrl(up.url);
      } else {
        Alert.alert('Upload Failed', up.error || 'Could not upload image.');
      }
    }
  };

  const handleHostTournament = async () => {
    if (!hostTitle.trim() || !hostVenue.trim() || !hostContactPhone.trim()) {
      Alert.alert('Missing Details', 'Please enter Tournament Title, Ground/Venue, and Contact Mobile.');
      return;
    }
    setHostSubmitting(true);
    const pickedRules = PRESET_RULES_CATALOG.filter((r) => selectedRuleIds.includes(r.id));
    const enRules = pickedRules.map((r, i) => `${i + 1}. ${r.en}`);
    const hiRules = pickedRules.map((r, i) => `${i + 1}. ${r.hi}`);
    if (extraCustomRule.trim()) {
      enRules.push(`${enRules.length + 1}. ${extraCustomRule.trim()}`);
      hiRules.push(`${hiRules.length + 1}. ${extraCustomRule.trim()}`);
    }
    const res = await createMobileTournamentInSupabase({
      name: hostTitle.trim(),
      venue_name: hostVenue.trim(),
      entry_fee: Number(hostEntryFee) || 0,
      prize_first: Number(hostFirstPrize) || 0,
      prize_second: Number(hostSecondPrize) || 0,
      overs: Number(hostOvers) || 20,
      ball_type: hostBallType,
      contact_number: hostContactPhone.trim(),
      format: 'knockout',
      match_type: hostFormat,
      team_limit: Number(hostTeamLimit) || 16,
      start_date: hostStartDate.trim(),
      end_date: hostEndDate.trim(),
      banner_url: hostBannerUrl || undefined,
      rules: enRules,
      prize_details: {
        first_prize: Number(hostFirstPrize) || 0,
        second_prize: Number(hostSecondPrize) || 0,
        organizer_upi_id: hostUpiId.trim() || undefined,
        allow_team_reentry: hostAllowReEntry,
        allow_multi_team_player: hostAllowMultiTeam,
        max_overs_per_bowler: Number(hostMaxBowlerOvers) || 2,
        last_man_batting: hostLastManBatting,
        super_over_on_tie: hostSuperOver,
        lbw_rule: selectedRuleIds.includes('no_lbw') ? 'no_lbw' : 'icc_lbw',
        free_hit_rule: selectedRuleIds.includes('free_hit'),
        rules_hindi: hiRules,
      },
      description: `${hostTitle.trim()} at ${hostVenue.trim()}`,
    });
    setHostSubmitting(false);
    if (res.success) {
      setShowHostModal(false);
      setHostTitle('');
      setHostVenue('');
      setHostBannerUrl('');
      loadRemoteTournaments();
      Alert.alert('Tournament Published', 'Your tournament is now live on CricketMitra!');
    } else {
      Alert.alert('Publish Failed', res.error || 'Could not create tournament. Please try again.');
    }
  };

  const loadRemoteTournaments = useCallback(async () => {
    try {
      const [rows, regs, matchesData, sharedLedger, sharedSponsors] = await Promise.all([
        fetchMobileTournaments(),
        fetchMobileRegistrations(),
        fetchMobileMatches(),
        fetchMobileSharedSetting<Array<{ id: string; title: string; amount: number }>>('organizer_ledger_expenses'),
        fetchMobileSharedSetting<Array<{ id: string; name: string; amount: number }>>('organizer_sponsors'),
      ]);
      if (Array.isArray(regs)) setAllRegs(regs);
      if (Array.isArray(matchesData)) setAllMatches(matchesData);
      if (Array.isArray(sharedLedger)) setLedgerExpenses(sharedLedger);
      if (Array.isArray(sharedSponsors)) setSponsorsList(sharedSponsors);
      if (rows && rows.length > 0) {
        const visibleRows = canHostTournament
          ? rows
          : rows.filter(
              (t: any) =>
                t.status !== 'draft' &&
                t.status !== 'pending_approval' &&
                t.status !== 'cancelled' &&
                t.status !== 'rejected' &&
                t.status !== 'hidden'
            );
        const mapped = visibleRows.map((t: any) => {
          const tRegs = (regs || []).filter(
            (r: any) => r.tournament_id === t.id && r.status === 'approved'
          );
          const pd = t.prize_details || {};
          return {
            id: t.id,
            name: t.name,
            locality: t.venue_name || 'Local Ground',
            dates: `${t.start_date || ''} – ${t.end_date || ''}`,
            status:
              t.status === 'in_progress' || t.status === 'ongoing'
                ? ('ongoing' as const)
                : t.status === 'completed'
                ? ('completed' as const)
                : ('registration_open' as const),
            prize: `₹${Number(t.prize_first || 0).toLocaleString('en-IN')}`,
            entryFee: `₹${Number(t.entry_fee || 0).toLocaleString('en-IN')}`,
            advanceDeposit: Number(pd.advance_deposit_fee || 0),
            organizerUpiId: pd.organizer_upi_id || '',
            teamLimit: Number(t.team_limit || 16),
            overs: `${t.overs || 12} Overs`,
            ballType: String(t.ball_type || '').toLowerCase().includes('leather') ? ('Leather' as const) : ('Tennis' as const),
            hostName: t.organizer_name || 'Tournament Host',
            hostPhone: t.contact_number || '',
            winnerTrophy: pd.winner_trophy || 'Champion Trophy',
            manOfTheSeries: pd.man_of_the_series || 'Trophy + Cash Award',
            raw: t,
            rules: {
              allowReEntry: Boolean(pd.allow_team_reentry ?? t.allow_team_reentry),
              allowMultiTeamPlayer: Boolean(pd.allow_multi_team_player ?? t.allow_multi_team_player_in_same_tournament),
              allowMultiTournamentPlayer: true,
              maxSquadSize: 16,
              minSquadSize: 11,
            },
            teamsCount: t.team_limit || 16,
            registeredTeams: tRegs.map((r: any) => ({
              id: r.id,
              name: r.team_name,
              captain: r.captain_name,
              captainPhone: r.captain_phone || '',
              isReEntry: false,
              utrNumber: r.utr_number,
              rejectionReason: r.status === 'rejected' ? r.notes : undefined,
              status:
                r.status === 'approved'
                  ? 'approved'
                  : r.status === 'rejected'
                  ? 'rejected'
                  : 'pending',
            })),
          };
        });
        setRemoteTournaments(mapped);
      }
    } catch {
      // Fallback to local cricketStore
    }
  }, []);

  useEffect(() => {
    loadRemoteTournaments();
    const timer = setInterval(() => {
      loadRemoteTournaments();
    }, 15000);
    return () => clearInterval(timer);
  }, [loadRemoteTournaments]);

  const tournaments =
    remoteTournaments.length > 0 ? remoteTournaments : cricketStore.getAllTournaments();

  const filteredTournaments = tournaments.filter((t: any) => {
    const rawStatus = String(t.raw?.status || t.status || '');
    if (filter === 'all') {
      if (currentUser.role === 'admin') return true;
      return rawStatus !== 'draft' && rawStatus !== 'pending_approval' && rawStatus !== 'cancelled' && rawStatus !== 'rejected';
    }
    if (filter === 'pending') return rawStatus === 'draft' || rawStatus === 'pending_approval';
    if (filter === 'rejected') return rawStatus === 'cancelled' || rawStatus === 'rejected';
    if (filter === 'my_hosted') {
      const pd = t.raw?.prize_details || {};
      const loginId = String(currentUser.username || '').trim().toLowerCase();
      const phone10 = String(currentUser.phone || '').replace(/\D/g, '').slice(-10);
      const pdLogin = String(pd.organizer_login_id || '').trim().toLowerCase();
      const pdPhone = String(pd.organizer_phone || t.raw?.contact_number || '').replace(/\D/g, '').slice(-10);
      return (loginId && pdLogin === loginId) || (phone10 && pdPhone && pdPhone === phone10);
    }
    return t.status === filter;
  });

  const handleRegisterTeam = async () => {
    if (!selectedTournament) return;
    if (!teamName.trim() || !captainName.trim() || !captainPhone.trim()) {
      Alert.alert('Required Fields', 'Please enter team name, captain name, and phone number.');
      return;
    }
    if ((selectedTournament.advanceDeposit || 0) > 0 && utrNumber.trim().length < 8) {
      Alert.alert(
        'Mandatory Advance UTR Required',
        `Organizer requires minimum advance ₹${selectedTournament.advanceDeposit} via UPI (${selectedTournament.organizerUpiId || 'sarotiya.sports@upi'}). Please enter your 12-digit UTR reference.`
      );
      return;
    }

    const submitMobileReg = async () => {
      const result = cricketStore.registerTeamForTournament(
        selectedTournament.id,
        teamName.trim(),
        captainName.trim(),
        captainPhone.trim(),
        isReEntry
      );
      if (!result.success) {
        Alert.alert('Registration Blocked', result.message || 'Unable to register team.');
        return;
      }
      const hasUtr = utrNumber.trim().length > 0;
      const numericEntryFee = Number(String(selectedTournament.entryFee).replace(/[^0-9.]/g, '')) || 0;
      const paidAmt = hasUtr
        ? (selectedTournament.advanceDeposit || 0) > 0
          ? selectedTournament.advanceDeposit!
          : numericEntryFee
        : 0;
      const parsedSquad = squadCsv
        .split(/[\n,]+/)
        .map((n) => n.trim())
        .filter(Boolean)
        .map((name) => ({ name, role: 'All-Rounder' }));

      const savedRemote = await insertSupabaseRegistration({
        tournament_id: selectedTournament.id,
        team_name: teamName.trim(),
        captain_name: captainName.trim(),
        captain_phone: captainPhone.trim(),
        city_village: teamCity.trim() || selectedTournament.locality,
        logo_url: teamLogoUrl || undefined,
        squad: parsedSquad.length > 0 ? parsedSquad : undefined,
        utr_number: utrNumber.trim() || 'CASH_ON_GROUND',
        payment_method: hasUtr ? 'upi' : 'cash',
        amount_paid: paidAmt,
        payment_status: hasUtr ? 'verified' : 'pay_on_ground',
        notes: isReEntry ? '[RE-ENTRY] Registered via Mobile App' : 'Registered via Mobile App',
        isReEntry,
      });
      if (!savedRemote.ok) {
        Alert.alert(
          'Registration Error',
          savedRemote.error || 'Could not submit registration.'
        );
        return;
      }
      if (captainLoginId.trim() && captainPassword.trim().length >= 6) {
        await createMobileManagedAccount({
          role: 'team_manager',
          name: `${captainName.trim()} (${teamName.trim()})`,
          username: captainLoginId.trim().toLowerCase(),
          password: captainPassword.trim(),
          phone: captainPhone.trim(),
          tournamentName: selectedTournament.name,
        });
      }
      setShowRegisterModal(false);
      setSelectedTournament(null);
      setTeamName('');
      setTeamCity('');
      setTeamLogoUrl('');
      setSquadCsv('');
      setCaptainName('');
      setCaptainPhone('');
      setCaptainLoginId('');
      setCaptainPassword('');
      setUtrNumber('');
      setIsReEntry(false);
      Alert.alert('Submitted', result.message || 'Team registration submitted for Organizer review!');
    };

    if (isReEntry && !selectedTournament.rules.allowReEntry) {
      Alert.alert(
        '⚠️ Tournament Rule Warning',
        'Strict Knockout is active (Team Re-Entry is disabled). Do you want to break/override this rule (Organizer authorized)?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Break Rule (Override)', style: 'destructive', onPress: submitMobileReg },
        ]
      );
      return;
    }

    await submitMobileReg();
  };

  return (
    <View style={styles.container}>
      {!selectedTournament ? (
        <>
      {/* Filter Tabs + Host CTA (CricHeroes-style) */}
      <View style={[styles.filterRow, { flexWrap: 'wrap', alignItems: 'center' }]}>
        {(currentUser.role === 'admin'
          ? [
              { id: 'all' as const, label: `All (${tournaments.length})` },
              { id: 'pending' as const, label: 'Pending' },
              { id: 'ongoing' as const, label: 'Live' },
              { id: 'registration_open' as const, label: 'Open' },
              { id: 'rejected' as const, label: 'Rejected' },
            ]
          : currentUser.role === 'host'
          ? [
              { id: 'all' as const, label: `All (${tournaments.length})` },
              { id: 'my_hosted' as const, label: 'My Hosted' },
              { id: 'ongoing' as const, label: 'Live' },
              { id: 'registration_open' as const, label: 'Open' },
            ]
          : [
              { id: 'all' as const, label: `All (${tournaments.length})` },
              { id: 'ongoing' as const, label: 'Live' },
              { id: 'registration_open' as const, label: 'Open' },
            ]
        ).map((tab) => (
          <TouchableOpacity
            key={tab.id}
            style={[styles.filterChip, filter === tab.id && styles.filterChipActive]}
            onPress={() => setFilter(tab.id)}
          >
            <Text style={[styles.filterChipText, filter === tab.id && styles.filterChipTextActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
        {canHostTournament && (
          <TouchableOpacity
            style={[styles.filterChip, { backgroundColor: '#16A36A', borderColor: '#16A36A', marginLeft: 'auto' }]}
            onPress={() => setShowHostModal(true)}
          >
            <Text style={[styles.filterChipText, { color: '#FFFFFF' }]}>+ Host</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        style={styles.scrollList}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              Promise.all([cricketStore.syncFromSupabase(), loadRemoteTournaments()]).finally(() =>
                setRefreshing(false)
              );
            }}
            colors={['#16A36A']}
          />
        }
      >
        <Text style={styles.heading}>Grassroots Cricket Tournaments</Text>
        <Text style={styles.subheading}>
          Discover verified local tournaments, review organizer rules, and register your team.
        </Text>

        {filteredTournaments.length === 0 && (
          <View style={[styles.card, { alignItems: 'center', paddingVertical: 28, gap: 8 }]}>
            <Ionicons name="trophy-outline" size={32} color="#16A36A" />
            <Text style={{ fontSize: 15, fontWeight: '900', color: '#102D24' }}>
              No Tournaments Listed Yet
            </Text>
            <Text style={{ fontSize: 12, color: '#64748B', textAlign: 'center' }}>
              Pull down to refresh or host a new tournament from your organizer dashboard.
            </Text>
          </View>
        )}

        {filteredTournaments.map((t) => (
          <View key={t.id} style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.badgeContainer}>
                <Text
                  style={[
                    styles.badge,
                    t.status === 'ongoing' ? styles.badgeLive : styles.badgeOpen,
                  ]}
                >
                  {t.status === 'ongoing' ? '● ONGOING' : 'REGISTRATION OPEN'}
                </Text>
                <Text style={styles.ballTypeBadge}>{t.ballType} Ball</Text>
              </View>
              <Text style={styles.overs}>{t.overs}</Text>
            </View>

            <Text style={styles.title}>{t.name}</Text>
            <Text style={styles.locality}>📍 {t.locality}</Text>

            <View style={styles.detailsRow}>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Dates</Text>
                <Text style={styles.detailValue}>{t.dates}</Text>
              </View>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>1st Prize</Text>
                <Text style={[styles.detailValue, { color: '#B45309' }]}>{t.prize}</Text>
              </View>
              <View style={styles.detailItem}>
                <Text style={styles.detailLabel}>Entry Fee</Text>
                <Text style={[styles.detailValue, { color: '#16A36A' }]}>{t.entryFee}</Text>
              </View>
            </View>

            {/* Host Rules Preview */}
            <View style={styles.rulesBox}>
              <Text style={styles.rulesTitle}>Tournament Rules &amp; Organizer Settings:</Text>
              <View style={styles.ruleItem}>
                <Ionicons
                  name={t.rules.allowReEntry ? 'checkmark-circle' : 'close-circle'}
                  size={14}
                  color={t.rules.allowReEntry ? '#16A36A' : '#EF4444'}
                />
                <Text style={styles.ruleText}>
                  Re-entry after defeat:{' '}
                  <Text style={{ fontWeight: 'bold' }}>
                    {t.rules.allowReEntry ? 'ALLOWED by Organizer' : 'NOT Allowed'}
                  </Text>
                </Text>
              </View>
              <View style={styles.ruleItem}>
                <Ionicons
                  name={t.rules.allowMultiTeamPlayer ? 'checkmark-circle' : 'shield-checkmark'}
                  size={14}
                  color={t.rules.allowMultiTeamPlayer ? '#B45309' : '#16A36A'}
                />
                <Text style={styles.ruleText}>
                  Multiple teams per player:{' '}
                  <Text style={{ fontWeight: 'bold' }}>
                    {t.rules.allowMultiTeamPlayer ? 'Allowed' : 'Strict 1 Team Limit'}
                  </Text>
                </Text>
              </View>
            </View>

            {/* Action Buttons */}
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.detailsBtn}
                onPress={() => setSelectedTournament(t)}
              >
                <Ionicons name="information-circle-outline" size={16} color="#102D24" />
                <Text style={styles.detailsBtnText}>Rules & Details</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.detailsBtn, { flex: 0, paddingHorizontal: 10, backgroundColor: '#ECFDF5', borderColor: '#16A36A', borderWidth: 1 }]}
                onPress={() => shareTournament(t, true)}
              >
                <Ionicons name="logo-whatsapp" size={16} color="#16A36A" />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.detailsBtn, { flex: 0, paddingHorizontal: 10 }]}
                onPress={() => shareTournament(t, false)}
              >
                <Ionicons name="share-social-outline" size={16} color="#102D24" />
              </TouchableOpacity>

              {canHostTournament && (t as any).raw && (
                <TouchableOpacity
                  style={[styles.detailsBtn, { flex: 0, paddingHorizontal: 10, backgroundColor: '#EFF6FF', borderColor: '#3B82F6', borderWidth: 1 }]}
                  onPress={() => setEditingTournament((t as any).raw)}
                >
                  <Ionicons name="create-outline" size={16} color="#1D4ED8" />
                </TouchableOpacity>
              )}

              {canJoinTournament && (
                <TouchableOpacity
                  style={styles.registerBtn}
                  onPress={() => {
                    setSelectedTournament(t);
                    setRulesAccepted(false);
                    setShowRegisterModal(true);
                  }}
                >
                  <Ionicons name="add-circle-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.registerBtnText}>Register Team</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))}

        <View style={{ height: 30 }} />
      </ScrollView>
        </>
      ) : selectedTournament && !showRegisterModal ? (
        <>
          <View style={[styles.filterRow, { justifyContent: 'space-between', alignItems: 'center' }]}>
            <TouchableOpacity
              onPress={() => {
                setSelectedTournament(null);
                setHubTab('overview');
              }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8, backgroundColor: '#F1F5F9' }}
            >
              <Ionicons name="arrow-back" size={16} color="#102D24" />
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#102D24' }}>Back</Text>
            </TouchableOpacity>
            <Text style={{ flex: 1, textAlign: 'center', fontSize: 14, fontWeight: '900', color: '#102D24' }} numberOfLines={1}>
              {selectedTournament.name}
            </Text>
            {canHostTournament && (selectedTournament as any).raw ? (
              <TouchableOpacity
                onPress={() => setEditingTournament((selectedTournament as any).raw)}
                style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#3B82F6' }}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#1D4ED8' }}>Edit</Text>
              </TouchableOpacity>
            ) : (
              <View style={{ width: 56 }} />
            )}
          </View>

          {/* CricHeroes-Style Inline Tournament Hub Tabs */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 46, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' }} contentContainerStyle={{ paddingHorizontal: 12, gap: 6, alignItems: 'center' }}>
            {(
              [
                { id: 'overview' as const, label: 'Overview' },
                { id: 'teams' as const, label: 'Teams' },
                { id: 'matches' as const, label: 'Matches' },
                { id: 'points' as const, label: 'Points Table' },
                ...(canHostTournament ? [{ id: 'manage' as const, label: 'Manage & Tools' }] : []),
              ]
            ).map((tb) => (
              <TouchableOpacity
                key={tb.id}
                onPress={() => setHubTab(tb.id)}
                style={[styles.filterChip, hubTab === tb.id && styles.filterChipActive]}
              >
                <Text style={[styles.filterChipText, hubTab === tb.id && styles.filterChipTextActive]}>
                  {tb.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <ScrollView style={{ flex: 1, paddingHorizontal: 14, paddingTop: 10 }} contentContainerStyle={{ paddingBottom: 32 }}>
            {hubTab === 'overview' && (
              <>
              <Text style={{ fontSize: 11, color: '#64748B', marginBottom: 10 }}>
                Host: {selectedTournament.hostName} {selectedTournament.hostPhone ? `(${selectedTournament.hostPhone})` : ''}
              </Text>
                {/* Admin Inline Moderation (Hidden once Approved) */}
                {currentUser.role === 'admin' && (selectedTournament as any).raw && (() => {
                  const rawT = (selectedTournament as any).raw;
                  const isPendingOrDraft = rawT.status === 'draft' || rawT.status === 'pending_approval';
                  const isRejected = rawT.status === 'cancelled' || rawT.status === 'rejected';
                  const isApproved = !isPendingOrDraft && !isRejected;
                  return (
                    <View style={[styles.modalCard, { flexDirection: 'row', gap: 8, flexWrap: 'wrap' }]}>
                      {!isApproved && (
                        <TouchableOpacity
                          style={[styles.registerBtn, { flex: 1, backgroundColor: '#16A36A' }]}
                          onPress={async () => {
                            const ok = await updateMobileTournamentInSupabase(rawT.id, {
                              status: 'registration_open',
                              prize_details: { ...(rawT.prize_details || {}), approval_state: 'approved' },
                            });
                            if (ok) {
                              Alert.alert('Approved', `${rawT.name} is now live!`);
                              loadRemoteTournaments();
                            }
                          }}
                        >
                          <Text style={styles.registerBtnText}>Approve</Text>
                        </TouchableOpacity>
                      )}
                      {!isApproved && !isRejected && (
                        <TouchableOpacity
                          style={[styles.registerBtn, { flex: 1, backgroundColor: '#B45309' }]}
                          onPress={async () => {
                            const ok = await updateMobileTournamentInSupabase(rawT.id, {
                              status: 'cancelled',
                              prize_details: { ...(rawT.prize_details || {}), approval_state: 'rejected' },
                            });
                            if (ok) {
                              Alert.alert('Rejected', `${rawT.name} rejected.`);
                              loadRemoteTournaments();
                            }
                          }}
                        >
                          <Text style={styles.registerBtnText}>Reject</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={[styles.registerBtn, { flex: 1, backgroundColor: '#0369A1' }]}
                        onPress={() => setEditingTournament(rawT)}
                      >
                        <Text style={styles.registerBtnText}>Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.registerBtn, { flex: 1, backgroundColor: '#DC2626' }]}
                        onPress={async () => {
                          const ok = await deleteMobileTournamentInSupabase(rawT.id);
                          if (ok) {
                            setSelectedTournament(null);
                            loadRemoteTournaments();
                          }
                        }}
                      >
                        <Text style={styles.registerBtnText}>Delete</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })()}
                {/* Prize Pool & Trophy Breakdown Card */}
                <View style={[styles.modalCard, { backgroundColor: '#102D24', borderColor: '#F4B942' }]}>
                  <Text style={[styles.modalSectionTitle, { color: '#F4B942' }]}>
                    🏆 Prize Pool &amp; Trophy Breakdown
                  </Text>
                  <Text style={[styles.modalRuleVal, { color: '#FFFFFF', fontWeight: '800', fontSize: 15 }]}>
                    1st Prize: {selectedTournament.prize} • {(selectedTournament as any).winnerTrophy || 'Grand Trophy'}
                  </Text>
                  <Text style={[styles.modalRuleVal, { color: '#FDE68A', fontWeight: '700', marginTop: 3 }]}>
                    🏅 Man of the Series: {(selectedTournament as any).manOfTheSeries || 'Trophy + Cash Award'}
                  </Text>
                  <Text style={[styles.modalRuleVal, { color: '#A7F3D0', marginTop: 4 }]}>
                    • Entry Fee: {selectedTournament.entryFee} • Format: {selectedTournament.overs} ({selectedTournament.ballType} Ball)
                  </Text>
                </View>

                <View style={styles.modalCard}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <Text style={styles.modalSectionTitle}>📋 Official Tournament Rules</Text>
                    <View style={{ flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 8, padding: 2 }}>
                      <TouchableOpacity
                        onPress={() => setRulesLangTab('en')}
                        style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: rulesLangTab === 'en' ? '#102D24' : 'transparent' }}
                      >
                        <Text style={{ fontSize: 10, fontWeight: '800', color: rulesLangTab === 'en' ? '#FFFFFF' : '#475569' }}>English</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => setRulesLangTab('hi')}
                        style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: rulesLangTab === 'hi' ? '#16A36A' : 'transparent' }}
                      >
                        <Text style={{ fontSize: 10, fontWeight: '800', color: rulesLangTab === 'hi' ? '#FFFFFF' : '#475569' }}>Hindi</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  {rulesLangTab === 'hi' ? (
                    <View style={{ gap: 6, marginBottom: 8 }}>
                      <Text style={styles.modalRuleVal}>1. टेनिस व टेप-बॉल मैचों में LBW आउट मान्य नहीं होगा।</Text>
                      <Text style={styles.modalRuleVal}>2. सभी फ्रंट-फुट व हाइट नो-बॉल पर अगली गेंद फ्री हिट रहेगी।</Text>
                      <Text style={styles.modalRuleVal}>3. प्रति गेंदबाज अधिकतम ओवर सीमा मैच के अनुसार लागू होगी।</Text>
                      <Text style={styles.modalRuleVal}>4. मैदान पर अंपायरों का निर्णय अंतिम एवं सर्वमान्य होगा।</Text>
                      <Text style={styles.modalRuleVal}>5. मैच बीच में छोड़ने वाली टीम को वॉकओवर माना जाएगा और एंट्री फीस जब्त होगी।</Text>
                    </View>
                  ) : (
                    <>
                      <View style={styles.modalRuleRow}>
                        <Text style={styles.modalRuleKey}>Re-Entry Rule:</Text>
                        <Text style={styles.modalRuleVal}>
                          {selectedTournament.rules.allowReEntry
                            ? 'Organizer allows eliminated teams to re-register.'
                            : 'Single elimination: Re-entry is strictly prohibited by organizer.'}
                        </Text>
                      </View>
                      <View style={styles.modalRuleRow}>
                        <Text style={styles.modalRuleKey}>Player Multi-Team Rule:</Text>
                        <Text style={styles.modalRuleVal}>
                          {selectedTournament.rules.allowMultiTeamPlayer
                            ? 'Players can play for multiple teams in this tournament.'
                            : 'A player cannot represent multiple teams in this tournament.'}
                        </Text>
                      </View>
                      <View style={styles.modalRuleRow}>
                        <Text style={styles.modalRuleKey}>Entry Fee &amp; Advance Rule:</Text>
                        <Text style={styles.modalRuleVal}>
                          {selectedTournament.entryFee} •{' '}
                          {(selectedTournament.advanceDeposit || 0) > 0
                            ? `Mandatory Minimum Advance ₹${selectedTournament.advanceDeposit} (UPI)`
                            : 'Optional / Pay on Ground Allowed'}
                        </Text>
                      </View>
                      <View style={styles.modalRuleRow}>
                        <Text style={styles.modalRuleKey}>Squad Limits:</Text>
                        <Text style={styles.modalRuleVal}>
                          Minimum {selectedTournament.rules.minSquadSize} – Maximum {selectedTournament.rules.maxSquadSize} players
                        </Text>
                      </View>
                    </>
                  )}
                </View>

                {canJoinTournament && (
                  <TouchableOpacity
                    style={styles.modalRegisterBtn}
                    onPress={() => {
                      setRulesAccepted(false);
                      setShowRegisterModal(true);
                    }}
                  >
                    <Text style={styles.modalRegisterBtnText}>Register My Team Now</Text>
                  </TouchableOpacity>
                )}
              </>
            )}

            {hubTab === 'teams' && (
              <View style={styles.modalCard}>
                <Text style={styles.modalSectionTitle}>
                  🏏 {canHostTournament ? 'Team Entries & Approvals' : 'Participating Teams'}
                </Text>
                {(canHostTournament
                  ? allRegs.filter((r) => r.tournament_id === selectedTournament.id)
                  : selectedTournament.registeredTeams
                ).length === 0 ? (
                  <Text style={styles.modalRuleVal}>No teams yet.</Text>
                ) : canHostTournament ? (
                  allRegs
                    .filter((r) => r.tournament_id === selectedTournament.id)
                    .map((r) => (
                      <View key={r.id} style={[styles.teamRow, { flexDirection: 'column', alignItems: 'stretch', gap: 6 }]}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <View>
                            <Text style={styles.teamRowName}>{r.team_name}</Text>
                            <Text style={styles.teamRowCap}>Capt: {r.captain_name} • UTR: {r.utr_number || 'N/A'}</Text>
                          </View>
                          <Text style={[styles.approvedText, r.status === 'rejected' ? { color: '#DC2626' } : r.status !== 'approved' ? { color: '#D97706' } : null]}>
                            {String(r.status || 'pending').toUpperCase()}
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                          {r.status !== 'approved' && (
                            <TouchableOpacity
                              style={{ flex: 1, backgroundColor: '#16A36A', paddingVertical: 6, borderRadius: 8, alignItems: 'center' }}
                              onPress={async () => {
                                await updateMobileRegistrationStatus(r.id, 'approved', 'verified');
                                loadRemoteTournaments();
                              }}
                            >
                              <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Approve</Text>
                            </TouchableOpacity>
                          )}
                          {r.status !== 'approved' && r.status !== 'rejected' && (
                            <TouchableOpacity
                              style={{ flex: 1, backgroundColor: '#B45309', paddingVertical: 6, borderRadius: 8, alignItems: 'center' }}
                              onPress={async () => {
                                await updateMobileRegistrationStatus(r.id, 'rejected');
                                loadRemoteTournaments();
                              }}
                            >
                              <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Reject</Text>
                            </TouchableOpacity>
                          )}
                          <TouchableOpacity
                            style={{ flex: 1, backgroundColor: '#0369A1', paddingVertical: 6, borderRadius: 8, alignItems: 'center' }}
                            onPress={() =>
                              setEditingReg({
                                id: r.id,
                                team_name: r.team_name || '',
                                captain_name: r.captain_name || '',
                                captain_phone: r.captain_phone || '',
                                utr_number: r.utr_number || '',
                                status: r.status || 'pending_approval',
                              })
                            }
                          >
                            <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Edit</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={{ flex: 1, backgroundColor: '#DC2626', paddingVertical: 6, borderRadius: 8, alignItems: 'center' }}
                            onPress={async () => {
                              await deleteMobileRegistrationInSupabase(r.id);
                              loadRemoteTournaments();
                            }}
                          >
                            <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Delete</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ))
                ) : (
                  selectedTournament.registeredTeams.map((team) => (
                    <View key={team.id} style={styles.teamRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.teamRowName}>{team.name}</Text>
                        <Text style={styles.teamRowCap}>Capt: {team.captain}</Text>
                      </View>
                      <Text style={styles.approvedText}>✓ APPROVED</Text>
                    </View>
                  ))
                )}

                {editingReg && (
                  <View style={{ marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#16A36A' }}>
                    <Text style={styles.modalSectionTitle}>Edit Team Registration</Text>
                    <TextInput style={styles.textInput} placeholder="Team Name" value={editingReg.team_name} onChangeText={(v) => setEditingReg({ ...editingReg, team_name: v })} />
                    <TextInput style={styles.textInput} placeholder="Captain Name" value={editingReg.captain_name} onChangeText={(v) => setEditingReg({ ...editingReg, captain_name: v })} />
                    <TextInput style={styles.textInput} placeholder="Phone" value={editingReg.captain_phone} onChangeText={(v) => setEditingReg({ ...editingReg, captain_phone: v })} />
                    <TextInput style={styles.textInput} placeholder="UTR Number" value={editingReg.utr_number} onChangeText={(v) => setEditingReg({ ...editingReg, utr_number: v })} />
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        style={[styles.registerBtn, { flex: 1 }]}
                        onPress={async () => {
                          await updateMobileRegistrationInSupabase(editingReg.id, {
                            team_name: editingReg.team_name.trim(),
                            captain_name: editingReg.captain_name.trim(),
                            captain_phone: editingReg.captain_phone.trim(),
                            utr_number: editingReg.utr_number.trim(),
                            status: editingReg.status,
                          });
                          setEditingReg(null);
                          loadRemoteTournaments();
                        }}
                      >
                        <Text style={styles.registerBtnText}>Save</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.detailsBtn, { flex: 1 }]} onPress={() => setEditingReg(null)}>
                        <Text style={styles.detailsBtnText}>Cancel</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            )}

            {hubTab === 'matches' && (
              <View style={styles.modalCard}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <Text style={styles.modalSectionTitle}>📅 Tournament Matches</Text>
                  {canHostTournament && (
                    <TouchableOpacity
                      onPress={() =>
                        setEditingMatch({
                          id: null,
                          tournament_id: selectedTournament.id,
                          round_name: 'League Match',
                          team_a_name: '',
                          team_b_name: '',
                          venue_name: selectedTournament.locality,
                          match_date: new Date().toISOString().split('T')[0],
                          overs: String(parseInt(selectedTournament.overs, 10) || 20),
                          status: 'upcoming',
                        })
                      }
                      style={{ backgroundColor: '#16A36A', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>+ Schedule Match</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {editingMatch && (
                  <View style={{ marginBottom: 12, padding: 10, borderRadius: 10, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#16A36A' }}>
                    <TextInput style={styles.textInput} placeholder="Team A Name *" value={editingMatch.team_a_name} onChangeText={(v) => setEditingMatch({ ...editingMatch, team_a_name: v })} />
                    <TextInput style={styles.textInput} placeholder="Team B Name *" value={editingMatch.team_b_name} onChangeText={(v) => setEditingMatch({ ...editingMatch, team_b_name: v })} />
                    <TextInput style={styles.textInput} placeholder="Round (e.g. Semi Final)" value={editingMatch.round_name} onChangeText={(v) => setEditingMatch({ ...editingMatch, round_name: v })} />
                    <TextInput style={styles.textInput} placeholder="Date (YYYY-MM-DD)" value={editingMatch.match_date} onChangeText={(v) => setEditingMatch({ ...editingMatch, match_date: v })} />
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        style={[styles.registerBtn, { flex: 1 }]}
                        onPress={async () => {
                          if (!editingMatch.team_a_name.trim() || !editingMatch.team_b_name.trim()) return;
                          const payload = {
                            tournament_id: selectedTournament.id,
                            round_name: editingMatch.round_name.trim() || 'Match',
                            team_a_name: editingMatch.team_a_name.trim(),
                            team_b_name: editingMatch.team_b_name.trim(),
                            venue_name: editingMatch.venue_name || selectedTournament.locality,
                            match_date: editingMatch.match_date || new Date().toISOString().split('T')[0],
                            overs: Number(editingMatch.overs) || 20,
                            status: editingMatch.status || 'upcoming',
                          };
                          if (editingMatch.id) await manageMobileEntity('matches', 'update', { id: editingMatch.id, payload });
                          else await manageMobileEntity('matches', 'create', { payload });
                          setEditingMatch(null);
                          loadRemoteTournaments();
                        }}
                      >
                        <Text style={styles.registerBtnText}>Save Match</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.detailsBtn, { flex: 1 }]} onPress={() => setEditingMatch(null)}>
                        <Text style={styles.detailsBtnText}>Cancel</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {allMatches.filter((m) => m.tournament_id === selectedTournament.id).length === 0 ? (
                  <Text style={styles.modalRuleVal}>No matches scheduled for this tournament yet.</Text>
                ) : (
                  allMatches
                    .filter((m) => m.tournament_id === selectedTournament.id)
                    .map((m) => (
                      <View key={m.id} style={[styles.teamRow, { flexDirection: 'column', alignItems: 'stretch', gap: 6 }]}>
                        <Text style={styles.teamRowName}>
                          {m.team_a_name || m.teamAName} vs {m.team_b_name || m.teamBName}
                        </Text>
                        <Text style={styles.teamRowCap}>
                          {m.round_name || 'Match'} • {String(m.status || 'upcoming').toUpperCase()} • {m.overs || 20} Overs
                        </Text>
                        {(currentUser.role === 'scorer' || canHostTournament) && (
                          <View style={{ flexDirection: 'row', gap: 6 }}>
                            {(currentUser.role === 'scorer' || currentUser.role === 'admin') && (
                              <TouchableOpacity
                                style={{ flex: 1, backgroundColor: '#16A36A', paddingVertical: 6, borderRadius: 8, alignItems: 'center' }}
                                onPress={() => navStore.navigate('scorer')}
                              >
                                <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Score Now</Text>
                              </TouchableOpacity>
                            )}
                            {canHostTournament && (
                              <TouchableOpacity
                                style={{ flex: 1, backgroundColor: '#0369A1', paddingVertical: 6, borderRadius: 8, alignItems: 'center' }}
                                onPress={() =>
                                  setEditingMatch({
                                    id: m.id,
                                    tournament_id: m.tournament_id,
                                    round_name: m.round_name || 'Match',
                                    team_a_name: m.team_a_name || m.teamAName || '',
                                    team_b_name: m.team_b_name || m.teamBName || '',
                                    venue_name: m.venue_name || m.venue || '',
                                    match_date: m.match_date || new Date().toISOString().split('T')[0],
                                    overs: String(m.overs || 20),
                                    status: m.status || 'upcoming',
                                  })
                                }
                              >
                                <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Edit</Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        )}
                      </View>
                    ))
                )}
              </View>
            )}

            {hubTab === 'points' && (
              <View style={styles.modalCard}>
                <Text style={styles.modalSectionTitle}>📊 Points Table</Text>
                {selectedTournament.registeredTeams.length === 0 ? (
                  <Text style={styles.modalRuleVal}>Approved teams will appear in the Points Table.</Text>
                ) : (
                  selectedTournament.registeredTeams.map((tm, idx) => (
                    <View key={tm.id} style={styles.teamRow}>
                      <Text style={styles.teamRowName}>{idx + 1}. {tm.name}</Text>
                      <Text style={styles.teamRowCap}>P: 0 • W: 0 • Pts: 0</Text>
                    </View>
                  ))
                )}
              </View>
            )}

            {hubTab === 'manage' && canHostTournament && (
              <View style={{ gap: 12 }}>
                <View style={styles.modalCard}>
                  <Text style={styles.modalSectionTitle}>🪙 Digital Ground Toss</Text>
                  <TouchableOpacity
                    style={[styles.registerBtn, { marginTop: 6 }]}
                    onPress={() => setTossResult(`${Math.random() < 0.5 ? 'HEADS' : 'TAILS'} (${new Date().toLocaleTimeString('en-IN')})`)}
                  >
                    <Text style={styles.registerBtnText}>Flip Official Coin</Text>
                  </TouchableOpacity>
                  {tossResult && <Text style={{ fontSize: 13, fontWeight: '900', color: '#16A36A', marginTop: 8, textAlign: 'center' }}>Result: {tossResult}</Text>}
                </View>

                <View style={styles.modalCard}>
                  <Text style={styles.modalSectionTitle}>🌧️ Rain DLS Calculator</Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TextInput style={[styles.textInput, { flex: 1 }]} keyboardType="numeric" placeholder="Runs" value={dlsRuns} onChangeText={setDlsRuns} />
                    <TextInput style={[styles.textInput, { flex: 1 }]} keyboardType="numeric" placeholder="Orig Ov" value={dlsOrigOvers} onChangeText={setDlsOrigOvers} />
                    <TextInput style={[styles.textInput, { flex: 1 }]} keyboardType="numeric" placeholder="Rev Ov" value={dlsRevOvers} onChangeText={setDlsRevOvers} />
                    <TextInput style={[styles.textInput, { flex: 1 }]} keyboardType="numeric" placeholder="Wkts" value={dlsWickets} onChangeText={setDlsWickets} />
                  </View>
                  {(() => {
                    const res = calculateDlsTarget({
                      firstInningsRuns: Number(dlsRuns) || 0,
                      scheduledOvers: Number(dlsOrigOvers) || 20,
                      revisedOvers: Number(dlsRevOvers) || 10,
                      wicketsLost: Number(dlsWickets) || 0,
                    });
                    return <Text style={{ fontSize: 12, fontWeight: '800', color: '#102D24' }}>Revised Target: {res.revisedTarget} (Par: {res.parScore})</Text>;
                  })()}
                </View>

                <View style={styles.modalCard}>
                  <Text style={styles.modalSectionTitle}>💰 Ground Expense Ledger (Synced)</Text>
                  <TextInput style={styles.textInput} placeholder="Expense Title" value={expenseTitle} onChangeText={setExpenseTitle} />
                  <TextInput style={styles.textInput} placeholder="Amount ₹" keyboardType="numeric" value={expenseAmount} onChangeText={setExpenseAmount} />
                  <TouchableOpacity
                    style={[styles.registerBtn, { marginBottom: 8 }]}
                    onPress={() => {
                      const amt = Number(expenseAmount);
                      if (!expenseTitle.trim() || !amt || amt <= 0) return;
                      const next = [...ledgerExpenses, { id: `exp_${Date.now()}`, title: expenseTitle.trim(), amount: amt }];
                      setLedgerExpenses(next);
                      saveMobileSharedSetting('organizer_ledger_expenses', next);
                      setExpenseTitle('');
                      setExpenseAmount('');
                    }}
                  >
                    <Text style={styles.registerBtnText}>+ Add Expense</Text>
                  </TouchableOpacity>
                  {ledgerExpenses.map((e) => (
                    <View key={e.id} style={styles.teamRow}>
                      <Text style={styles.teamRowName}>{e.title} (-₹{e.amount})</Text>
                      <TouchableOpacity
                        onPress={() => {
                          const next = ledgerExpenses.filter((x) => x.id !== e.id);
                          setLedgerExpenses(next);
                          saveMobileSharedSetting('organizer_ledger_expenses', next);
                        }}
                      >
                        <Text style={{ color: '#DC2626', fontWeight: '800', fontSize: 11 }}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>

                <View style={styles.modalCard}>
                  <Text style={styles.modalSectionTitle}>🤝 Sponsor Deck (Synced)</Text>
                  <TextInput style={styles.textInput} placeholder="Sponsor Name" value={sponsorName} onChangeText={setSponsorName} />
                  <TextInput style={styles.textInput} placeholder="Contribution ₹" keyboardType="numeric" value={sponsorAmount} onChangeText={setSponsorAmount} />
                  <TouchableOpacity
                    style={[styles.registerBtn, { marginBottom: 8 }]}
                    onPress={() => {
                      if (!sponsorName.trim()) return;
                      const next = [...sponsorsList, { id: `sp_${Date.now()}`, name: sponsorName.trim(), amount: Number(sponsorAmount) || 0 }];
                      setSponsorsList(next);
                      saveMobileSharedSetting('organizer_sponsors', next);
                      setSponsorName('');
                      setSponsorAmount('');
                    }}
                  >
                    <Text style={styles.registerBtnText}>+ Add Sponsor</Text>
                  </TouchableOpacity>
                  {sponsorsList.map((sp) => (
                    <View key={sp.id} style={styles.teamRow}>
                      <Text style={styles.teamRowName}>{sp.name} (₹{sp.amount})</Text>
                      <TouchableOpacity
                        onPress={() => {
                          const next = sponsorsList.filter((x) => x.id !== sp.id);
                          setSponsorsList(next);
                          saveMobileSharedSetting('organizer_sponsors', next);
                        }}
                      >
                        <Text style={{ color: '#DC2626', fontWeight: '800', fontSize: 11 }}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </ScrollView>
        </>
      ) : selectedTournament && showRegisterModal ? (
        <>
          <View style={[styles.filterRow, { justifyContent: 'space-between', alignItems: 'center' }]}>
            <TouchableOpacity
              onPress={() => setShowRegisterModal(false)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8, backgroundColor: '#F1F5F9' }}
            >
              <Ionicons name="arrow-back" size={16} color="#102D24" />
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#102D24' }}>Back</Text>
            </TouchableOpacity>
            <Text style={{ flex: 1, textAlign: 'center', fontSize: 14, fontWeight: '900', color: '#102D24' }} numberOfLines={1}>
              Register Team
            </Text>
            <View style={{ width: 56 }} />
          </View>
          <ScrollView style={{ flex: 1, paddingHorizontal: 14, paddingTop: 10 }} contentContainerStyle={{ paddingBottom: 32 }}>
              <Text style={{ fontSize: 11, color: '#64748B', marginBottom: 10 }}>{selectedTournament.name}</Text>
                {!rulesAccepted ? (
                  <View style={styles.modalCard}>
                    <Text style={styles.modalSectionTitle}>📋 Tournament Rules (Accept First)</Text>
                    <Text style={styles.modalRuleVal}>
                      • Format: {selectedTournament.overs} ({selectedTournament.ballType})
                    </Text>
                    <Text style={styles.modalRuleVal}>
                      • Entry Fee: {selectedTournament.entryFee} • Prize: {selectedTournament.prize}
                    </Text>
                    <Text style={styles.modalRuleVal}>
                      • Re-Entry:{' '}
                      {selectedTournament.rules.allowReEntry
                        ? 'Allowed'
                        : 'Not Allowed once eliminated'}
                    </Text>
                    <Text style={styles.modalRuleVal}>
                      • Multi-Team Player:{' '}
                      {selectedTournament.rules.allowMultiTeamPlayer
                        ? 'Allowed'
                        : 'Strict 1 Team Limit'}
                    </Text>
                    <TouchableOpacity
                      style={[styles.modalRegisterBtn, { marginTop: 14 }]}
                      onPress={() => setRulesAccepted(true)}
                    >
                      <Text style={styles.modalRegisterBtnText}>
                        Accept Rules &amp; Open Join Form →
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <>
                <Text style={styles.inputLabel}>Team Name *</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Enter team name"
                  value={teamName}
                  onChangeText={setTeamName}
                />

                <Text style={styles.inputLabel}>City / Village *</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Enter city, village, or locality"
                  value={teamCity}
                  onChangeText={setTeamCity}
                />

                <Text style={styles.inputLabel}>Team Logo (Optional)</Text>
                <TouchableOpacity
                  onPress={() => pickPosterImage('team')}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', marginBottom: 10 }}
                >
                  {teamLogoUrl ? (
                    <Image source={{ uri: teamLogoUrl }} style={{ width: 32, height: 32, borderRadius: 8 }} />
                  ) : (
                    <Ionicons name="image-outline" size={20} color="#16A36A" />
                  )}
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#102D24' }}>
                    {teamLogoUrl ? 'Logo Uploaded (Tap to change)' : 'Upload Team Logo'}
                  </Text>
                </TouchableOpacity>

                <Text style={styles.inputLabel}>Captain Full Name *</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Enter captain full name"
                  value={captainName}
                  onChangeText={setCaptainName}
                />

                <Text style={styles.inputLabel}>Squad Players (Optional, comma-separated)</Text>
                <TextInput
                  style={[styles.textInput, { minHeight: 54 }]}
                  multiline
                  placeholder="Player 1, Player 2, Player 3..."
                  value={squadCsv}
                  onChangeText={setSquadCsv}
                />

                <Text style={styles.inputLabel}>Captain WhatsApp Number *</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Enter 10-digit mobile number"
                  keyboardType="phone-pad"
                  value={captainPhone}
                  onChangeText={setCaptainPhone}
                />

                <Text style={styles.inputLabel}>Captain Login ID (For Team Management)</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Enter email or mobile number"
                  autoCapitalize="none"
                  value={captainLoginId}
                  onChangeText={setCaptainLoginId}
                />

                <Text style={styles.inputLabel}>Captain Password (Min 6 chars)</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Create password"
                  secureTextEntry
                  value={captainPassword}
                  onChangeText={setCaptainPassword}
                />

                <Text style={styles.inputLabel}>
                  {(selectedTournament.advanceDeposit || 0) > 0
                    ? `12-Digit UPI UTR * (Advance ₹${selectedTournament.advanceDeposit} to ${selectedTournament.organizerUpiId || 'Host UPI'})`
                    : `UPI UTR Reference (Optional • Host UPI: ${selectedTournament.organizerUpiId || 'Ask Organizer'})`}
                </Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Enter 12-digit UPI UTR (or leave blank for cash)"
                  value={utrNumber}
                  onChangeText={setUtrNumber}
                />

                {/* Re-entry Option */}
                <TouchableOpacity
                  style={styles.checkboxRow}
                  onPress={() => setIsReEntry(!isReEntry)}
                >
                  <Ionicons
                    name={isReEntry ? 'checkbox' : 'square-outline'}
                    size={22}
                    color="#16A36A"
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.checkboxLabel}>
                      This is a Re-Entry after earlier defeat
                    </Text>
                    <Text style={styles.checkboxSub}>
                      {selectedTournament.rules.allowReEntry
                        ? '✓ Host permits re-entry for this tournament.'
                        : '⚠️ Host does not permit re-entry. Submission will be blocked.'}
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.submitRegistrationBtn}
                  onPress={handleRegisterTeam}
                >
                  <Text style={styles.submitRegistrationText}>Submit for Host Approval</Text>
                </TouchableOpacity>
                  </>
                )}
              </ScrollView>
        </>
      ) : null}

      <TournamentFormModal
        visible={showHostModal || Boolean(editingTournament)}
        mode={editingTournament ? 'edit' : 'create'}
        initialTournament={editingTournament}
        isAdmin={currentUser.role === 'admin'}
        defaultContactPhone={currentUser.phone || ''}
        onClose={() => {
          setShowHostModal(false);
          setEditingTournament(null);
        }}
        onSuccess={() => {
          setShowHostModal(false);
          setEditingTournament(null);
          loadRemoteTournaments();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F7F5',
  },
  filterRow: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 8,
  },
  filterChip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
  },
  filterChipActive: {
    backgroundColor: '#102D24',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  filterChipTextActive: {
    color: '#F4B942',
  },
  scrollList: {
    flex: 1,
    padding: 16,
  },
  heading: {
    fontSize: 20,
    fontWeight: '900',
    color: '#102D24',
  },
  subheading: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  badgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badge: {
    fontSize: 10,
    fontWeight: 'bold',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 8,
    overflow: 'hidden',
  },
  badgeLive: {
    backgroundColor: '#DCFCE7',
    color: '#166534',
  },
  badgeOpen: {
    backgroundColor: '#FEF3C7',
    color: '#92400E',
  },
  ballTypeBadge: {
    fontSize: 10,
    fontWeight: 'bold',
    backgroundColor: '#E0F2FE',
    color: '#0369A1',
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderRadius: 6,
  },
  overs: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: '#102D24',
    marginBottom: 4,
  },
  locality: {
    fontSize: 12,
    color: '#475569',
    marginBottom: 12,
  },
  detailsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  detailItem: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 10,
    color: '#94A3B8',
    textTransform: 'uppercase',
    fontWeight: 'bold',
  },
  detailValue: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1E293B',
    marginTop: 2,
  },
  rulesBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  rulesTitle: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#102D24',
    marginBottom: 2,
  },
  ruleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ruleText: {
    fontSize: 11,
    color: '#334155',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  detailsBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    gap: 4,
  },
  detailsBtnText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#102D24',
  },
  registerBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#16A36A',
    gap: 4,
  },
  registerBtnText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#FFFFFF',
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
  modalSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  modalScroll: {
    marginTop: 14,
  },
  modalCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modalSectionTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#102D24',
    marginBottom: 8,
  },
  modalRuleRow: {
    marginBottom: 6,
  },
  modalRuleKey: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#475569',
  },
  modalRuleVal: {
    fontSize: 12,
    color: '#1E293B',
    marginTop: 1,
  },
  teamRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  teamRowName: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  teamRowCap: {
    fontSize: 11,
    color: '#64748B',
  },
  teamTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  reEntryBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  reEntryText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#92400E',
  },
  approvedText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#16A36A',
  },
  modalRegisterBtn: {
    backgroundColor: '#16A36A',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 20,
  },
  modalRegisterBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#334155',
    marginBottom: 6,
    marginTop: 10,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0F172A',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 14,
    marginBottom: 16,
    padding: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  checkboxLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  checkboxSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  submitRegistrationBtn: {
    backgroundColor: '#16A36A',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 30,
  },
  submitRegistrationText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
});
