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
import { cricketStore, MobileTournament } from '../lib/cricketStore';
import { authStore } from '../lib/authStore';
import { navStore } from '../lib/navStore';
import {
  insertSupabaseRegistration,
  createMobileManagedAccount,
  createMobileTournamentInSupabase,
  uploadMobileMediaToDrive,
  fetchMobileTournaments,
  fetchMobileRegistrations,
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

  const [filter, setFilter] = useState<'all' | 'ongoing' | 'registration_open'>('all');
  const [selectedTournament, setSelectedTournament] = useState<MobileTournament | null>(null);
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
      const [rows, regs] = await Promise.all([
        fetchMobileTournaments(),
        fetchMobileRegistrations(),
      ]);
      if (rows && rows.length > 0) {
        const mapped: MobileTournament[] = rows.map((t: any) => {
          const tRegs = (regs || []).filter((r: any) => r.tournament_id === t.id);
          const pd = t.prize_details || {};
          return {
            id: t.id,
            name: t.name,
            locality: t.venue_name || 'Local Ground',
            dates: `${t.start_date || ''} – ${t.end_date || ''}`,
            status:
              t.status === 'in_progress'
                ? 'ongoing'
                : t.status === 'completed'
                ? 'completed'
                : 'registration_open',
            prize: `₹${Number(t.prize_first || 0).toLocaleString('en-IN')}`,
            entryFee: `₹${Number(t.entry_fee || 0).toLocaleString('en-IN')}`,
            advanceDeposit: Number(pd.advance_deposit_fee || 0),
            organizerUpiId: pd.organizer_upi_id || '',
            teamLimit: Number(t.team_limit || 16),
            overs: `${t.overs || 12} Overs`,
            ballType: String(t.ball_type || '').toLowerCase().includes('leather') ? 'Leather' : 'Tennis',
            hostName: t.organizer_name || 'Tournament Host',
            hostPhone: t.contact_number || '',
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

  const filteredTournaments = tournaments.filter((t) => {
    if (filter === 'all') return true;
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
      {!showHostModal && !selectedTournament ? (
        <>
      {/* Filter Tabs */}
      <View style={styles.filterRow}>
        <TouchableOpacity
          style={[styles.filterChip, filter === 'all' && styles.filterChipActive]}
          onPress={() => setFilter('all')}
        >
          <Text style={[styles.filterChipText, filter === 'all' && styles.filterChipTextActive]}>
            All ({tournaments.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterChip, filter === 'ongoing' && styles.filterChipActive]}
          onPress={() => setFilter('ongoing')}
        >
          <Text style={[styles.filterChipText, filter === 'ongoing' && styles.filterChipTextActive]}>
            Ongoing
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.filterChip, filter === 'registration_open' && styles.filterChipActive]}
          onPress={() => setFilter('registration_open')}
        >
          <Text style={[styles.filterChipText, filter === 'registration_open' && styles.filterChipTextActive]}>
            Registration Open
          </Text>
        </TouchableOpacity>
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
              onPress={() => setSelectedTournament(null)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8, backgroundColor: '#F1F5F9' }}
            >
              <Ionicons name="arrow-back" size={16} color="#102D24" />
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#102D24' }}>Back</Text>
            </TouchableOpacity>
            <Text style={{ flex: 1, textAlign: 'center', fontSize: 14, fontWeight: '900', color: '#102D24' }} numberOfLines={1}>
              {selectedTournament.name}
            </Text>
            <View style={{ width: 56 }} />
          </View>
          <ScrollView style={{ flex: 1, paddingHorizontal: 14, paddingTop: 10 }} contentContainerStyle={{ paddingBottom: 32 }}>
              <Text style={{ fontSize: 11, color: '#64748B', marginBottom: 10 }}>
                Host: {selectedTournament.hostName} {selectedTournament.hostPhone ? `(${selectedTournament.hostPhone})` : ''}
              </Text>
                {/* Prize Pool & Trophy Breakdown Card */}
                <View style={[styles.modalCard, { backgroundColor: '#102D24', borderColor: '#F4B942' }]}>
                  <Text style={[styles.modalSectionTitle, { color: '#F4B942' }]}>
                    🏆 Prize Pool &amp; Trophy Breakdown
                  </Text>
                  <Text style={[styles.modalRuleVal, { color: '#FFFFFF', fontWeight: '800', fontSize: 15 }]}>
                    1st Prize: {selectedTournament.prize} + Grand Trophy
                  </Text>
                  <Text style={[styles.modalRuleVal, { color: '#A7F3D0', marginTop: 4 }]}>
                    • Entry Fee: {selectedTournament.entryFee} • Format: {selectedTournament.overs} ({selectedTournament.ballType} Ball)
                  </Text>
                  <Text style={[styles.modalRuleVal, { color: '#FDE68A', marginTop: 2 }]}>
                    • Man of the Series, Best Batter &amp; Bowler Trophies Included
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

                {/* Registered Teams */}
                <View style={styles.modalCard}>
                  <Text style={styles.modalSectionTitle}>
                    🏏 Participating Teams ({selectedTournament.registeredTeams.length} / {selectedTournament.teamLimit || selectedTournament.teamsCount || 16} Joined)
                  </Text>
                  {selectedTournament.registeredTeams.map((team) => (
                    <View key={team.id} style={styles.teamRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.teamRowName}>{team.name}</Text>
                        <Text style={styles.teamRowCap}>Capt: {team.captain}</Text>
                        {team.status === 'rejected' && team.rejectionReason && (
                          <Text style={{ fontSize: 11, color: '#DC2626', marginTop: 2 }}>
                            Reason: {team.rejectionReason}
                          </Text>
                        )}
                      </View>
                      <View style={styles.teamTagRow}>
                        {team.isReEntry && (
                          <View style={styles.reEntryBadge}>
                            <Text style={styles.reEntryText}>Re-Entry</Text>
                          </View>
                        )}
                        <Text
                          style={[
                            styles.approvedText,
                            team.status === 'rejected'
                              ? { color: '#DC2626' }
                              : team.status === 'pending'
                              ? { color: '#D97706' }
                              : null,
                          ]}
                        >
                          {team.status === 'approved'
                            ? '✓ APPROVED'
                            : team.status === 'rejected'
                            ? '✕ REJECTED'
                            : '⏳ PENDING'}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>

                <TouchableOpacity
                  style={styles.modalRegisterBtn}
                  onPress={() => {
                    setRulesAccepted(false);
                    setShowRegisterModal(true);
                  }}
                >
                  <Text style={styles.modalRegisterBtnText}>Register My Team Now</Text>
                </TouchableOpacity>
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
      ) : (
        <>
          <View style={[styles.filterRow, { justifyContent: 'space-between', alignItems: 'center' }]}>
            <TouchableOpacity
              onPress={() => setShowHostModal(false)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8, backgroundColor: '#F1F5F9' }}
            >
              <Ionicons name="arrow-back" size={16} color="#102D24" />
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#102D24' }}>Back</Text>
            </TouchableOpacity>
            <Text style={{ fontSize: 15, fontWeight: '900', color: '#102D24' }}>Host New Tournament</Text>
            <View style={{ width: 56 }} />
          </View>
          <ScrollView style={{ flex: 1, paddingHorizontal: 16, paddingTop: 12 }} contentContainerStyle={{ paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>Tournament Title *</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Enter official tournament title"
                value={hostTitle}
                onChangeText={setHostTitle}
              />

              <Text style={styles.inputLabel}>Stadium / Ground Name *</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Enter ground and city name"
                value={hostVenue}
                onChangeText={setHostVenue}
              />

              <Text style={styles.inputLabel}>Organizer Contact Mobile *</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Enter 10-digit mobile number"
                keyboardType="phone-pad"
                value={hostContactPhone}
                onChangeText={setHostContactPhone}
              />

              <Text style={styles.inputLabel}>Format &amp; Overs</Text>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                {(['T10', 'T15', 'T20', 'ODI'] as const).map((fmt) => (
                  <TouchableOpacity
                    key={fmt}
                    onPress={() => {
                      setHostFormat(fmt);
                      setHostOvers(fmt === 'T10' ? '10' : fmt === 'T15' ? '15' : fmt === 'ODI' ? '50' : '20');
                    }}
                    style={[styles.filterChip, hostFormat === fmt && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, hostFormat === fmt && styles.filterChipTextActive]}>{fmt}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.inputLabel}>Ball Type</Text>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
                {[
                  { id: 'green_tennis' as const, label: 'Green Tennis' },
                  { id: 'red_tennis' as const, label: 'Red Tennis' },
                  { id: 'leather' as const, label: 'Leather' },
                ].map((bt) => (
                  <TouchableOpacity
                    key={bt.id}
                    onPress={() => setHostBallType(bt.id)}
                    style={[styles.filterChip, hostBallType === bt.id && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, hostBallType === bt.id && styles.filterChipTextActive]}>{bt.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Entry Fee (₹)</Text>
                  <TextInput style={styles.textInput} placeholder="Enter entry fee (₹)" keyboardType="numeric" value={hostEntryFee} onChangeText={setHostEntryFee} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Team Limit</Text>
                  <TextInput style={styles.textInput} placeholder="e.g. 16" keyboardType="numeric" value={hostTeamLimit} onChangeText={setHostTeamLimit} />
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>1st Prize (₹)</Text>
                  <TextInput style={styles.textInput} placeholder="Enter 1st prize (₹)" keyboardType="numeric" value={hostFirstPrize} onChangeText={setHostFirstPrize} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>2nd Prize (₹)</Text>
                  <TextInput style={styles.textInput} placeholder="Enter 2nd prize (₹)" keyboardType="numeric" value={hostSecondPrize} onChangeText={setHostSecondPrize} />
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Start Date (YYYY-MM-DD)</Text>
                  <TextInput style={styles.textInput} value={hostStartDate} onChangeText={setHostStartDate} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>End Date (YYYY-MM-DD)</Text>
                  <TextInput style={styles.textInput} value={hostEndDate} onChangeText={setHostEndDate} />
                </View>
              </View>

              <Text style={styles.inputLabel}>Host UPI ID (For Entry Fees)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Enter your UPI ID"
                autoCapitalize="none"
                value={hostUpiId}
                onChangeText={setHostUpiId}
              />

              <Text style={styles.inputLabel}>Tournament Poster / Banner</Text>
              <TouchableOpacity
                onPress={() => pickPosterImage('tournament')}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F8FAFC', marginBottom: 10 }}
              >
                {hostBannerUrl ? (
                  <Image source={{ uri: hostBannerUrl }} style={{ width: 48, height: 28, borderRadius: 6 }} />
                ) : (
                  <Ionicons name="image-outline" size={20} color="#16A36A" />
                )}
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#102D24' }}>
                  {hostBannerUrl ? 'Poster Uploaded (Tap to change)' : 'Upload Tournament Poster'}
                </Text>
              </TouchableOpacity>

              {/* Match Format Settings */}
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Max Overs / Bowler</Text>
                  <TextInput style={styles.textInput} keyboardType="numeric" value={hostMaxBowlerOvers} onChangeText={setHostMaxBowlerOvers} />
                </View>
                <View style={{ flex: 1, justifyContent: 'center' }}>
                  <TouchableOpacity
                    style={[styles.checkboxRow, { marginBottom: 4 }]}
                    onPress={() => setHostLastManBatting(!hostLastManBatting)}
                  >
                    <Ionicons name={hostLastManBatting ? 'checkbox' : 'square-outline'} size={18} color="#16A36A" />
                    <Text style={[styles.checkboxLabel, { fontSize: 11 }]}>Last-Man Batting</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.checkboxRow}
                    onPress={() => setHostSuperOver(!hostSuperOver)}
                  >
                    <Ionicons name={hostSuperOver ? 'checkbox' : 'square-outline'} size={18} color="#16A36A" />
                    <Text style={[styles.checkboxLabel, { fontSize: 11 }]}>Super Over on Tie</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* System-Enforced Governance Rules (1 & 2) */}
              <View style={{ backgroundColor: '#F4F7F5', borderRadius: 12, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#E2E8F0', gap: 10 }}>
                <Text style={{ fontSize: 12, fontWeight: '900', color: '#102D24' }}>
                  Tournament Rule Enforcement (System-Enforced)
                </Text>

                <View style={{ backgroundColor: '#FFFFFF', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#E2E8F0' }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#1E293B', marginBottom: 4 }}>
                    1. Defeated Team Re-Entry Allowed?
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 4 }}>
                    <TouchableOpacity
                      onPress={() => setHostAllowReEntry(false)}
                      style={[styles.filterChip, !hostAllowReEntry && styles.filterChipActive]}
                    >
                      <Text style={[styles.filterChipText, !hostAllowReEntry && styles.filterChipTextActive]}>No (Strict Knockout)</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setHostAllowReEntry(true)}
                      style={[styles.filterChip, hostAllowReEntry && styles.filterChipActive]}
                    >
                      <Text style={[styles.filterChipText, hostAllowReEntry && styles.filterChipTextActive]}>Yes (Re-Entry)</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={{ fontSize: 11, color: '#64748B' }}>
                    Agar &apos;No&apos; hai to harne ke baad koi bhi team dobara register nahi kar payegi.
                  </Text>
                </View>

                <View style={{ backgroundColor: '#FFFFFF', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#E2E8F0' }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: '#1E293B', marginBottom: 4 }}>
                    2. Multi-Team Player Rule (एक ही टूर्नामेंट में 2 टीम से खेलना)?
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 4 }}>
                    <TouchableOpacity
                      onPress={() => setHostAllowMultiTeam(false)}
                      style={[styles.filterChip, !hostAllowMultiTeam && styles.filterChipActive]}
                    >
                      <Text style={[styles.filterChipText, !hostAllowMultiTeam && styles.filterChipTextActive]}>Disallow (1 Player = 1 Team)</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setHostAllowMultiTeam(true)}
                      style={[styles.filterChip, hostAllowMultiTeam && styles.filterChipActive]}
                    >
                      <Text style={[styles.filterChipText, hostAllowMultiTeam && styles.filterChipTextActive]}>Allow</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={{ fontSize: 11, color: '#64748B' }}>
                    Disallow hone par ek player ek hi tournament mein 2 teams se nahi khel sakta.
                  </Text>
                </View>
              </View>

              {/* 14 Bilingual (English + Hindi) Tournament Rules Checklist */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <Text style={styles.inputLabel}>
                  Tick Rules to Apply ({selectedRuleIds.length} active)
                </Text>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <TouchableOpacity onPress={() => setSelectedRuleIds(PRESET_RULES_CATALOG.map((r) => r.id))}>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#16A36A' }}>Select All</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setSelectedRuleIds(PRESET_RULES_CATALOG.filter((r) => r.defaultOn).map((r) => r.id))}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#64748B' }}>Reset Default</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={{ gap: 8, marginBottom: 10 }}>
                {PRESET_RULES_CATALOG.map((rule, idx) => {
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
              </View>

              <Text style={styles.inputLabel}>Optional Custom Rule</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Optional: Add 1 extra custom rule line..."
                value={extraCustomRule}
                onChangeText={setExtraCustomRule}
              />

              <TouchableOpacity
                style={styles.submitRegistrationBtn}
                disabled={hostSubmitting}
                onPress={handleHostTournament}
              >
                <Text style={styles.submitRegistrationText}>
                  {hostSubmitting ? 'Publishing...' : 'Publish Tournament'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </>
        )}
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
