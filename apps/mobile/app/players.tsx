import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Modal,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { cricketStore, PlayerRecord } from '../lib/cricketStore';
import { authStore } from '../lib/authStore';
import { addMobilePlayerToSupabase } from '../lib/supabaseMobile';
import { classifyPlayerArchetypes, calculatePlayerMVPPoints } from '@cricketmitra/shared';

export default function MobilePlayersScreen() {
  const [currentUser, setCurrentUser] = useState(authStore.getCurrentUser());
  useEffect(() => authStore.subscribe(setCurrentUser), []);
  const canAddPlayer = currentUser.role === 'captain' || currentUser.role === 'host' || currentUser.role === 'admin';
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<'All' | 'Batsman' | 'Bowler' | 'All-Rounder'>('All');
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerRecord | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // New Player Form State
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newLocality, setNewLocality] = useState('');
  const [newRole, setNewRole] = useState<'Batsman' | 'Bowler' | 'All-Rounder' | 'Wicket-Keeper'>('All-Rounder');
  const [newBattingStyle, setNewBattingStyle] = useState('Right Hand Bat');
  const [newBowlingStyle, setNewBowlingStyle] = useState('Right Arm Medium');

  const allPlayers = cricketStore.getAllPlayers();

  const filteredPlayers = allPlayers.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.phone.includes(searchQuery) ||
      p.locality.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole =
      selectedRoleFilter === 'All' || p.role === selectedRoleFilter;
    return matchesSearch && matchesRole;
  });

  const handleCreatePlayer = async () => {
    if (!newName.trim() || !newPhone.trim() || !newLocality.trim()) {
      Alert.alert('Required Fields', 'Please enter player name, phone number, and locality.');
      return;
    }

    const savedRemote = await addMobilePlayerToSupabase({
      full_name: newName.trim(),
      city: newLocality.trim(),
      playing_role: newRole,
      batting_style: newBattingStyle,
      bowling_style: newBowlingStyle,
    });
    if (!savedRemote) {
      Alert.alert(
        'Database Error',
        'Could not save player to live database. Please check your connection and try again.'
      );
      return;
    }

    const { player, isNew } = cricketStore.registerPlayer({
      name: newName.trim(),
      phone: newPhone.trim(),
      locality: newLocality.trim(),
      role: newRole,
      battingStyle: newBattingStyle,
      bowlingStyle: newBowlingStyle,
      matchesPlayed: 0,
      totalRuns: 0,
      highestScore: '0',
      fifties: 0,
      hundreds: 0,
      strikeRate: 0,
      sixes: 0,
      fours: 0,
      wickets: 0,
      economy: 0,
      bestBowling: '0/0',
      lastPlayedDate: 'Just Added',
      lastMatch: 'No matches yet',
      groundsPlayed: [newLocality.trim()],
      teamsRepresented: [],
    });

    setShowAddModal(false);
    setNewName('');
    setNewPhone('');
    setNewLocality('');

    if (!isNew) {
      Alert.alert(
        'Duplicate Profile Detected & Merged',
        `Player "${player.name}" (${player.phone}) already exists at this location. Linked to existing profile.`
      );
      setSelectedPlayer(player);
    } else {
      Alert.alert(
        'Player Successfully Registered',
        `Naya player "${player.name}" safaltapoorvak save ho gaya hai. Verified ID: ${player.verifiedId}`
      );
      setSelectedPlayer(player);
    }
  };

  return (
    <View style={styles.container}>
      {/* Search Bar */}
      <View style={styles.searchHeader}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color="#64748B" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, WhatsApp, village/city..."
            placeholderTextColor="#94A3B8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        {canAddPlayer && (
          <TouchableOpacity
            style={styles.addPlayerBtn}
            onPress={() => setShowAddModal(true)}
          >
            <Ionicons name="person-add" size={16} color="#FFFFFF" />
            <Text style={styles.addPlayerBtnText}>+ Add Player</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Role Filter Chips */}
      <View style={styles.chipsContainer}>
        {(['All', 'Batsman', 'Bowler', 'All-Rounder'] as const).map((role) => (
          <TouchableOpacity
            key={role}
            style={[
              styles.chip,
              selectedRoleFilter === role && styles.chipActive,
            ]}
            onPress={() => setSelectedRoleFilter(role)}
          >
            <Text
              style={[
                styles.chipText,
                selectedRoleFilter === role && styles.chipTextActive,
              ]}
            >
              {role}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Players List */}
      <ScrollView style={styles.playersList} showsVerticalScrollIndicator={false}>
        <Text style={styles.resultCount}>
          Showing {filteredPlayers.length} verified players
        </Text>

        {filteredPlayers.map((player) => (
          <TouchableOpacity
            key={player.id}
            style={styles.playerCard}
            onPress={() => setSelectedPlayer(player)}
          >
            <View style={styles.avatarContainer}>
              <Text style={styles.avatarText}>
                {player.name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </Text>
            </View>

            <View style={styles.playerMeta}>
              <View style={styles.nameRow}>
                <Text style={styles.playerName}>{player.name}</Text>
                <View style={styles.verifiedBadge}>
                  <Ionicons name="shield-checkmark" size={12} color="#16A36A" />
                  <Text style={styles.verifiedText}>Verified</Text>
                </View>
              </View>

              <Text style={styles.playerLocality}>📍 {player.locality}</Text>
              <Text style={{ fontSize: 10, fontWeight: '800', color: '#0369A1', marginBottom: 2 }}>
                Permanent ID: {player.verifiedId || player.id}
              </Text>
              <Text style={styles.playerRoleText}>
                {player.role} • {player.matchesPlayed} Matches • {classifyPlayerArchetypes({
                  playingRole: player.role,
                  runs: player.totalRuns,
                  matches: player.matchesPlayed,
                  strikeRate: player.strikeRate || 100,
                  wickets: player.wickets,
                })[0]?.label || 'Club Player'}
              </Text>
            </View>

            <View style={styles.playerStatsCol}>
              <Text style={styles.statPrimary}>{player.totalRuns} R</Text>
              <Text style={styles.statSecondary}>{player.wickets} W</Text>
              <Text style={{ fontSize: 9, fontWeight: '800', color: '#B45309' }}>
                {calculatePlayerMVPPoints({
                  playerId: player.id,
                  playerName: player.name,
                  teamId: 'tm-1',
                  teamName: player.locality,
                  batting: {
                    runs: player.totalRuns,
                    balls: Math.max(1, Math.round((player.totalRuns / Math.max(80, player.strikeRate || 100)) * 100)),
                    fours: Math.floor(player.totalRuns / 12),
                    sixes: player.sixes || 0,
                    isOut: true,
                  },
                  bowling: {
                    overs: player.matchesPlayed * 2,
                    maidens: 0,
                    runsConceded: player.wickets * 18,
                    wickets: player.wickets,
                    dotBalls: player.matchesPlayed * 3,
                  },
                }).totalPoints.toFixed(0)} MVP
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Player Career Profile Modal */}
      {selectedPlayer && (
        <Modal
          visible={true}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setSelectedPlayer(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalTitle}>{selectedPlayer.name}</Text>
                  <Text style={styles.modalSub}>{selectedPlayer.verifiedId}</Text>
                </View>
                <TouchableOpacity onPress={() => setSelectedPlayer(null)}>
                  <Ionicons name="close" size={24} color="#1E293B" />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalScroll}>
                {/* ID & Protection Badge */}
                <View style={styles.dedupNoticeBox}>
                  <Ionicons name="shield-checkmark" size={18} color="#16A36A" />
                  <Text style={styles.dedupNoticeText}>
                    Lifetime Verified Profile: Linked to {selectedPlayer.phone}. Duplicate profile creation is permanently locked.
                  </Text>
                </View>

                {/* Main Stats Grid */}
                <View style={styles.statsGrid}>
                  <View style={styles.gridBox}>
                    <Text style={styles.gridNum}>{selectedPlayer.matchesPlayed}</Text>
                    <Text style={styles.gridLbl}>Matches</Text>
                  </View>
                  <View style={styles.gridBox}>
                    <Text style={[styles.gridNum, { color: '#B45309' }]}>
                      {selectedPlayer.totalRuns}
                    </Text>
                    <Text style={styles.gridLbl}>Total Runs</Text>
                  </View>
                  <View style={styles.gridBox}>
                    <Text style={[styles.gridNum, { color: '#7C3AED' }]}>
                      {selectedPlayer.wickets}
                    </Text>
                    <Text style={styles.gridLbl}>Wickets</Text>
                  </View>
                  <View style={styles.gridBox}>
                    <Text style={styles.gridNum}>{selectedPlayer.highestScore}</Text>
                    <Text style={styles.gridLbl}>Highest</Text>
                  </View>
                </View>

                {/* Detailed Analytics */}
                <View style={styles.detailCard}>
                  <Text style={styles.sectionTitle}>Batting & Bowling Metrics</Text>
                  <View style={styles.metricRow}>
                    <Text style={styles.metricLabel}>Strike Rate:</Text>
                    <Text style={styles.metricVal}>{selectedPlayer.strikeRate}</Text>
                  </View>
                  <View style={styles.metricRow}>
                    <Text style={styles.metricLabel}>Fifties / Hundreds:</Text>
                    <Text style={styles.metricVal}>
                      {selectedPlayer.fifties} / {selectedPlayer.hundreds}
                    </Text>
                  </View>
                  <View style={styles.metricRow}>
                    <Text style={styles.metricLabel}>Sixes / Fours:</Text>
                    <Text style={styles.metricVal}>
                      {selectedPlayer.sixes} 6s / {selectedPlayer.fours} 4s
                    </Text>
                  </View>
                  <View style={styles.metricRow}>
                    <Text style={styles.metricLabel}>Bowling Economy:</Text>
                    <Text style={styles.metricVal}>{selectedPlayer.economy || 'N/A'}</Text>
                  </View>
                  <View style={styles.metricRow}>
                    <Text style={styles.metricLabel}>Best Bowling:</Text>
                    <Text style={styles.metricVal}>{selectedPlayer.bestBowling}</Text>
                  </View>
                </View>

                {/* "Kaha Kaha Khela Hai" Ground History */}
                <View style={styles.detailCard}>
                  <Text style={styles.sectionTitle}>🏟️ Kaha Kaha Khela Hai (Grounds & Venues)</Text>
                  <Text style={styles.sectionSub}>Permanent match records across local districts</Text>
                  {selectedPlayer.groundsPlayed.map((ground, idx) => (
                    <View key={idx} style={styles.groundRow}>
                      <Ionicons name="location" size={14} color="#16A36A" />
                      <Text style={styles.groundText}>{ground}</Text>
                    </View>
                  ))}
                </View>

                {/* Teams Played For */}
                <View style={styles.detailCard}>
                  <Text style={styles.sectionTitle}>👕 Teams Represented</Text>
                  <View style={styles.teamsRow}>
                    {selectedPlayer.teamsRepresented.length > 0 ? (
                      selectedPlayer.teamsRepresented.map((team, idx) => (
                        <View key={idx} style={styles.teamTag}>
                          <Text style={styles.teamTagText}>{team}</Text>
                        </View>
                      ))
                    ) : (
                      <Text style={styles.noTeamText}>Not assigned to team yet</Text>
                    )}
                  </View>
                </View>

                {/* Last Match Played */}
                <View style={styles.detailCard}>
                  <Text style={styles.sectionTitle}>📅 Last Match Played</Text>
                  <Text style={styles.lastMatchTitle}>{selectedPlayer.lastMatch}</Text>
                  <Text style={styles.lastMatchDate}>Date: {selectedPlayer.lastPlayedDate}</Text>
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}

      {/* Add New Player Modal */}
      <Modal
        visible={showAddModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowAddModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add / Verify Player</Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <Ionicons name="close" size={24} color="#1E293B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll}>
              <Text style={styles.modalHelp}>
                Enter player details. If this player already exists by WhatsApp or Location, system will automatically merge with their existing profile!
              </Text>

              <Text style={styles.inputLabel}>Full Name *</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Vicky Singh"
                value={newName}
                onChangeText={setNewName}
              />

              <Text style={styles.inputLabel}>WhatsApp / Mobile Number * (Deduplication Anchor)</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Enter 10-digit mobile number"
                keyboardType="phone-pad"
                value={newPhone}
                onChangeText={setNewPhone}
              />

              <Text style={styles.inputLabel}>Locality / Village / District *</Text>
              <TextInput
                style={styles.textInput}
                placeholder="Enter city or locality"
                value={newLocality}
                onChangeText={setNewLocality}
              />

              <Text style={styles.inputLabel}>Playing Role</Text>
              <View style={styles.rolePickerRow}>
                {(['Batsman', 'Bowler', 'All-Rounder', 'Wicket-Keeper'] as const).map(
                  (role) => (
                    <TouchableOpacity
                      key={role}
                      style={[
                        styles.roleSelectBtn,
                        newRole === role && styles.roleSelectBtnActive,
                      ]}
                      onPress={() => setNewRole(role)}
                    >
                      <Text
                        style={[
                          styles.roleSelectText,
                          newRole === role && styles.roleSelectTextActive,
                        ]}
                      >
                        {role}
                      </Text>
                    </TouchableOpacity>
                  )
                )}
              </View>

              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleCreatePlayer}
              >
                <Text style={styles.submitBtnText}>Verify & Save Player</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F7F5',
  },
  searchHeader: {
    flexDirection: 'row',
    padding: 14,
    backgroundColor: '#102D24',
    gap: 10,
    alignItems: 'center',
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    alignItems: 'center',
    paddingHorizontal: 10,
    height: 42,
  },
  searchIcon: {
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
  },
  addPlayerBtn: {
    backgroundColor: '#16A36A',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 4,
  },
  addPlayerBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 12,
  },
  chipsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 8,
  },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
  },
  chipActive: {
    backgroundColor: '#102D24',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  chipTextActive: {
    color: '#F4B942',
  },
  playersList: {
    flex: 1,
    padding: 14,
  },
  resultCount: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
    marginBottom: 10,
  },
  playerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
  },
  avatarContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#102D24',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: '#F4B942',
    fontWeight: 'bold',
    fontSize: 14,
  },
  playerMeta: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  playerName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    gap: 2,
  },
  verifiedText: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#166534',
  },
  playerLocality: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  playerRoleText: {
    fontSize: 11,
    color: '#16A36A',
    fontWeight: '600',
    marginTop: 2,
  },
  playerStatsCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  statPrimary: {
    fontSize: 13,
    fontWeight: '900',
    color: '#B45309',
  },
  statSecondary: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#7C3AED',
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
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#102D24',
  },
  modalSub: {
    fontSize: 11,
    color: '#64748B',
  },
  modalScroll: {
    marginTop: 14,
  },
  dedupNoticeBox: {
    flexDirection: 'row',
    backgroundColor: '#F0FDF4',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  dedupNoticeText: {
    flex: 1,
    fontSize: 11,
    color: '#166534',
    fontWeight: '600',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  gridBox: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  gridNum: {
    fontSize: 18,
    fontWeight: '900',
    color: '#102D24',
  },
  gridLbl: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '700',
    marginTop: 2,
  },
  detailCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#102D24',
    marginBottom: 4,
  },
  sectionSub: {
    fontSize: 11,
    color: '#64748B',
    marginBottom: 10,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  metricLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  metricVal: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  groundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  groundText: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '500',
  },
  teamsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  teamTag: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  teamTagText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#0284C7',
  },
  noTeamText: {
    fontSize: 12,
    color: '#94A3B8',
    fontStyle: 'italic',
  },
  lastMatchTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#1E293B',
    marginTop: 4,
  },
  lastMatchDate: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  modalHelp: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 14,
    lineHeight: 18,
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
  rolePickerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 16,
  },
  roleSelectBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  roleSelectBtnActive: {
    backgroundColor: '#102D24',
    borderColor: '#102D24',
  },
  roleSelectText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
  },
  roleSelectTextActive: {
    color: '#F4B942',
  },
  submitBtn: {
    backgroundColor: '#16A36A',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 24,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
});
