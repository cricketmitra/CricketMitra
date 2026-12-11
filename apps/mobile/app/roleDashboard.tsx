import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { authStore, MobileUserProfile } from '../lib/authStore';
import {
  fetchMobileLiveMatchesWithSnapshots,
  fetchMobileTeamPlayers,
  updateMobileProfileInSupabase,
  fetchSupabasePlayers,
} from '../lib/supabaseMobile';
import { navStore } from '../lib/navStore';

type DashboardMode = 'captain' | 'player';

export default function MobileRoleDashboardScreen({ mode }: { mode: DashboardMode }) {
  const [user, setUser] = useState<MobileUserProfile>(authStore.getCurrentUser());
  const [activeTab, setActiveTab] = useState<'overview' | 'profile' | 'squad' | 'matches'>('overview');
  const [squad, setSquad] = useState<any[]>([]);
  const [matches, setMatches] = useState<any[]>([]);
  const [displayName, setDisplayName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [locality, setLocality] = useState(user.locality);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsubscribe = authStore.subscribe((next) => {
      setUser(next);
      setDisplayName(next.name);
      setPhone(next.phone);
      setLocality(next.locality);
    });
    const teamName = user.teams[0] || '';
    Promise.all([
      mode === 'captain'
        ? fetchMobileTeamPlayers(teamName, locality)
        : fetchSupabasePlayers(),
      fetchMobileLiveMatchesWithSnapshots(),
    ]).then(([players, liveMatches]) => {
      setSquad(Array.isArray(players) ? players : []);
      setMatches(
        Array.isArray(liveMatches)
          ? liveMatches.filter((match) =>
              mode === 'captain'
                ? match.teamAName.toLowerCase() === teamName.toLowerCase() ||
                  match.teamBName.toLowerCase() === teamName.toLowerCase()
                : true
            )
          : []
      );
    });
    return unsubscribe;
  }, [mode]);

  const saveProfile = async () => {
    if (!displayName.trim()) {
      Alert.alert('Name Required', 'Please enter your display name.');
      return;
    }
    setSaving(true);
    const username =
      user.username ||
      (user.digitalId ? user.digitalId.toLowerCase() : '') ||
      user.id;
    const result = await updateMobileProfileInSupabase({
      username,
      name: displayName.trim(),
      phone: phone.trim(),
      role: user.role,
    });
    setSaving(false);
    if (!result.ok) {
      Alert.alert('Save Failed', result.error || 'Could not update live profile.');
      return;
    }
    authStore.setUserProfile({
      ...user,
      username,
      name: displayName.trim(),
      phone: phone.trim(),
      locality: locality.trim() || user.locality,
    });
    Alert.alert('Profile Updated', 'Your profile is synced with CricketMitra.');
  };

  const tabs =
    mode === 'captain'
      ? [
          { id: 'overview' as const, label: 'Overview', icon: 'grid-outline' as const },
          { id: 'squad' as const, label: 'Squad', icon: 'people-outline' as const },
          { id: 'matches' as const, label: 'Matches', icon: 'calendar-outline' as const },
          { id: 'profile' as const, label: 'Settings', icon: 'settings-outline' as const },
        ]
      : [
          { id: 'overview' as const, label: 'Overview', icon: 'grid-outline' as const },
          { id: 'profile' as const, label: 'Profile', icon: 'person-outline' as const },
          { id: 'matches' as const, label: 'History', icon: 'time-outline' as const },
        ];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Ionicons
            name={mode === 'captain' ? 'shield-outline' : 'person-outline'}
            size={24}
            color="#F4B942"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>
            {mode === 'captain' ? 'Team Captain Dashboard' : 'Player Dashboard'}
          </Text>
          <Text style={styles.subtitle}>{displayName}</Text>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabs}>
        {tabs.map((tab) => (
          <TouchableOpacity
            key={tab.id}
            onPress={() => setActiveTab(tab.id)}
            style={[styles.tab, activeTab === tab.id && styles.tabActive]}
          >
            <Ionicons
              name={tab.icon}
              size={16}
              color={activeTab === tab.id ? '#FFFFFF' : '#64748B'}
            />
            <Text style={[styles.tabText, activeTab === tab.id && styles.tabTextActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {activeTab === 'overview' && (
        <View style={styles.grid}>
          {[
            {
              label: mode === 'captain' ? 'Squad Players' : 'Verified Players',
              value: squad.length,
              color: '#16A36A',
            },
            {
              label: 'Live / Recent Matches',
              value: matches.length,
              color: '#0369A1',
            },
            {
              label: mode === 'captain' ? 'Team' : 'Role',
              value: mode === 'captain' ? user.teams[0] || 'Not Assigned' : user.role.toUpperCase(),
              color: '#B45309',
            },
          ].map((card) => (
            <View key={card.label} style={styles.card}>
              <Text style={styles.cardLabel}>{card.label}</Text>
              <Text style={[styles.cardValue, { color: card.color }]}>{card.value}</Text>
            </View>
          ))}
        </View>
      )}

      {activeTab === 'squad' && (
        <View style={styles.cardFull}>
          <Text style={styles.sectionTitle}>Squad & Player Profiles</Text>
          {squad.length === 0 ? (
            <Text style={styles.empty}>No squad players found for this team.</Text>
          ) : (
            squad.slice(0, 30).map((player) => (
              <View key={player.id} style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{player.full_name || player.name}</Text>
                  <Text style={styles.rowSub}>
                    {(player.playing_role || player.role || 'Player')} • Runs {player.runs || 0} • Wickets {player.wickets || 0}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>
      )}

      {activeTab === 'matches' && (
        <View style={styles.cardFull}>
          <Text style={styles.sectionTitle}>
            {mode === 'captain' ? 'Team Matches' : 'Match History'}
          </Text>
          {matches.length === 0 ? (
            <Text style={styles.empty}>No live or recent matches available.</Text>
          ) : (
            matches.map((match) => (
              <TouchableOpacity
                key={match.id}
                style={styles.row}
                onPress={() => navStore.navigate('live')}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>
                    {match.teamAName} vs {match.teamBName}
                  </Text>
                  <Text style={styles.rowSub}>
                    {match.roundName} • {match.status.toUpperCase()} • {match.venue}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#64748B" />
              </TouchableOpacity>
            ))
          )}
        </View>
      )}

      {activeTab === 'profile' && (
        <View style={styles.cardFull}>
          <Text style={styles.sectionTitle}>Profile & Settings</Text>
          <Text style={styles.label}>Full Name</Text>
          <TextInput style={styles.input} value={displayName} onChangeText={setDisplayName} />
          <Text style={styles.label}>Phone</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />
          <Text style={styles.label}>City / Locality</Text>
          <TextInput style={styles.input} value={locality} onChangeText={setLocality} />
          <TouchableOpacity
            style={[styles.primaryBtn, saving && styles.primaryBtnDisabled]}
            disabled={saving}
            onPress={saveProfile}
          >
            <Text style={styles.primaryBtnText}>
              {saving ? 'Saving...' : 'Save Live Profile'}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F7F5' },
  content: { padding: 14, paddingBottom: 40 },
  header: {
    backgroundColor: '#102D24',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#163D31',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  subtitle: { color: '#86EFAC', fontSize: 11, marginTop: 3, fontWeight: '700' },
  tabs: { marginVertical: 12 },
  tab: {
    height: 38,
    marginRight: 8,
    borderRadius: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tabActive: { backgroundColor: '#16A36A', borderColor: '#16A36A' },
  tabText: { color: '#64748B', fontSize: 11, fontWeight: '800' },
  tabTextActive: { color: '#FFFFFF' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: {
    width: '48%',
    minWidth: 150,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
  },
  cardFull: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
  },
  cardLabel: { color: '#64748B', fontSize: 11, fontWeight: '700' },
  cardValue: { marginTop: 6, fontSize: 22, fontWeight: '900' },
  sectionTitle: { color: '#102D24', fontSize: 14, fontWeight: '900', marginBottom: 10 },
  row: {
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowTitle: { color: '#102D24', fontSize: 13, fontWeight: '900' },
  rowSub: { color: '#64748B', fontSize: 10, marginTop: 3 },
  empty: { color: '#64748B', fontSize: 12, textAlign: 'center', paddingVertical: 20 },
  label: { color: '#475569', fontSize: 11, fontWeight: '800', marginBottom: 5 },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 10,
    backgroundColor: '#FFFFFF',
    color: '#0F172A',
  },
  primaryBtn: {
    height: 44,
    borderRadius: 10,
    backgroundColor: '#16A36A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnDisabled: { opacity: 0.6 },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '900', fontSize: 12 },
});
