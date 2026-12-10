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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { cricketStore, MobileTournament } from '../lib/cricketStore';
import {
  insertSupabaseRegistration,
  createMobileManagedAccount,
  fetchMobileTournaments,
  fetchMobileRegistrations,
} from '../lib/supabaseMobile';

export default function MobileTournamentsScreen() {
  const [filter, setFilter] = useState<'all' | 'ongoing' | 'registration_open'>('all');
  const [selectedTournament, setSelectedTournament] = useState<MobileTournament | null>(null);
  const [rulesLangTab, setRulesLangTab] = useState<'en' | 'hi'>('en');
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Team Registration Form State
  const [teamName, setTeamName] = useState('');
  const [captainName, setCaptainName] = useState('');
  const [captainPhone, setCaptainPhone] = useState('');
  const [captainLoginId, setCaptainLoginId] = useState('');
  const [captainPassword, setCaptainPassword] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [isReEntry, setIsReEntry] = useState(false);
  const [remoteTournaments, setRemoteTournaments] = useState<MobileTournament[]>([]);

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
            organizerUpiId: pd.organizer_upi_id || 'sarotiya.sports@upi',
            teamLimit: Number(t.team_limit || 16),
            overs: `${t.overs || 12} Overs`,
            ballType: String(t.ball_type || '').toLowerCase().includes('leather') ? 'Leather' : 'Tennis',
            hostName: t.organizer_name || 'Tournament Host',
            hostPhone: t.contact_number || '+91 98765 43210',
            rules: {
              allowReEntry: Boolean(t.allow_team_reentry),
              allowMultiTeamPlayer: Boolean(t.allow_multi_team_player_in_same_tournament),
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
      const savedRemote = await insertSupabaseRegistration({
        tournament_id: selectedTournament.id,
        team_name: teamName.trim(),
        captain_name: captainName.trim(),
        captain_phone: captainPhone.trim(),
        city_village: selectedTournament.locality,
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
            </View>
          </View>
        ))}

        <View style={{ height: 30 }} />
      </ScrollView>

      {/* Tournament Details Modal */}
      {selectedTournament && !showRegisterModal && (
        <Modal
          visible={true}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setSelectedTournament(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>{selectedTournament.name}</Text>
                  <Text style={styles.modalSub}>Host: {selectedTournament.hostName} ({selectedTournament.hostPhone})</Text>
                </View>
                <TouchableOpacity onPress={() => setSelectedTournament(null)}>
                  <Ionicons name="close" size={24} color="#1E293B" />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalScroll}>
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
            </View>
          </View>
        </Modal>
      )}

      {/* Team Registration Modal */}
      {selectedTournament && showRegisterModal && (
        <Modal
          visible={true}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setShowRegisterModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>Register Team</Text>
                  <Text style={styles.modalSub}>{selectedTournament.name}</Text>
                </View>
                <TouchableOpacity onPress={() => setShowRegisterModal(false)}>
                  <Ionicons name="close" size={24} color="#1E293B" />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalScroll}>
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

                <Text style={styles.inputLabel}>Captain Full Name *</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Vicky Singh"
                  value={captainName}
                  onChangeText={setCaptainName}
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
                    ? `12-Digit UPI UTR * (Advance ₹${selectedTournament.advanceDeposit} to ${selectedTournament.organizerUpiId || 'sarotiya.sports@upi'})`
                    : `UPI UTR Reference (Optional • Host UPI: ${selectedTournament.organizerUpiId || 'sarotiya.sports@upi'})`}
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
            </View>
          </View>
        </Modal>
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
