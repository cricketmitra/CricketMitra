import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Switch,
  Alert,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {
  createMobileTournamentInSupabase,
  updateMobileTournamentInSupabase,
  uploadMobileMediaToDrive,
} from '../lib/supabaseMobile';
import { authStore } from '../lib/authStore';

export interface TournamentFormModalProps {
  visible: boolean;
  mode: 'create' | 'edit';
  initialTournament?: any;
  isAdmin?: boolean;
  defaultContactPhone?: string;
  onClose: () => void;
  onSuccess: () => void;
}

const todayIso = () => new Date().toISOString().split('T')[0];

export default function TournamentFormModal({
  visible,
  mode,
  initialTournament,
  isAdmin = false,
  defaultContactPhone = '',
  onClose,
  onSuccess,
}: TournamentFormModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [uploadingField, setUploadingField] = useState<'banner' | 'logo' | null>(null);

  const [name, setName] = useState('');
  const [venueName, setVenueName] = useState('');
  const [locality, setLocality] = useState('');
  const [contactNumber, setContactNumber] = useState(defaultContactPhone);
  const [description, setDescription] = useState('');

  const [startDate, setStartDate] = useState(todayIso());
  const [endDate, setEndDate] = useState(todayIso());
  const [regStartDate, setRegStartDate] = useState(todayIso());
  const [regEndDate, setRegEndDate] = useState(todayIso());

  const [format, setFormat] = useState('knockout');
  const [matchType, setMatchType] = useState('T20');
  const [overs, setOvers] = useState('20');
  const [maxBowlerOvers, setMaxBowlerOvers] = useState('4');
  const [ballType, setBallType] = useState('green_tennis');
  const [scheduleMode, setScheduleMode] = useState('day_only');
  const [teamLimit, setTeamLimit] = useState('16');
  const [maxSquadSize, setMaxSquadSize] = useState('15');

  const [entryFee, setEntryFee] = useState('');
  const [advanceDepositFee, setAdvanceDepositFee] = useState('');
  const [prizeFirst, setPrizeFirst] = useState('');
  const [prizeSecond, setPrizeSecond] = useState('');
  const [winnerTrophy, setWinnerTrophy] = useState('');
  const [manOfTheSeries, setManOfTheSeries] = useState('');
  const [organizerUpiId, setOrganizerUpiId] = useState('');
  const [organizerUpiName, setOrganizerUpiName] = useState('');

  const [lastManBatting, setLastManBatting] = useState(false);
  const [superOver, setSuperOver] = useState(true);
  const [allowReEntry, setAllowReEntry] = useState(false);
  const [reEntryFee, setReEntryFee] = useState('');
  const [allowMultiTeam, setAllowMultiTeam] = useState(false);
  const [lbwRule, setLbwRule] = useState('No (Tennis Standard)');
  const [freeHitRule, setFreeHitRule] = useState('Yes (All No-Balls)');
  const [boxBoundaryRule, setBoxBoundaryRule] = useState('No Obstruction (Open Ground)');
  const [rulesEnglish, setRulesEnglish] = useState(
    'No LBW rule applicable for tennis/tape ball matches.\nFree hit on all front-foot and height no-balls.\nField umpire decision is final.'
  );
  const [rulesHindi, setRulesHindi] = useState(
    'टेनिस व टेप-बॉल मैचों में LBW आउट मान्य नहीं होगा।\nसभी नो-बॉल पर अगली गेंद फ्री हिट रहेगी।\nमैदान पर अंपायरों का निर्णय अंतिम एवं सर्वमान्य होगा।'
  );

  const [bannerUrl, setBannerUrl] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [status, setStatus] = useState('draft');

  useEffect(() => {
    if (!visible) return;
    if (mode === 'edit' && initialTournament) {
      const pd = initialTournament.prize_details || {};
      setName(String(initialTournament.name || ''));
      setVenueName(String(initialTournament.venue_name || ''));
      setLocality(String(pd.locality || ''));
      setContactNumber(String(initialTournament.contact_number || defaultContactPhone || ''));
      setDescription(String(initialTournament.description || ''));
      setStartDate(String(initialTournament.start_date || todayIso()));
      setEndDate(String(initialTournament.end_date || todayIso()));
      setRegStartDate(String(initialTournament.registration_start_date || initialTournament.start_date || todayIso()));
      setRegEndDate(String(initialTournament.registration_end_date || initialTournament.start_date || todayIso()));
      setFormat(String(initialTournament.format || 'knockout'));
      setMatchType(String(initialTournament.match_type || 'T20'));
      setOvers(String(initialTournament.overs ?? 20));
      setMaxBowlerOvers(String(pd.max_overs_per_bowler ?? 4));
      setBallType(String(initialTournament.ball_type || 'green_tennis'));
      setScheduleMode(String(pd.schedule_mode || 'day_only'));
      setTeamLimit(String(initialTournament.team_limit ?? 16));
      setMaxSquadSize(String(pd.max_squad_size ?? 15));
      setEntryFee(String(initialTournament.entry_fee ?? 0));
      setAdvanceDepositFee(String(pd.advance_deposit_fee ?? 0));
      setPrizeFirst(String(initialTournament.prize_first ?? 0));
      setPrizeSecond(String(initialTournament.prize_second ?? pd.second_prize ?? 0));
      setWinnerTrophy(String(pd.winner_trophy || ''));
      setManOfTheSeries(String(pd.man_of_the_series || ''));
      setOrganizerUpiId(String(pd.organizer_upi_id || ''));
      setOrganizerUpiName(String(pd.organizer_upi_name || ''));
      setLastManBatting(Boolean(pd.last_man_batting));
      setSuperOver(pd.super_over_on_tie !== false);
      setAllowReEntry(Boolean(pd.allow_team_reentry));
      setReEntryFee(String(pd.team_reentry_fee ?? 0));
      setAllowMultiTeam(Boolean(pd.allow_multi_team_player));
      setLbwRule(String(pd.lbw_rule || 'No (Tennis Standard)'));
      setFreeHitRule(String(pd.free_hit_rule || 'Yes (All No-Balls)'));
      setBoxBoundaryRule(String(pd.box_boundary_rule || 'No Obstruction (Open Ground)'));
      setRulesEnglish(
        Array.isArray(initialTournament.rules) ? initialTournament.rules.join('\n') : ''
      );
      setRulesHindi(Array.isArray(pd.rules_hindi) ? pd.rules_hindi.join('\n') : '');
      setBannerUrl(String(initialTournament.banner_url || ''));
      setLogoUrl(String(initialTournament.logo_url || ''));
      setStatus(String(initialTournament.status || 'draft'));
    } else {
      setName('');
      setVenueName('');
      setLocality('');
      setContactNumber(defaultContactPhone || '');
      setDescription('');
      setStartDate(todayIso());
      setEndDate(todayIso());
      setRegStartDate(todayIso());
      setRegEndDate(todayIso());
      setFormat('knockout');
      setMatchType('T20');
      setOvers('20');
      setMaxBowlerOvers('4');
      setBallType('green_tennis');
      setScheduleMode('day_only');
      setTeamLimit('16');
      setMaxSquadSize('15');
      setEntryFee('');
      setAdvanceDepositFee('');
      setPrizeFirst('');
      setPrizeSecond('');
      setWinnerTrophy('');
      setManOfTheSeries('');
      setOrganizerUpiId('');
      setOrganizerUpiName('');
      setLastManBatting(false);
      setSuperOver(true);
      setAllowReEntry(false);
      setReEntryFee('');
      setAllowMultiTeam(false);
      setLbwRule('No (Tennis Standard)');
      setFreeHitRule('Yes (All No-Balls)');
      setBoxBoundaryRule('No Obstruction (Open Ground)');
      setBannerUrl('');
      setLogoUrl('');
      setStatus(isAdmin ? 'registration_open' : 'draft');
    }
  }, [visible, mode, initialTournament, isAdmin, defaultContactPhone]);

  const pickImage = async (target: 'banner' | 'logo') => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Required', 'Please allow photo library access.');
      return;
    }
    const pick = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: target === 'banner' ? [16, 9] : [1, 1],
      quality: 0.65,
      base64: true,
    });
    if (!pick.canceled && pick.assets?.[0]?.base64) {
      setUploadingField(target);
      const up = await uploadMobileMediaToDrive({
        fileName: `tournament_${target}_${Date.now()}.jpg`,
        mimeType: 'image/jpeg',
        folder: 'tournaments',
        base64Data: pick.assets[0].base64,
      });
      setUploadingField(null);
      if (up.success && up.url) {
        if (target === 'banner') setBannerUrl(up.url);
        else setLogoUrl(up.url);
      } else {
        Alert.alert('Upload Failed', up.error || 'Could not upload image.');
      }
    }
  };

  const handleSave = async () => {
    if (!name.trim() || !venueName.trim()) {
      Alert.alert('Required Fields', 'Please enter Tournament Name and Ground/Venue Name.');
      return;
    }
    setSubmitting(true);

    const rulesEnArr = rulesEnglish.split('\n').map((s) => s.trim()).filter(Boolean);
    const rulesHiArr = rulesHindi.split('\n').map((s) => s.trim()).filter(Boolean);
    const approvalState =
      status === 'draft' ? 'pending_approval' : status === 'cancelled' ? 'rejected' : 'approved';

    const currentAuthUser = authStore.getCurrentUser();
    const prizeDetails = {
      ...(initialTournament?.prize_details || {}),
      first_prize: Number(prizeFirst) || 0,
      second_prize: Number(prizeSecond) || 0,
      winner_trophy: winnerTrophy.trim() || 'Champion Trophy',
      man_of_the_series: manOfTheSeries.trim() || 'Trophy + Cash Award',
      locality: locality.trim(),
      advance_deposit_fee: Number(advanceDepositFee) || 0,
      organizer_upi_id: organizerUpiId.trim(),
      organizer_upi_name: organizerUpiName.trim(),
      organizer_login_id:
        initialTournament?.prize_details?.organizer_login_id ||
        currentAuthUser.username ||
        (currentAuthUser as any).email ||
        '',
      organizer_name:
        initialTournament?.prize_details?.organizer_name ||
        currentAuthUser.name ||
        'Organizer',
      organizer_phone:
        initialTournament?.prize_details?.organizer_phone ||
        contactNumber.trim() ||
        currentAuthUser.phone ||
        '',
      schedule_mode: scheduleMode,
      max_overs_per_bowler: Number(maxBowlerOvers) || 2,
      max_squad_size: Number(maxSquadSize) || 15,
      last_man_batting: lastManBatting,
      super_over_on_tie: superOver,
      allow_team_reentry: allowReEntry,
      team_reentry_fee: Number(reEntryFee) || 0,
      allow_multi_team_player: allowMultiTeam,
      lbw_rule: lbwRule.trim(),
      free_hit_rule: freeHitRule.trim(),
      box_boundary_rule: boxBoundaryRule.trim(),
      rules_hindi: rulesHiArr,
      approval_state: approvalState,
    };

    if (mode === 'create') {
      const targetStatus = isAdmin ? 'registration_open' : 'draft';
      prizeDetails.approval_state = isAdmin ? 'approved' : 'pending_approval';
      const res = await createMobileTournamentInSupabase({
        name: name.trim(),
        venue_name: venueName.trim(),
        entry_fee: Number(entryFee) || 0,
        prize_first: Number(prizeFirst) || 0,
        prize_second: Number(prizeSecond) || 0,
        overs: Number(overs) || 20,
        ball_type: ballType,
        contact_number: contactNumber.trim() || '+91 99999 00000',
        format,
        match_type: matchType,
        team_limit: Number(teamLimit) || 16,
        start_date: startDate,
        end_date: endDate,
        registration_start_date: regStartDate,
        registration_end_date: regEndDate,
        banner_url: bannerUrl.trim() || '/favicon.svg',
        logo_url: logoUrl.trim() || '/favicon.svg',
        rules: rulesEnArr,
        prize_details: prizeDetails,
        description: description.trim(),
        status: targetStatus,
      });
      setSubmitting(false);
      if (res.success) {
        Alert.alert(
          isAdmin ? 'Tournament Published!' : 'Submitted for Approval!',
          isAdmin
            ? `${name.trim()} is now live.`
            : `${name.trim()} has been sent to Admin for approval.`
        );
        onSuccess();
      } else {
        Alert.alert('Create Failed', res.error || 'Could not create tournament.');
      }
      return;
    }

    const ok = await updateMobileTournamentInSupabase(initialTournament.id, {
      name: name.trim(),
      venue_name: venueName.trim(),
      contact_number: contactNumber.trim(),
      description: description.trim(),
      start_date: startDate,
      end_date: endDate,
      registration_start_date: regStartDate,
      registration_end_date: regEndDate,
      format,
      match_type: matchType,
      overs: Number(overs) || 20,
      ball_type: ballType,
      team_limit: Number(teamLimit) || 16,
      entry_fee: Number(entryFee) || 0,
      prize_first: Number(prizeFirst) || 0,
      prize_second: Number(prizeSecond) || 0,
      banner_url: bannerUrl.trim() || '/favicon.svg',
      logo_url: logoUrl.trim() || '/favicon.svg',
      rules: rulesEnArr,
      status,
      prize_details: prizeDetails,
    });
    setSubmitting(false);
    if (ok) {
      Alert.alert('Saved', `"${name.trim()}" updated successfully!`);
      onSuccess();
    } else {
      Alert.alert('Update Failed', 'Could not update tournament in database. Please check connection.');
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>
            {mode === 'create' ? 'Host New Tournament' : 'Edit Tournament (All Fields)'}
          </Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.sectionTitle}>1. Basic Info</Text>
          <Text style={styles.label}>Tournament Name *</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Enter tournament title" />
          <Text style={styles.label}>Ground / Venue Name *</Text>
          <TextInput style={styles.input} value={venueName} onChangeText={setVenueName} placeholder="Enter ground name" />
          <Text style={styles.label}>City / Locality</Text>
          <TextInput style={styles.input} value={locality} onChangeText={setLocality} placeholder="City or block" />
          <Text style={styles.label}>Contact Phone / WhatsApp</Text>
          <TextInput style={styles.input} value={contactNumber} onChangeText={setContactNumber} keyboardType="phone-pad" />
          <Text style={styles.label}>Description</Text>
          <TextInput style={[styles.input, { height: 70 }]} multiline value={description} onChangeText={setDescription} />

          {mode === 'edit' && (
            <>
              <Text style={styles.label}>Tournament Status</Text>
              <View style={styles.pillRow}>
                {(isAdmin
                  ? ['draft', 'registration_open', 'published', 'ongoing', 'completed', 'cancelled']
                  : ['registration_open', 'ongoing', 'registration_closed', 'completed']
                ).map((st) => (
                  <TouchableOpacity
                    key={st}
                    style={[styles.pill, status === st && styles.pillActive]}
                    onPress={() => setStatus(st)}
                  >
                    <Text style={[styles.pillText, status === st && styles.pillTextActive]}>
                      {st === 'draft' ? 'PENDING' : st === 'cancelled' ? 'REJECTED' : st.replace(/_/g, ' ').toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}

          <Text style={styles.sectionTitle}>2. Dates (YYYY-MM-DD)</Text>
          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={styles.label}>Start Date</Text>
              <TextInput style={styles.input} value={startDate} onChangeText={setStartDate} />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>End Date</Text>
              <TextInput style={styles.input} value={endDate} onChangeText={setEndDate} />
            </View>
          </View>
          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={styles.label}>Reg. Start Date</Text>
              <TextInput style={styles.input} value={regStartDate} onChangeText={setRegStartDate} />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Reg. End Date</Text>
              <TextInput style={styles.input} value={regEndDate} onChangeText={setRegEndDate} />
            </View>
          </View>

          <Text style={styles.sectionTitle}>3. Prizes, Trophies & Entry Fee</Text>
          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={styles.label}>Entry Fee (₹)</Text>
              <TextInput style={styles.input} value={entryFee} onChangeText={setEntryFee} keyboardType="numeric" placeholder="0" />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Advance Deposit (₹)</Text>
              <TextInput style={styles.input} value={advanceDepositFee} onChangeText={setAdvanceDepositFee} keyboardType="numeric" placeholder="0" />
            </View>
          </View>
          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={styles.label}>1st Prize (₹)</Text>
              <TextInput style={styles.input} value={prizeFirst} onChangeText={setPrizeFirst} keyboardType="numeric" placeholder="0" />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>2nd Prize (₹)</Text>
              <TextInput style={styles.input} value={prizeSecond} onChangeText={setPrizeSecond} keyboardType="numeric" placeholder="0" />
            </View>
          </View>
          <Text style={styles.label}>Winner Trophy</Text>
          <TextInput style={styles.input} value={winnerTrophy} onChangeText={setWinnerTrophy} placeholder="e.g. Gold Champion Trophy + Medals" />
          <Text style={styles.label}>Man of the Series Award</Text>
          <TextInput style={styles.input} value={manOfTheSeries} onChangeText={setManOfTheSeries} placeholder="e.g. Bike / LED TV / Trophy + Cash" />
          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={styles.label}>Organizer UPI ID</Text>
              <TextInput style={styles.input} value={organizerUpiId} onChangeText={setOrganizerUpiId} placeholder="name@upi" />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>UPI Holder Name</Text>
              <TextInput style={styles.input} value={organizerUpiName} onChangeText={setOrganizerUpiName} placeholder="Account name" />
            </View>
          </View>

          <Text style={styles.sectionTitle}>4. Format, Match Settings & Rules</Text>
          <Text style={styles.label}>Tournament Format</Text>
          <View style={styles.pillRow}>
            {['knockout', 'league', 'round_robin', 'group_knockout'].map((f) => (
              <TouchableOpacity key={f} style={[styles.pill, format === f && styles.pillActive]} onPress={() => setFormat(f)}>
                <Text style={[styles.pillText, format === f && styles.pillTextActive]}>{f.replace(/_/g, ' ').toUpperCase()}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.label}>Match Type</Text>
          <View style={styles.pillRow}>
            {['T10', 'T20', 'CUSTOM'].map((m) => (
              <TouchableOpacity key={m} style={[styles.pill, matchType === m && styles.pillActive]} onPress={() => setMatchType(m)}>
                <Text style={[styles.pillText, matchType === m && styles.pillTextActive]}>{m}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.label}>Ball Type</Text>
          <View style={styles.pillRow}>
            {['green_tennis', 'red_tennis', 'leather'].map((b) => (
              <TouchableOpacity key={b} style={[styles.pill, ballType === b && styles.pillActive]} onPress={() => setBallType(b)}>
                <Text style={[styles.pillText, ballType === b && styles.pillTextActive]}>{b.replace(/_/g, ' ').toUpperCase()}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.label}>Schedule Mode</Text>
          <View style={styles.pillRow}>
            {['day_only', 'day_night', 'night_only'].map((s) => (
              <TouchableOpacity key={s} style={[styles.pill, scheduleMode === s && styles.pillActive]} onPress={() => setScheduleMode(s)}>
                <Text style={[styles.pillText, scheduleMode === s && styles.pillTextActive]}>{s.replace(/_/g, ' ').toUpperCase()}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={styles.label}>Overs / Innings</Text>
              <TextInput style={styles.input} value={overs} onChangeText={setOvers} keyboardType="numeric" />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Max Overs / Bowler</Text>
              <TextInput style={styles.input} value={maxBowlerOvers} onChangeText={setMaxBowlerOvers} keyboardType="numeric" />
            </View>
          </View>
          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={styles.label}>Team Limit</Text>
              <TextInput style={styles.input} value={teamLimit} onChangeText={setTeamLimit} keyboardType="numeric" />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Max Squad Size</Text>
              <TextInput style={styles.input} value={maxSquadSize} onChangeText={setMaxSquadSize} keyboardType="numeric" />
            </View>
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Last Man Batting</Text>
            <Switch value={lastManBatting} onValueChange={setLastManBatting} />
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Super Over on Tie</Text>
            <Switch value={superOver} onValueChange={setSuperOver} />
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Allow Multi-Team Player</Text>
            <Switch value={allowMultiTeam} onValueChange={setAllowMultiTeam} />
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Allow Team Re-entry</Text>
            <Switch value={allowReEntry} onValueChange={setAllowReEntry} />
          </View>
          {allowReEntry && (
            <>
              <Text style={styles.label}>Re-entry Fee (₹)</Text>
              <TextInput style={styles.input} value={reEntryFee} onChangeText={setReEntryFee} keyboardType="numeric" />
            </>
          )}

          <Text style={styles.label}>LBW Rule</Text>
          <TextInput style={styles.input} value={lbwRule} onChangeText={setLbwRule} />
          <Text style={styles.label}>Free Hit Rule</Text>
          <TextInput style={styles.input} value={freeHitRule} onChangeText={setFreeHitRule} />
          <Text style={styles.label}>Box / Boundary Rule</Text>
          <TextInput style={styles.input} value={boxBoundaryRule} onChangeText={setBoxBoundaryRule} />
          <Text style={styles.label}>Rules (English, one per line)</Text>
          <TextInput style={[styles.input, { height: 80 }]} multiline value={rulesEnglish} onChangeText={setRulesEnglish} />
          <Text style={styles.label}>Rules (Hindi, one per line)</Text>
          <TextInput style={[styles.input, { height: 80 }]} multiline value={rulesHindi} onChangeText={setRulesHindi} />

          <Text style={styles.sectionTitle}>5. Media</Text>
          <View style={styles.row2}>
            <TouchableOpacity style={styles.uploadBtn} onPress={() => pickImage('banner')} disabled={uploadingField !== null}>
              <Text style={styles.uploadBtnText}>
                {uploadingField === 'banner' ? 'Uploading...' : bannerUrl ? '✓ Change Banner' : 'Upload Banner'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.uploadBtn} onPress={() => pickImage('logo')} disabled={uploadingField !== null}>
              <Text style={styles.uploadBtnText}>
                {uploadingField === 'logo' ? 'Uploading...' : logoUrl ? '✓ Change Logo' : 'Upload Logo'}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.saveBtn, submitting && { opacity: 0.6 }]}
            onPress={handleSave}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveBtnText}>
                {mode === 'create' ? 'Submit Tournament' : 'Save All Changes'}
              </Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F7F5' },
  header: {
    backgroundColor: '#102D24',
    paddingHorizontal: 16,
    paddingTop: 48,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  closeBtn: { padding: 6, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 8 },
  scroll: { padding: 16, paddingBottom: 48 },
  sectionTitle: { fontSize: 13, fontWeight: '900', color: '#102D24', marginTop: 14, marginBottom: 6, textTransform: 'uppercase' },
  label: { fontSize: 11, fontWeight: '700', color: '#475569', marginTop: 8, marginBottom: 4 },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#0F172A',
  },
  row2: { flexDirection: 'row', gap: 10 },
  col: { flex: 1 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 4 },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  pillActive: { backgroundColor: '#102D24', borderColor: '#102D24' },
  pillText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  pillTextActive: { color: '#FFFFFF' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 8,
  },
  switchLabel: { fontSize: 12, fontWeight: '700', color: '#1E293B' },
  uploadBtn: {
    flex: 1,
    backgroundColor: '#E2E8F0',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 6,
  },
  uploadBtnText: { fontSize: 12, fontWeight: '800', color: '#102D24' },
  saveBtn: {
    backgroundColor: '#16A36A',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
});
