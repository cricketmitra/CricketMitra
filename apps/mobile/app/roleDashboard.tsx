import React, { useEffect, useState } from 'react';
import {
  Alert,
  AppState,
  Image,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { authStore, MobileUserProfile } from '../lib/authStore';
import {
  addMobilePlayerToSupabase,
  changeMobilePasswordInSupabase,
  fetchMobileLiveMatchesWithSnapshots,
  fetchMobileLockedXI,
  fetchMobileRegistrations,
  fetchMobileSharedSetting,
  fetchMobileTeamPlayers,
  fetchMobileTournaments,
  fetchSupabasePlayers,
  insertSupabaseRegistration,
  saveMobileLockedXI,
  saveMobileSharedSetting,
  saveMobileUserAvatar,
  searchGlobalPlayersInSupabase,
  subscribeMobileTables,
  updateMobilePlayerInSupabase,
  updateMobileProfileInSupabase,
  updateMobileTeamInSupabase,
  uploadMobileMediaToDrive,
} from '../lib/supabaseMobile';
import { navStore } from '../lib/navStore';

type DashboardMode = 'captain' | 'player';

type TabItem = {
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
};

const CAPTAIN_TABS: TabItem[] = [
  { id: 'overview', label: 'Overview', icon: 'grid-outline' },
  { id: 'squad', label: 'Squad', icon: 'people-outline' },
  { id: 'playing_xi', label: 'XI & Toss', icon: 'shirt-outline' },
  { id: 'enroll', label: 'Enroll', icon: 'person-add-outline' },
  { id: 'tournaments', label: 'Tourneys', icon: 'trophy-outline' },
  { id: 'matches', label: 'Matches', icon: 'calendar-outline' },
  { id: 'settings', label: 'Team Profile', icon: 'settings-outline' },
];

const PLAYER_TABS: TabItem[] = [
  { id: 'overview', label: 'Overview', icon: 'grid-outline' },
  { id: 'profile', label: 'Profile', icon: 'person-outline' },
  { id: 'performance', label: 'Stats', icon: 'trending-up-outline' },
  { id: 'honors', label: 'Honors', icon: 'medal-outline' },
  { id: 'ai_scout', label: 'AI Scout', icon: 'sparkles-outline' },
  { id: 'settings', label: 'Settings', icon: 'settings-outline' },
];

function displayNameOf(player: any): string {
  return String(player?.full_name || player?.name || player?.player_name || '').trim();
}

function sameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function formatMoney(value: number): string {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`;
}

export default function MobileRoleDashboardScreen({ mode }: { mode: DashboardMode }) {
  const [user, setUser] = useState<MobileUserProfile>(authStore.getCurrentUser());
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [squad, setSquad] = useState<any[]>([]);
  const [allPlayers, setAllPlayers] = useState<any[]>([]);
  const [matches, setMatches] = useState<any[]>([]);
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [registrations, setRegistrations] = useState<any[]>([]);
  const [matchFilter, setMatchFilter] = useState<'all' | 'in_progress' | 'upcoming' | 'completed'>('all');

  // Captain playing XI / toss
  const [xiNames, setXiNames] = useState<string[]>([]);
  const [xiLocked, setXiLocked] = useState(false);
  const [tossPreference, setTossPreference] = useState<'Bat First' | 'Bowl First'>('Bat First');
  const [impactPlayer, setImpactPlayer] = useState('');
  const [ageCategory, setAgeCategory] = useState<'Open' | 'Under-19' | 'Senior'>('Open');
  const [availability, setAvailability] = useState<Record<string, 'Available' | 'Injured' | 'Rested'>>({});
  const [savingXI, setSavingXI] = useState(false);
  const [tossResult, setTossResult] = useState<string | null>(null);
  const [squadRemovals, setSquadRemovals] = useState<string[]>([]);
  const [editingSquadPlayer, setEditingSquadPlayer] = useState<any | null>(null);

  // Captain enroll
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerRole, setNewPlayerRole] = useState('All-Rounder');
  const [newPlayerBatting, setNewPlayerBatting] = useState('Right Hand');
  const [newPlayerBowling, setNewPlayerBowling] = useState('Right-arm Medium');
  const [newPlayerJersey, setNewPlayerJersey] = useState('25');
  const [bulkNames, setBulkNames] = useState('');
  const [enrolling, setEnrolling] = useState(false);
  const [registeringTournamentId, setRegisteringTournamentId] = useState<string | null>(null);
  const [playerQuery, setPlayerQuery] = useState('');
  const [playerQueryResults, setPlayerQueryResults] = useState<any[]>([]);
  const [searchingPlayer, setSearchingPlayer] = useState(false);

  // Captain team profile
  const [teamEditName, setTeamEditName] = useState(user.teams[0] || '');
  const [teamShortCode, setTeamShortCode] = useState('');
  const [teamHomeGround, setTeamHomeGround] = useState(user.locality || '');
  const [teamCaptainPhone, setTeamCaptainPhone] = useState(user.phone || '');
  const [savingTeam, setSavingTeam] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  // Player profile + settings
  const [myPlayer, setMyPlayer] = useState<any | null>(null);
  const [displayName, setDisplayName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [locality, setLocality] = useState(user.locality);
  const [playingRole, setPlayingRole] = useState('Top-Order Batsman');
  const [jerseyNumber, setJerseyNumber] = useState('18');
  const [battingStyle, setBattingStyle] = useState('Right Hand');
  const [bowlingStyle, setBowlingStyle] = useState('Right-arm Medium');
  const [battingOrder, setBattingOrder] = useState('Top Order (#3)');
  const [privacyHidden, setPrivacyHidden] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [upiId, setUpiId] = useState('');
  const [matchAlertsWhatsapp, setMatchAlertsWhatsapp] = useState(true);
  const [milestoneAlerts, setMilestoneAlerts] = useState(true);
  const [scoutingPublic, setScoutingPublic] = useState(true);
  const [settingsSaved, setSettingsSaved] = useState(false);

  useEffect(() => {
    const unsubscribe = authStore.subscribe((next) => {
      setUser(next);
      setDisplayName(next.name);
      setPhone(next.phone);
      setLocality(next.locality);
      if (!teamEditName) setTeamEditName(next.teams[0] || '');
      if (!teamHomeGround) setTeamHomeGround(next.locality || '');
      if (!teamCaptainPhone) setTeamCaptainPhone(next.phone || '');
    });
    void loadData();
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const loadData = async () => {
    setLoading(true);
    try {
      const me = authStore.getCurrentUser();
      const teamName = (me.teams[0] || '').trim();
      const [players, liveMatches, tourneyRows, regRows] = await Promise.all([
        mode === 'captain'
          ? fetchMobileTeamPlayers(teamName, me.locality)
          : fetchSupabasePlayers(),
        fetchMobileLiveMatchesWithSnapshots(),
        fetchMobileTournaments(),
        fetchMobileRegistrations(),
      ]);

      const playerList = Array.isArray(players) ? players : [];
      const matchList = Array.isArray(liveMatches) ? liveMatches : [];
      const tourneyList = Array.isArray(tourneyRows) ? tourneyRows : [];
      const regList = Array.isArray(regRows) ? regRows : [];

      const myReg = regList.find(
        (r: any) =>
          (teamName && String(r.team_name || '').trim().toLowerCase() === teamName.toLowerCase()) ||
          (me.phone && String(r.captain_phone || '').replace(/\D/g, '').slice(-10) === String(me.phone).replace(/\D/g, '').slice(-10))
      );
      const resolvedTeamName = (myReg?.team_name || teamName || '').trim();
      const scopedTeam = resolvedTeamName || me.name;

      setAllPlayers(playerList);
      setMatches(
        mode === 'captain'
          ? matchList.filter(
              (match: any) =>
                String(match.teamAName || '').trim().toLowerCase() === scopedTeam.toLowerCase() ||
                String(match.teamBName || '').trim().toLowerCase() === scopedTeam.toLowerCase()
            )
          : matchList
      );
      setTournaments(tourneyList);
      setRegistrations(regList);

      if (mode === 'captain') {
        setSquad(playerList);
        setTeamEditName(resolvedTeamName || me.teams[0] || '');
        setTeamShortCode(
          (resolvedTeamName || me.teams[0] || '')
            .split(/\s+/)
            .map((word: string) => word[0])
            .join('')
            .toUpperCase()
            .slice(0, 4)
        );

        const savedXI = await fetchMobileLockedXI();
        if (savedXI && Array.isArray(savedXI.players) && savedXI.players.length > 0) {
          const sameTeam =
            !savedXI.teamName ||
            String(savedXI.teamName).trim().toLowerCase() === scopedTeam.toLowerCase();
          if (sameTeam) {
            setXiNames(savedXI.players);
            setXiLocked(true);
            if ((savedXI as any).tossPreference) {
              setTossPreference((savedXI as any).tossPreference === 'Bowl First' ? 'Bowl First' : 'Bat First');
            }
            if ((savedXI as any).impactPlayer) setImpactPlayer(String((savedXI as any).impactPlayer));
          }
        }

        const meta = await fetchMobileSharedSetting<any>(`team_xi_meta_${scopedTeam.toLowerCase()}`);
        if (meta && typeof meta === 'object') {
          if (meta.tossPreference === 'Bowl First' || meta.tossPreference === 'Bat First') {
            setTossPreference(meta.tossPreference);
          }
          if (typeof meta.impactPlayer === 'string') setImpactPlayer(meta.impactPlayer);
          if (meta.ageCategory === 'Under-19' || meta.ageCategory === 'Senior' || meta.ageCategory === 'Open') {
            setAgeCategory(meta.ageCategory);
          }
        }

        const removals = await fetchMobileSharedSetting<string[]>(
          `team_squad_removed_${(scopedTeam || 'team').trim().toLowerCase()}`
        );
        setSquadRemovals(Array.isArray(removals) ? removals.map(String) : []);
      } else {
        const usernameKey = (
          me.username ||
          (me.digitalId ? me.digitalId.toLowerCase() : '') ||
          me.id
        ).toLowerCase();
        const found =
          playerList.find(
            (p: any) =>
              sameName(displayNameOf(p), me.name) ||
              (me.phone && String(p.phone || '').replace(/\D/g, '').slice(-10) === String(me.phone).replace(/\D/g, '').slice(-10))
          ) || null;
        setMyPlayer(found);
        if (found) {
          if (found.playing_role) setPlayingRole(String(found.playing_role));
          if (found.profile_photo_url && !me.avatarUrl) {
            setUser({ ...me, avatarUrl: String(found.profile_photo_url) });
          }
        }
        const prefs = await fetchMobileSharedSetting<any>(`player_prefs_${usernameKey}`);
        if (prefs && typeof prefs === 'object') {
          if (typeof prefs.upiId === 'string') setUpiId(prefs.upiId);
          if (typeof prefs.jerseyNumber === 'string') setJerseyNumber(prefs.jerseyNumber);
          if (typeof prefs.playingRole === 'string') setPlayingRole(prefs.playingRole);
          if (typeof prefs.battingStyle === 'string') setBattingStyle(prefs.battingStyle);
          if (typeof prefs.bowlingStyle === 'string') setBowlingStyle(prefs.bowlingStyle);
          if (typeof prefs.battingOrder === 'string') setBattingOrder(prefs.battingOrder);
          if (typeof prefs.privacyHidden === 'boolean') setPrivacyHidden(prefs.privacyHidden);
          if (typeof prefs.matchAlertsWhatsapp === 'boolean') setMatchAlertsWhatsapp(prefs.matchAlertsWhatsapp);
          if (typeof prefs.milestoneAlerts === 'boolean') setMilestoneAlerts(prefs.milestoneAlerts);
          if (typeof prefs.scoutingPublic === 'boolean') setScoutingPublic(prefs.scoutingPublic);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const unsubscribe = subscribeMobileTables(
      mode === 'captain'
        ? ['matches', 'match_score_snapshots', 'teams', 'players', 'tournaments', 'tournament_registrations']
        : ['matches', 'match_score_snapshots', 'players', 'teams', 'tournament_registrations'],
      () => {
        if (AppState.currentState === 'active') void loadData();
      },
      `cricketmitra-role-${mode}`
    );
    return unsubscribe;
  }, [mode]);
  const tabs = mode === 'captain' ? CAPTAIN_TABS : PLAYER_TABS;
  const teamName = teamEditName || user.teams[0] || '';
  const squadKey = (teamName.trim() || user.name || 'team').toLowerCase();
  const usernameKey = (
    user.username ||
    (user.digitalId ? user.digitalId.toLowerCase() : '') ||
    user.id
  ).toLowerCase();

  const myRegistrations = registrations.filter(
    (reg: any) => String(reg.team_name || '').trim().toLowerCase() === teamName.trim().toLowerCase()
  );
  const joinedTournamentIds = new Set(myRegistrations.map((reg: any) => String(reg.tournament_id)));
  const openTournaments = tournaments.filter(
    (t: any) =>
      !joinedTournamentIds.has(String(t.id)) &&
      ['published', 'registration_open', 'ongoing'].includes(String(t.status || ''))
  );
  const visibleSquad = squad.filter((player) => !squadRemovals.includes(String(player.id)));
  const scopedMatches = matches.filter((match: any) =>
    matchFilter === 'all' ? true : String(match.status || '').toLowerCase() === matchFilter
  );
  const hasLiveMatch = matches.some((match: any) => String(match.status || '').toLowerCase() === 'in_progress');
  const playerStats = myPlayer || {};
  const playerMatches = Number(playerStats.matches || playerStats.matches_played || 0);
  const playerRuns = Number(playerStats.runs || 0);
  const playerWickets = Number(playerStats.wickets || 0);
  const playerHighest = Number(playerStats.highest_score || 0);
  const playerFifties = Number(playerStats.fifties || 0);
  const playerBattingAverage = Number(playerStats.batting_average || 0);
  const playerStrikeRate = Number(
    playerStats.batting_strike_rate || playerStats.strike_rate || 0
  );

  const toggleXI = (player: any) => {
    const name = displayNameOf(player);
    if (!name) return;
    if (xiLocked) {
      Alert.alert('Playing XI Locked', 'Unlock the XI first to make changes.');
      return;
    }
    if ((availability[player.id] || 'Available') === 'Injured') {
      Alert.alert('Player Unavailable', `${name} is marked Injured. Mark them Available first.`);
      return;
    }
    if (xiNames.includes(name)) {
      setXiNames((prev) => prev.filter((entry) => entry !== name));
      return;
    }
    if (xiNames.length >= 11) {
      Alert.alert('Playing XI Full', 'Maximum 11 players are allowed in the Playing XI.');
      return;
    }
    setXiNames((prev) => [...prev, name]);
  };

  const autoPickXI = () => {
    if (xiLocked) {
      Alert.alert('Playing XI Locked', 'Unlock the XI first to auto-pick.');
      return;
    }
    const best = [...visibleSquad]
      .filter((player) => (availability[player.id] || 'Available') !== 'Injured')
      .sort(
        (a, b) =>
          Number(b.runs || 0) +
          Number(b.wickets || 0) * 20 -
          (Number(a.runs || 0) + Number(a.wickets || 0) * 20)
      )
      .slice(0, 11)
      .map(displayNameOf)
      .filter(Boolean);
    setXiNames(best);
    setNotice('Auto-picked the best available Playing XI from career stats.');
  };

  const persistXIMeta = async () => {
    await saveMobileSharedSetting(`team_xi_meta_${teamName.toLowerCase()}`, {
      tossPreference,
      impactPlayer,
      ageCategory,
    });
  };

  const lockOrUnlockXI = async () => {
    if (xiLocked) {
      setXiLocked(false);
      Alert.alert('Playing XI Unlocked', 'You can now edit your starting lineup.');
      return;
    }
    if (xiNames.length !== 11) {
      Alert.alert('Incomplete XI', `Select exactly 11 players before locking. Currently ${xiNames.length}/11.`);
      return;
    }
    setSavingXI(true);
    const liveMatch = matches.find((match: any) => String(match.status || '').toLowerCase() === 'in_progress');
    const ok = await saveMobileLockedXI({
      teamName,
      players: xiNames,
      matchId: liveMatch?.id,
    });
    await persistXIMeta();
    setSavingXI(false);
    if (!ok) {
      Alert.alert('Sync Failed', 'Could not lock the XI to the live database. Please retry.');
      return;
    }
    setXiLocked(true);
    setNotice('Playing XI locked and synced to the Ground Scorer console.');
  };

  const syncXIToScorer = async () => {
    if (xiNames.length !== 11) {
      Alert.alert('Incomplete XI', 'Select exactly 11 players before syncing.');
      return;
    }
    setSavingXI(true);
    const liveMatch = matches.find((match: any) => String(match.status || '').toLowerCase() === 'in_progress');
    const ok = await saveMobileLockedXI({
      teamName,
      players: xiNames,
      matchId: liveMatch?.id,
    });
    await persistXIMeta();
    setSavingXI(false);
    if (ok) {
      setNotice(`Playing XI (${xiNames.length}) synced | Impact: ${impactPlayer || 'None'} | Toss: ${tossPreference}`);
    } else {
      Alert.alert('Sync Failed', 'Could not sync the Playing XI. Please retry.');
    }
  };

  const shareXI = async () => {
    const lines = xiNames.map((name, index) => `${index + 1}. ${name}`);
    try {
      await Share.share({
        message:
          `🏏 *${teamName} — Playing XI*\n` +
          (lines.length ? lines.join('\n') : 'XI not selected yet') +
          `\n\nImpact Player: ${impactPlayer || 'None'}\nToss Call: ${tossPreference}`,
      });
    } catch {
      // User dismissed the share sheet.
    }
  };

  const enrollPlayer = async () => {
    const name = newPlayerName.trim();
    if (!name) {
      Alert.alert('Name Required', 'Enter the player name.');
      return;
    }
    if (hasLiveMatch) {
      Alert.alert('Squad Locked', 'You cannot add or remove squad players while your team has a live match in progress.');
      return;
    }
    setEnrolling(true);
    const ok = await addMobilePlayerToSupabase({
      full_name: name,
      city: locality || user.locality || 'Godda',
      playing_role: newPlayerRole,
      batting_style: newPlayerBatting,
      bowling_style: newPlayerBowling,
    });
    if (ok) {
      await saveMobileSharedSetting(`player_meta_${name.toLowerCase()}`, { jersey: newPlayerJersey });
      setNewPlayerName('');
      setNotice(`${name} enrolled in the squad.`);
      await loadData();
    } else {
      Alert.alert('Enrollment Failed', 'Could not enroll the player. Please try again.');
    }
    setEnrolling(false);
  };

  const bulkEnroll = async () => {
    const rows = bulkNames
      .split(/\n+/)
      .map((entry) => entry.trim())
      .filter(Boolean);
    if (rows.length === 0) {
      Alert.alert('No Players', 'Enter one or more players: Name, Role, Batting Style, Jersey (one per line).');
      return;
    }
    if (hasLiveMatch) {
      Alert.alert('Squad Locked', 'You cannot add or remove squad players while your team has a live match in progress.');
      return;
    }
    setEnrolling(true);
    let added = 0;
    for (const row of rows) {
      const [nameRaw, roleRaw, battingRaw, jerseyRaw] = row.split(',').map((part) => part.trim());
      const name = nameRaw || '';
      if (!name) continue;
      const ok = await addMobilePlayerToSupabase({
        full_name: name,
        city: locality || user.locality || 'Godda',
        playing_role: roleRaw || 'All-Rounder',
        batting_style: battingRaw || 'Right Hand',
      });
      if (ok) {
        if (jerseyRaw) {
          await saveMobileSharedSetting(`player_meta_${name.toLowerCase()}`, { jersey: jerseyRaw });
        }
        added += 1;
      }
    }
    setEnrolling(false);
    setBulkNames('');
    setNotice(`${added} player${added === 1 ? '' : 's'} enrolled in the squad.`);
    await loadData();
  };

  const searchPlayers = async () => {
    const query = playerQuery.trim();
    if (query.length < 2) {
      Alert.alert('Search Players', 'Type at least 2 characters to search the global player registry.');
      return;
    }
    setSearchingPlayer(true);
    const results = await searchGlobalPlayersInSupabase(query);
    setSearchingPlayer(false);
    setPlayerQueryResults(Array.isArray(results) ? results : []);
    if (!Array.isArray(results) || results.length === 0) {
      setNotice(`No existing players found for "${query}". You can create a new profile below.`);
    }
  };

  const enrollExistingPlayer = async (player: any) => {
    if (hasLiveMatch) {
      Alert.alert('Squad Locked', 'You cannot add squad players while your team has a live match in progress.');
      return;
    }
    const name = displayNameOf(player);
    if (!name) return;
    setEnrolling(true);
    const ok = await addMobilePlayerToSupabase({
      full_name: name,
      city: player.city || locality || user.locality || 'Godda',
      playing_role: player.playing_role || 'All-Rounder',
    });
    setEnrolling(false);
    if (!ok) {
      Alert.alert('Enrollment Failed', 'Could not enroll the existing player.');
      return;
    }
    setSquadRemovals((prev) => {
      const next = prev.filter((id) => String(id) !== String(player.id));
      void saveMobileSharedSetting(`team_squad_removed_${squadKey}`, next);
      return next;
    });
    setPlayerQueryResults((prev) => prev.filter((entry) => String(entry.id) !== String(player.id)));
    setNotice(`${name} linked to your squad with lifetime career stats intact.`);
    await loadData();
  };

  const saveSquadPlayer = async () => {
    if (!editingSquadPlayer) return;
    const id = String(editingSquadPlayer.id || '');
    if (!id) return;
    if (!String(editingSquadPlayer.full_name || '').trim()) {
      Alert.alert('Name Required', 'Player name cannot be empty.');
      return;
    }
    const jersey = Number(editingSquadPlayer.jersey_number);
    const ok = await updateMobilePlayerInSupabase(id, {
      full_name: String(editingSquadPlayer.full_name).trim(),
      city: String(editingSquadPlayer.city || '').trim(),
      playing_role: editingSquadPlayer.playing_role,
      batting_style: editingSquadPlayer.batting_style,
      bowling_style: editingSquadPlayer.bowling_style,
      ...(Number.isFinite(jersey) ? { jersey_number: jersey } : {}),
    });
    if (!ok) {
      Alert.alert('Save Failed', 'Could not update the player profile in the live database.');
      return;
    }
    setEditingSquadPlayer(null);
    setNotice('Player profile updated for web & Android.');
    await loadData();
  };

  const removeSquadPlayer = (player: any) => {
    const name = displayNameOf(player);
    Alert.alert('Remove From Squad', `Remove ${name} from ${teamName || 'your team'}? Their lifetime career record stays intact.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          const next = Array.from(new Set([...squadRemovals, String(player.id)]));
          setSquadRemovals(next);
          await saveMobileSharedSetting(`team_squad_removed_${squadKey}`, next);
          setNotice(`${name} removed from the squad roster. Career stats preserved.`);
        },
      },
    ]);
  };

  const restoreRemovedPlayers = async () => {
    setSquadRemovals([]);
    await saveMobileSharedSetting(`team_squad_removed_${squadKey}`, []);
    setNotice('All removed players restored to the squad list.');
  };

  const sharePlayerCard = async (player: any) => {
    const name = displayNameOf(player);
    try {
      await Share.share({
        message:
          `🏏 *CricketMitra Verified Player Card*\n` +
          `Player: *${name}*\nTeam: ${teamName}\nRole: ${player.playing_role || 'Player'}\n` +
          `Runs: ${player.runs || 0} | Wickets: ${player.wickets || 0} | Jersey: #${player.jersey_number || '—'}`,
      });
    } catch {
      // User dismissed share sheet.
    }
  };

  const registerTeamForTournament = (tournament: any) => {
    Alert.alert(
      'Confirm Tournament Registration',
      `Register ${teamName || 'your team'} in "${tournament.name}"?\n\nEntry fee: ${formatMoney(tournament.entry_fee)} (pay on ground).`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Register',
          onPress: async () => {
            setRegisteringTournamentId(String(tournament.id));
            const result = await insertSupabaseRegistration({
              tournament_id: String(tournament.id),
              team_name: teamName || user.name,
              captain_name: user.name,
              captain_phone: user.phone,
              city_village: user.locality,
              amount_paid: Number(tournament.entry_fee || 0),
              payment_status: 'pay_on_ground',
              notes: 'Registered from Android Captain Dashboard',
            });
            setRegisteringTournamentId(null);
            if (result.ok) {
              setNotice(`Registration submitted for ${tournament.name}.`);
              await loadData();
            } else {
              Alert.alert('Registration Failed', result.error || 'Could not submit the registration.');
            }
          },
        },
      ]
    );
  };

  const saveTeamProfile = async () => {
    if (!teamEditName.trim()) {
      Alert.alert('Team Name Required', 'Enter your team name.');
      return;
    }
    setSavingTeam(true);
    const originalTeamName = user.teams[0] || teamEditName;
    const ok = await updateMobileTeamInSupabase(originalTeamName, {
      name: teamEditName.trim(),
      short_name: (teamShortCode || teamEditName.slice(0, 4)).toUpperCase().slice(0, 6),
      city: teamHomeGround.trim(),
      contact_phone: teamCaptainPhone.trim(),
    });
    await saveMobileSharedSetting(`team_profile_${teamEditName.trim().toLowerCase()}`, {
      name: teamEditName.trim(),
      shortCode: teamShortCode,
      homeGround: teamHomeGround,
      captainPhone: teamCaptainPhone,
    });
    setSavingTeam(false);
    if (ok) {
      authStore.setUserProfile({
        ...user,
        teams: [teamEditName.trim()],
        locality: teamHomeGround.trim() || user.locality,
        phone: teamCaptainPhone.trim() || user.phone,
      });
      setNotice('Team profile updated and synced.');
    } else {
      Alert.alert('Save Failed', 'Could not update the team profile in the live database.');
    }
  };

  const changePassword = async () => {
    if (newPassword.trim().length < 6) {
      Alert.alert('Weak Password', 'New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Passwords Mismatch', 'New password and confirmation do not match.');
      return;
    }
    if (!usernameKey) {
      Alert.alert('Account Not Found', 'Your login ID is unavailable. Please sign in again.');
      return;
    }
    setChangingPassword(true);
    const result = await changeMobilePasswordInSupabase({
      username: usernameKey,
      newPassword: newPassword.trim(),
    });
    setChangingPassword(false);
    if (result.ok) {
      setNewPassword('');
      setConfirmPassword('');
      setNotice('Password updated successfully.');
    } else {
      Alert.alert('Password Update Failed', result.error || 'Could not update the password.');
    }
  };

  const savePlayerProfile = async () => {
    if (!displayName.trim()) {
      Alert.alert('Name Required', 'Please enter your display name.');
      return;
    }
    setProfileSaving(true);
    const result = await updateMobileProfileInSupabase({
      username: usernameKey,
      name: displayName.trim(),
      phone: phone.trim(),
      role: user.role,
    });
    await saveMobileSharedSetting(`player_prefs_${usernameKey}`, {
      upiId,
      jerseyNumber,
      playingRole,
      battingStyle,
      bowlingStyle,
      battingOrder,
      privacyHidden,
      matchAlertsWhatsapp,
      milestoneAlerts,
      scoutingPublic,
    });
    if (myPlayer?.id) {
      const jersey = Number(jerseyNumber);
      await updateMobilePlayerInSupabase(String(myPlayer.id), {
        full_name: displayName.trim(),
        city: locality.trim(),
        playing_role: playingRole,
        batting_style: battingStyle,
        bowling_style: bowlingStyle,
        ...(Number.isFinite(jersey) ? { jersey_number: jersey } : {}),
        ...(user.avatarUrl ? { avatar_url: user.avatarUrl } : {}),
      });
    }
    setProfileSaving(false);
    if (!result.ok) {
      Alert.alert('Save Failed', result.error || 'Could not update the live profile.');
      return;
    }
    authStore.setUserProfile({
      ...user,
      username: usernameKey,
      name: displayName.trim(),
      phone: phone.trim(),
      locality: locality.trim() || user.locality,
    });
    setNotice('Playing profile saved and synced.');
  };

  const savePlayerSettings = async () => {
    await saveMobileSharedSetting(`player_prefs_${usernameKey}`, {
      upiId,
      jerseyNumber,
      playingRole,
      battingStyle,
      bowlingStyle,
      battingOrder,
      privacyHidden,
      matchAlertsWhatsapp,
      milestoneAlerts,
      scoutingPublic,
    });
    setSettingsSaved(true);
    setNotice('Player settings saved.');
    setTimeout(() => setSettingsSaved(false), 3000);
  };

  const shareCareerResume = async () => {
    try {
      await Share.share({
        message: JSON.stringify(
          {
            player: displayName || user.name,
            role: playingRole,
            jersey: jerseyNumber,
            team: user.teams[0] || '',
            totalMatches: playerMatches,
            totalRuns: playerRuns,
            totalWickets: playerWickets,
            upi: upiId,
            exportedAt: new Date().toISOString(),
          },
          null,
          2
        ),
        title: 'CricketMitra Career Resume',
      });
    } catch {
      // User dismissed the share sheet.
    }
  };

  const pickAvatar = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission Needed', 'Please allow gallery access to upload a profile photo.');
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
    setUploadingAvatar(true);
    const upload = await uploadMobileMediaToDrive({
      fileName: `avatar_${usernameKey}_${Date.now()}.jpg`,
      mimeType: picked.assets[0].mimeType || 'image/jpeg',
      base64Data: picked.assets[0].base64,
      folder: 'profiles',
    });
    if (upload.success && upload.url) {
      await saveMobileUserAvatar(usernameKey, upload.url);
      if (myPlayer?.id) {
        await updateMobilePlayerInSupabase(String(myPlayer.id), { avatar_url: upload.url });
      }
      authStore.setUserProfile({ ...user, avatarUrl: upload.url });
      setNotice('Profile photo updated.');
    } else {
      Alert.alert('Upload Failed', upload.error || 'Could not upload the photo.');
    }
    setUploadingAvatar(false);
  };

  const renderToggle = (label: string, description: string, value: boolean, onToggle: () => void) => (
    <TouchableOpacity style={styles.toggleRow} onPress={onToggle} activeOpacity={0.8}>
      <View style={{ flex: 1 }}>
        <Text style={styles.toggleLabel}>{label}</Text>
        <Text style={styles.toggleSub}>{description}</Text>
      </View>
      <View style={[styles.togglePill, value ? styles.togglePillOn : styles.togglePillOff]}>
        <Text style={[styles.togglePillText, value ? styles.togglePillTextOn : styles.togglePillTextOff]}>
          {value ? 'ON' : 'OFF'}
        </Text>
      </View>
    </TouchableOpacity>
  );

  const renderNotice = () =>
    notice ? (
      <View style={styles.notice}>
        <Ionicons name="checkmark-circle" size={16} color="#16A36A" />
        <Text style={styles.noticeText}>{notice}</Text>
      </View>
    ) : null;

  const renderCaptainOverview = () => (
    <>
      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Centralized Squad Management</Text>
        <Text style={styles.helpText}>
          All players in your squad are managed from this team account. No individual player logins are needed. Enroll
          players, set the Playing XI, lock it for the Ground Scorer, and register for tournaments — exactly like the web
          dashboard.
        </Text>
      </View>

      <View style={styles.grid}>
        {[
          { label: 'Squad Players', value: visibleSquad.length, color: '#16A36A' },
          { label: 'Playing XI', value: `${xiNames.length}/11`, color: '#102D24' },
          { label: 'Joined Tournaments', value: myRegistrations.length, color: '#B45309' },
          { label: 'Live / Recent Matches', value: matches.length, color: '#0369A1' },
        ].map((card) => (
          <View key={card.label} style={styles.card}>
            <Text style={styles.cardLabel}>{card.label}</Text>
            <Text style={[styles.cardValue, { color: card.color }]}>{card.value}</Text>
          </View>
        ))}
      </View>

      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Captain Actions</Text>
        <View style={styles.actionGrid}>
          {[
            { label: 'Set Playing XI', sub: 'Pick the starting 11', icon: 'shirt-outline' as const, tab: 'playing_xi' },
            { label: 'Enroll Player', sub: 'Add to squad', icon: 'person-add-outline' as const, tab: 'enroll' },
            { label: 'Browse Tournaments', sub: 'Register your team', icon: 'trophy-outline' as const, tab: 'tournaments' },
            { label: 'Team Profile', sub: 'Edit team details', icon: 'settings-outline' as const, tab: 'settings' },
          ].map((action) => (
            <TouchableOpacity key={action.label} style={styles.actionCard} onPress={() => setActiveTab(action.tab)}>
              <Ionicons name={action.icon} size={20} color="#16A36A" />
              <Text style={styles.actionTitle}>{action.label}</Text>
              <Text style={styles.actionSub}>{action.sub}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Team Snapshot</Text>
        <Text style={styles.rowTitle}>{teamName || 'Team not assigned yet'}</Text>
        <Text style={styles.rowSub}>
          {teamShortCode || '—'} • Home: {teamHomeGround || user.locality || '—'}
        </Text>
        <Text style={styles.rowSub}>Captain: {user.name} • {user.phone || 'Phone not set'}</Text>
      </View>
    </>
  );

  const renderSquad = () => (
    <View style={styles.cardFull}>
      <View style={styles.rowBetween}>
        <Text style={styles.sectionTitle}>Registered Squad ({visibleSquad.length})</Text>
        <TouchableOpacity style={styles.smallBtn} onPress={() => setActiveTab('enroll')}>
          <Text style={styles.smallBtnText}>+ Add Player</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.helpText}>
        Managed under your team account. Players do not need separate logins — edit profiles, share verified cards, or
        remove squad members (career records are never deleted).
      </Text>
      <View style={styles.chipRow}>
        <TouchableOpacity
          style={styles.chip}
          onPress={() =>
            Share.share({
              message:
                `🏏 *${teamName || 'Our Team'} — Match-Day Availability Poll*\n\n` +
                `Players, please reply with:\n✅ AVAILABLE\n❌ UNAVAILABLE\n\n` +
                `Squad Count: ${visibleSquad.length} players • Powered by CricketMitra`,
            }).catch(() => {})
          }
        >
          <Ionicons name="logo-whatsapp" size={13} color="#15803D" />
          <Text style={[styles.chipText, { color: '#15803D' }]}>Availability Poll</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.chip}
          onPress={() =>
            Share.share({
              message:
                `🏏 *${teamName || 'Team'} Squad Roster*\n\n` +
                visibleSquad
                  .map((player, index) => `${index + 1}. ${displayNameOf(player)} — ${player.playing_role || 'Player'}`)
                  .join('\n'),
              title: `${teamName} Squad Roster`,
            }).catch(() => {})
          }
        >
          <Ionicons name="share-outline" size={13} color="#0369A1" />
          <Text style={[styles.chipText, { color: '#0369A1' }]}>Share Roster</Text>
        </TouchableOpacity>
      </View>
      {squadRemovals.length > 0 && (
        <TouchableOpacity style={[styles.secondaryBtn, { marginBottom: 8 }]} onPress={restoreRemovedPlayers}>
          <Text style={styles.secondaryBtnText}>Restore {squadRemovals.length} removed player(s)</Text>
        </TouchableOpacity>
      )}
      {editingSquadPlayer && (
        <View style={[styles.selectRow, { flexDirection: 'column', alignItems: 'stretch' }]}>
          <Text style={styles.sectionTitle}>Edit Player Profile</Text>
          <Text style={styles.label}>Full Name</Text>
          <TextInput
            style={styles.input}
            value={editingSquadPlayer.full_name || ''}
            onChangeText={(v) => setEditingSquadPlayer({ ...editingSquadPlayer, full_name: v })}
          />
          <Text style={styles.label}>City / Locality</Text>
          <TextInput
            style={styles.input}
            value={editingSquadPlayer.city || ''}
            onChangeText={(v) => setEditingSquadPlayer({ ...editingSquadPlayer, city: v })}
          />
          <Text style={styles.label}>Playing Role</Text>
          <View style={styles.optionRow}>
            {['Batsman', 'Bowler', 'All-Rounder', 'Wicketkeeper Batsman'].map((role) => (
              <TouchableOpacity
                key={role}
                style={[styles.optionBtn, editingSquadPlayer.playing_role === role && styles.optionBtnActive]}
                onPress={() => setEditingSquadPlayer({ ...editingSquadPlayer, playing_role: role })}
              >
                <Text
                  style={[
                    styles.optionText,
                    editingSquadPlayer.playing_role === role && styles.optionTextActive,
                  ]}
                >
                  {role}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.label}>Batting Style</Text>
          <View style={styles.optionRow}>
            {['Right Hand', 'Left Hand'].map((style) => (
              <TouchableOpacity
                key={style}
                style={[styles.optionBtn, editingSquadPlayer.batting_style === style && styles.optionBtnActive]}
                onPress={() => setEditingSquadPlayer({ ...editingSquadPlayer, batting_style: style })}
              >
                <Text
                  style={[
                    styles.optionText,
                    editingSquadPlayer.batting_style === style && styles.optionTextActive,
                  ]}
                >
                  {style}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.label}>Jersey Number</Text>
          <TextInput
            style={styles.input}
            keyboardType="number-pad"
            value={String(editingSquadPlayer.jersey_number || '')}
            onChangeText={(v) => setEditingSquadPlayer({ ...editingSquadPlayer, jersey_number: v })}
          />
          <View style={styles.chipRow}>
            <TouchableOpacity style={styles.primaryBtn} onPress={saveSquadPlayer}>
              <Text style={styles.primaryBtnText}>Save Player</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryBtn} onPress={() => setEditingSquadPlayer(null)}>
              <Text style={styles.secondaryBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
      {visibleSquad.length === 0 ? (
        <Text style={styles.empty}>No squad players found. Use Enroll to add players.</Text>
      ) : (
        visibleSquad.map((player) => {
          const name = displayNameOf(player);
          const inXI = xiNames.includes(name);
          const state = availability[player.id] || 'Available';
          return (
            <View key={String(player.id || name)} style={[styles.row, inXI && styles.rowSelected]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{name || 'Unnamed Player'}</Text>
                <Text style={styles.rowSub}>
                  {(player.playing_role || player.role || 'Player')} • Runs {player.runs || 0} • Wickets{' '}
                  {player.wickets || 0}
                </Text>
                <TouchableOpacity
                  onPress={() =>
                    setAvailability((prev) => ({
                      ...prev,
                      [player.id]: state === 'Available' ? 'Injured' : 'Available',
                    }))
                  }
                >
                  <Text style={[styles.availability, state === 'Injured' && styles.availabilityInjured]}>
                    {state === 'Injured' ? '⚠ Injured (tap to restore)' : '✓ Available'}
                  </Text>
                </TouchableOpacity>
                <View style={styles.chipRow}>
                  <TouchableOpacity
                    style={styles.chip}
                    onPress={() =>
                      setEditingSquadPlayer({
                        ...player,
                        full_name: name,
                        jersey_number: player.jersey_number || '',
                        batting_style: player.batting_style || 'Right Hand',
                        bowling_style: player.bowling_style || 'Right-arm Medium',
                      })
                    }
                  >
                    <Ionicons name="create-outline" size={12} color="#0369A1" />
                    <Text style={[styles.chipText, { color: '#0369A1' }]}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.chip} onPress={() => sharePlayerCard(player)}>
                    <Ionicons name="logo-whatsapp" size={12} color="#15803D" />
                    <Text style={[styles.chipText, { color: '#15803D' }]}>Share</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.chip} onPress={() => removeSquadPlayer(player)}>
                    <Ionicons name="trash-outline" size={12} color="#B91C1C" />
                    <Text style={[styles.chipText, { color: '#B91C1C' }]}>Remove</Text>
                  </TouchableOpacity>
                </View>
              </View>
              <TouchableOpacity
                style={[styles.xiBtn, inXI && styles.xiBtnOn]}
                onPress={() => toggleXI(player)}
              >
                <Text style={[styles.xiBtnText, inXI && styles.xiBtnTextOn]}>
                  {inXI ? 'In XI' : '+ XI'}
                </Text>
              </TouchableOpacity>
            </View>
          );
        })
      )}
    </View>
  );

  const renderPlayingXI = () => (
    <>
      <View style={styles.cardFull}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Starting Playing XI Selector</Text>
            <Text style={styles.helpText}>Toggle players to choose the starting 11 for today&apos;s match.</Text>
          </View>
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{xiNames.length}/11</Text>
          </View>
        </View>

        <View style={styles.chipRow}>
          <TouchableOpacity style={styles.chip} onPress={autoPickXI}>
            <Ionicons name="flash-outline" size={13} color="#1D4ED8" />
            <Text style={[styles.chipText, { color: '#1D4ED8' }]}>Auto-Pick Best XI</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.chip, xiLocked && styles.chipLocked]}
            onPress={lockOrUnlockXI}
            disabled={savingXI}
          >
            <Ionicons name={xiLocked ? 'lock-open-outline' : 'lock-closed-outline'} size={13} color="#102D24" />
            <Text style={[styles.chipText, { color: '#102D24' }]}>
              {xiLocked ? 'Unlock XI' : 'Lock XI for Scorer'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.chip} onPress={shareXI}>
            <Ionicons name="logo-whatsapp" size={13} color="#15803D" />
            <Text style={[styles.chipText, { color: '#15803D' }]}>Copy / Share XI</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.chip} onPress={syncXIToScorer} disabled={savingXI}>
            <Ionicons name="sync-outline" size={13} color="#0369A1" />
            <Text style={[styles.chipText, { color: '#0369A1' }]}>Sync XI to Scorer</Text>
          </TouchableOpacity>
        </View>

        {tossResult && (
          <View style={styles.tossResult}>
            <Text style={styles.tossResultText}>🪙 Toss: {tossResult}</Text>
          </View>
        )}
      </View>

      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Toss, Impact Player & Category</Text>
        <Text style={styles.label}>Toss Call</Text>
        <View style={styles.optionRow}>
          {(['Bat First', 'Bowl First'] as const).map((option) => (
            <TouchableOpacity
              key={option}
              style={[styles.optionBtn, tossPreference === option && styles.optionBtnActive]}
              onPress={() => !xiLocked && setTossPreference(option)}
            >
              <Text style={[styles.optionText, tossPreference === option && styles.optionTextActive]}>
                {option}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Impact Player</Text>
        <View style={styles.optionRow}>
          {['None', ...visibleSquad.map(displayNameOf).filter(Boolean).slice(0, 5)].map((option) => (
            <TouchableOpacity
              key={option}
              style={[
                styles.optionBtn,
                (impactPlayer || 'None') === option && styles.optionBtnActive,
              ]}
              onPress={() => !xiLocked && setImpactPlayer(option === 'None' ? '' : option)}
            >
              <Text
                style={[
                  styles.optionText,
                  (impactPlayer || 'None') === option && styles.optionTextActive,
                ]}
                numberOfLines={1}
              >
                {option}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Age Category</Text>
        <View style={styles.optionRow}>
          {(['Open', 'Under-19', 'Senior'] as const).map((option) => (
            <TouchableOpacity
              key={option}
              style={[styles.optionBtn, ageCategory === option && styles.optionBtnActive]}
              onPress={() => !xiLocked && setAgeCategory(option)}
            >
              <Text style={[styles.optionText, ageCategory === option && styles.optionTextActive]}>
                {option}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={[styles.secondaryBtn, { marginTop: 8 }]}
          onPress={() => {
            const side = Math.random() < 0.5 ? 'HEADS' : 'TAILS';
            setTossResult(`${side} (${new Date().toLocaleTimeString('en-IN')})`);
          }}
        >
          <Text style={styles.secondaryBtnText}>🪙 Flip Official Coin</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Select Players ({xiNames.length}/11)</Text>
        {visibleSquad.length === 0 ? (
          <Text style={styles.empty}>No squad players available.</Text>
        ) : (
          visibleSquad.map((player) => {
            const name = displayNameOf(player);
            const inXI = xiNames.includes(name);
            const state = availability[player.id] || 'Available';
            return (
              <TouchableOpacity
                key={String(player.id || name)}
                style={[styles.selectRow, inXI && styles.selectRowOn]}
                onPress={() => toggleXI(player)}
                activeOpacity={0.8}
              >
                <View style={[styles.checkbox, inXI && styles.checkboxOn]}>
                  {inXI && <Ionicons name="checkmark" size={13} color="#FFFFFF" />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>
                    {name || 'Unnamed Player'} {xiLocked && inXI ? '🔒' : ''}
                  </Text>
                  <Text style={styles.rowSub}>
                    {(player.playing_role || 'Player')} • {state}
                  </Text>
                </View>
                {inXI && <Text style={styles.xiBadge}>PLAYING XI</Text>}
              </TouchableOpacity>
            );
          })
        )}
      </View>
    </>
  );

  const renderEnroll = () => (
    <>
      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Enroll Existing Player from Global Registry</Text>
        <Text style={styles.helpText}>
          Search the master player registry so the player keeps lifetime runs, wickets and MVP history across teams.
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            value={playerQuery}
            onChangeText={setPlayerQuery}
            placeholder="Search player name or city"
            placeholderTextColor="#94A3B8"
            autoCapitalize="none"
          />
          <TouchableOpacity
            style={[styles.smallBtn, { height: 44, justifyContent: 'center' }]}
            onPress={searchPlayers}
            disabled={searchingPlayer}
          >
            <Text style={styles.smallBtnText}>{searchingPlayer ? '...' : 'Search'}</Text>
          </TouchableOpacity>
        </View>
        {playerQueryResults.map((player) => (
          <View key={String(player.id)} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{displayNameOf(player)}</Text>
              <Text style={styles.rowSub}>
                {player.playing_role || 'Player'} • {player.city || 'City TBA'} • {Number(player.runs || 0)} runs •{' '}
                {Number(player.wickets || 0)} wickets
              </Text>
            </View>
            <TouchableOpacity
              style={styles.smallBtn}
              onPress={() => enrollExistingPlayer(player)}
              disabled={enrolling || hasLiveMatch}
            >
              <Text style={styles.smallBtnText}>Enroll</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>

      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Enroll Player to Squad</Text>
        <Text style={styles.helpText}>
          New players are added without duplicate career records. Existing players keep their lifetime runs and wickets.
        </Text>
        {hasLiveMatch && (
          <View style={styles.warnBox}>
            <Text style={styles.warnText}>
              Squad is locked while your team has a live match. Finish the match before adding players.
            </Text>
          </View>
        )}

        <Text style={styles.label}>Full Name</Text>
        <TextInput
          style={styles.input}
          value={newPlayerName}
          onChangeText={setNewPlayerName}
          placeholder="e.g. Mukesh Kumar"
          placeholderTextColor="#94A3B8"
        />

        <Text style={styles.label}>Primary Playing Role</Text>
        <View style={styles.optionRow}>
          {['Batsman', 'Bowler', 'All-Rounder', 'Wicketkeeper Batsman'].map((role) => (
            <TouchableOpacity
              key={role}
              style={[styles.optionBtn, newPlayerRole === role && styles.optionBtnActive]}
              onPress={() => setNewPlayerRole(role)}
            >
              <Text style={[styles.optionText, newPlayerRole === role && styles.optionTextActive]}>
                {role}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Batting Style</Text>
        <View style={styles.optionRow}>
          {['Right Hand', 'Left Hand'].map((style) => (
            <TouchableOpacity
              key={style}
              style={[styles.optionBtn, newPlayerBatting === style && styles.optionBtnActive]}
              onPress={() => setNewPlayerBatting(style)}
            >
              <Text style={[styles.optionText, newPlayerBatting === style && styles.optionTextActive]}>
                {style}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Bowling Style</Text>
        <View style={styles.optionRow}>
          {['Right-arm Medium', 'Right-arm Fast', 'Right-arm Offbreak', 'Right-arm Legbreak', 'Left-arm Fast Medium', 'None'].map(
            (style) => (
              <TouchableOpacity
                key={style}
                style={[styles.optionBtn, newPlayerBowling === style && styles.optionBtnActive]}
                onPress={() => setNewPlayerBowling(style)}
              >
                <Text style={[styles.optionText, newPlayerBowling === style && styles.optionTextActive]}>
                  {style}
                </Text>
              </TouchableOpacity>
            )
          )}
        </View>

        <Text style={styles.label}>Jersey Number</Text>
        <TextInput
          style={styles.input}
          value={newPlayerJersey}
          onChangeText={setNewPlayerJersey}
          keyboardType="number-pad"
          placeholder="25"
          placeholderTextColor="#94A3B8"
        />

        <TouchableOpacity
          style={[styles.primaryBtn, (enrolling || hasLiveMatch) && styles.primaryBtnDisabled]}
          onPress={enrollPlayer}
          disabled={enrolling || hasLiveMatch}
        >
          <Text style={styles.primaryBtnText}>{enrolling ? 'Enrolling...' : 'Confirm Enrollment'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Bulk Enroll Players</Text>
        <Text style={styles.helpText}>
          Paste one player per line as: Name, Role, Batting Style, Jersey. Example: Ramesh Kumar, Batsman, Right Hand, 7
        </Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          value={bulkNames}
          onChangeText={setBulkNames}
          placeholder={'Ramesh Kumar, Batsman, Right Hand, 7\nSuresh Yadav, Bowler, Right Hand, 18'}
          placeholderTextColor="#94A3B8"
          multiline
        />
        <TouchableOpacity
          style={[styles.secondaryBtn, (enrolling || hasLiveMatch) && styles.primaryBtnDisabled]}
          onPress={bulkEnroll}
          disabled={enrolling || hasLiveMatch}
        >
          <Text style={styles.secondaryBtnText}>
            {enrolling ? 'Adding players...' : 'Add All Players to Squad'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Account Security: Change Password</Text>
        <Text style={styles.helpText}>Update your login password without signing out.</Text>
        <TextInput
          style={styles.input}
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="New password (min 6 characters)"
          placeholderTextColor="#94A3B8"
          secureTextEntry
        />
        <TextInput
          style={styles.input}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          placeholder="Confirm new password"
          placeholderTextColor="#94A3B8"
          secureTextEntry
        />
        <TouchableOpacity
          style={[styles.primaryBtn, changingPassword && styles.primaryBtnDisabled]}
          onPress={changePassword}
          disabled={changingPassword}
        >
          <Text style={styles.primaryBtnText}>
            {changingPassword ? 'Updating...' : 'Update Password'}
          </Text>
        </TouchableOpacity>
      </View>
    </>
  );

  const renderTournaments = () => (
    <>
      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>My Tournament Applications ({myRegistrations.length})</Text>
        {myRegistrations.length === 0 ? (
          <Text style={styles.empty}>No tournament registrations yet.</Text>
        ) : (
          myRegistrations.map((reg: any) => {
            const tournament = tournaments.find((t: any) => String(t.id) === String(reg.tournament_id));
            return (
              <View key={String(reg.id)} style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{tournament?.name || reg.tournament_name || 'Tournament'}</Text>
                  <Text style={styles.rowSub}>
                    {reg.team_name} • Entry {formatMoney(reg.amount_paid || tournament?.entry_fee || 0)}
                  </Text>
                  <Text style={styles.rowSub}>
                    Status: {String(reg.status || 'pending').toUpperCase()} • Payment:{' '}
                    {String(reg.payment_status || 'pending').toUpperCase()}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusPill,
                    String(reg.status) === 'approved' && styles.statusApproved,
                    String(reg.status) === 'rejected' && styles.statusRejected,
                  ]}
                >
                  <Text style={styles.statusPillText}>{String(reg.status || 'pending').toUpperCase()}</Text>
                </View>
              </View>
            );
          })
        )}
      </View>

      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Open Tournaments ({openTournaments.length})</Text>
        {openTournaments.length === 0 ? (
          <Text style={styles.empty}>No open tournaments available right now.</Text>
        ) : (
          openTournaments.map((tournament: any) => (
            <View key={String(tournament.id)} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{tournament.name}</Text>
                <Text style={styles.rowSub}>
                  {tournament.venue_name || 'Venue TBA'} • {tournament.overs || 20} overs •{' '}
                  {String(tournament.ball_type || '').replace(/_/g, ' ') || 'Ball type TBA'}
                </Text>
                <Text style={styles.rowSub}>
                  Entry {formatMoney(tournament.entry_fee)} • 1st Prize {formatMoney(tournament.prize_first)}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.smallBtn}
                onPress={() => registerTeamForTournament(tournament)}
                disabled={registeringTournamentId === String(tournament.id)}
              >
                <Text style={styles.smallBtnText}>
                  {registeringTournamentId === String(tournament.id) ? '...' : 'Register'}
                </Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </View>
    </>
  );

  const renderMatches = () => (
    <View style={styles.cardFull}>
      <Text style={styles.sectionTitle}>{mode === 'captain' ? 'Team Matches' : 'Match History'}</Text>
      <View style={styles.chipRow}>
        {(['all', 'in_progress', 'upcoming', 'completed'] as const).map((filter) => (
          <TouchableOpacity
            key={filter}
            style={[styles.chip, matchFilter === filter && styles.chipActive]}
            onPress={() => setMatchFilter(filter)}
          >
            <Text style={[styles.chipText, matchFilter === filter && styles.chipTextActive]}>
              {filter === 'all' ? 'All' : filter.replace('_', ' ').toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      {scopedMatches.length === 0 ? (
        <Text style={styles.empty}>No matches for this filter.</Text>
      ) : (
        scopedMatches.map((match: any) => (
          <TouchableOpacity
            key={String(match.id)}
            style={styles.row}
            onPress={() => navStore.navigate('live')}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>
                {match.teamAName} vs {match.teamBName}
              </Text>
              <Text style={styles.rowSub}>
                {match.roundName || 'Match'} • {String(match.status || '').toUpperCase()} • {match.venue || 'Venue TBA'}
              </Text>
              <Text style={styles.rowSub}>
                {match.runs || 0}/{match.wickets || 0} in {match.oversFormatted || '0.0'} ov • CRR{' '}
                {match.crr || 0}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#64748B" />
          </TouchableOpacity>
        ))
      )}
    </View>
  );

  const renderCaptainSettings = () => (
    <>
      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Team Profile & Settings</Text>
        <Text style={styles.label}>Team Name</Text>
        <TextInput style={styles.input} value={teamEditName} onChangeText={setTeamEditName} />
        <Text style={styles.label}>Short Code</Text>
        <TextInput
          style={styles.input}
          value={teamShortCode}
          onChangeText={(value) => setTeamShortCode(value.toUpperCase().slice(0, 6))}
          autoCapitalize="characters"
        />
        <Text style={styles.label}>Home Ground / City</Text>
        <TextInput style={styles.input} value={teamHomeGround} onChangeText={setTeamHomeGround} />
        <Text style={styles.label}>Captain Phone</Text>
        <TextInput
          style={styles.input}
          value={teamCaptainPhone}
          onChangeText={setTeamCaptainPhone}
          keyboardType="phone-pad"
        />
        <TouchableOpacity
          style={[styles.primaryBtn, savingTeam && styles.primaryBtnDisabled]}
          onPress={saveTeamProfile}
          disabled={savingTeam}
        >
          <Text style={styles.primaryBtnText}>{savingTeam ? 'Saving...' : 'Save Team Profile'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Match Alerts</Text>
        {renderToggle(
          'WhatsApp Match Alerts',
          'Receive toss, fixture, and match-day updates on WhatsApp.',
          matchAlertsWhatsapp,
          () => setMatchAlertsWhatsapp((value) => !value)
        )}
        {renderToggle(
          'WhatsApp Toss Alerts',
          'Get an instant toss reminder before your match.',
          milestoneAlerts,
          () => setMilestoneAlerts((value) => !value)
        )}
      </View>

      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Account Security: Change Password</Text>
        <TextInput
          style={styles.input}
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="New password (min 6 characters)"
          placeholderTextColor="#94A3B8"
          secureTextEntry
        />
        <TextInput
          style={styles.input}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          placeholder="Confirm new password"
          placeholderTextColor="#94A3B8"
          secureTextEntry
        />
        <TouchableOpacity
          style={[styles.primaryBtn, changingPassword && styles.primaryBtnDisabled]}
          onPress={changePassword}
          disabled={changingPassword}
        >
          <Text style={styles.primaryBtnText}>
            {changingPassword ? 'Updating...' : 'Update Password'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.cardFull}>
        <TouchableOpacity style={styles.secondaryBtn} onPress={() => navStore.navigate('edit_profile')}>
          <Text style={styles.secondaryBtnText}>Edit Personal Profile</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.dangerBtn, { marginTop: 10 }]}
          onPress={() => {
            Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Sign Out',
                style: 'destructive',
                onPress: () => {
                  authStore.logout();
                  navStore.navigate('index');
                },
              },
            ]);
          }}
        >
          <Text style={styles.dangerBtnText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </>
  );

  const renderPlayerOverview = () => (
    <>
      <View style={styles.cardFull}>
        <View style={styles.playerHeader}>
          <View style={styles.playerAvatar}>
            {user.avatarUrl ? (
              <Image source={{ uri: user.avatarUrl }} style={styles.playerAvatarImage} />
            ) : (
              <Text style={styles.playerAvatarText}>
                {(displayName || user.name)
                  .split(' ')
                  .map((part) => part[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </Text>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.playerName}>{displayName || user.name}</Text>
            <Text style={styles.rowSub}>
              {playingRole} • Jersey #{jerseyNumber} • {user.teams[0] || 'Free Agent'}
            </Text>
            <Text style={styles.rowSub}>{user.locality}</Text>
          </View>
        </View>
      </View>

      <View style={styles.grid}>
        {[
          { label: 'Matches', value: playerMatches, color: '#102D24' },
          { label: 'Total Runs', value: playerRuns, color: '#B45309' },
          { label: 'Batting Avg', value: playerBattingAverage.toFixed(1), color: '#102D24' },
          { label: 'Strike Rate', value: playerStrikeRate.toFixed(1), color: '#16A36A' },
          { label: 'Highest Score', value: playerHighest, color: '#102D24' },
          { label: 'Fifties', value: playerFifties, color: '#102D24' },
        ].map((card) => (
          <View key={card.label} style={styles.card}>
            <Text style={styles.cardLabel}>{card.label}</Text>
            <Text style={[styles.cardValue, { color: card.color }]}>{card.value}</Text>
          </View>
        ))}
      </View>

      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Career Snapshot</Text>
        <Text style={styles.rowSub}>
          Runs {playerRuns} • Wickets {playerWickets} • Fours {Number(playerStats.fours || 0)} • Sixes{' '}
          {Number(playerStats.sixes || 0)}
        </Text>
        <Text style={styles.rowSub}>
          Best Bowling: {playerStats.best_bowling_figures || '—'} • Catches {Number(playerStats.catches || 0)} •
          Run Outs {Number(playerStats.run_outs || 0)}
        </Text>
        <TouchableOpacity style={[styles.secondaryBtn, { marginTop: 10 }]} onPress={() => setActiveTab('performance')}>
          <Text style={styles.secondaryBtnText}>View Full Stats & History</Text>
        </TouchableOpacity>
      </View>
    </>
  );

  const renderPlayerProfile = () => (
    <>
      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Profile & Digital ID</Text>
        <View style={styles.playerHeader}>
          <View style={styles.playerAvatar}>
            {user.avatarUrl ? (
              <Image source={{ uri: user.avatarUrl }} style={styles.playerAvatarImage} />
            ) : (
              <Text style={styles.playerAvatarText}>
                {(displayName || user.name)
                  .split(' ')
                  .map((part) => part[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </Text>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.playerName}>{displayName || user.name}</Text>
            <Text style={styles.rowSub}>ID: {user.digitalId}</Text>
            <Text style={styles.rowSub}>{user.locality}</Text>
          </View>
          <TouchableOpacity
            style={[styles.smallBtn, uploadingAvatar && styles.primaryBtnDisabled]}
            onPress={pickAvatar}
            disabled={uploadingAvatar}
          >
            <Text style={styles.smallBtnText}>{uploadingAvatar ? '...' : 'Photo'}</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Display Name</Text>
        <TextInput style={styles.input} value={displayName} onChangeText={setDisplayName} />
        <Text style={styles.label}>Phone / WhatsApp</Text>
        <TextInput
          style={styles.input}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
        <Text style={styles.label}>City / Locality</Text>
        <TextInput style={styles.input} value={locality} onChangeText={setLocality} />
        <Text style={styles.label}>Primary Playing Role</Text>
        <View style={styles.optionRow}>
          {['Top-Order Batsman', 'Middle-Order Batsman', 'Finisher', 'All-Rounder', 'Wicketkeeper Batsman', 'Bowler'].map(
            (role) => (
              <TouchableOpacity
                key={role}
                style={[styles.optionBtn, playingRole === role && styles.optionBtnActive]}
                onPress={() => setPlayingRole(role)}
              >
                <Text style={[styles.optionText, playingRole === role && styles.optionTextActive]}>
                  {role}
                </Text>
              </TouchableOpacity>
            )
          )}
        </View>
        <Text style={styles.label}>Batting Style</Text>
        <View style={styles.optionRow}>
          {['Right Hand', 'Left Hand'].map((style) => (
            <TouchableOpacity
              key={style}
              style={[styles.optionBtn, battingStyle === style && styles.optionBtnActive]}
              onPress={() => setBattingStyle(style)}
            >
              <Text style={[styles.optionText, battingStyle === style && styles.optionTextActive]}>{style}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={styles.label}>Bowling Style</Text>
        <View style={styles.optionRow}>
          {['Right-arm Medium', 'Right-arm Fast', 'Right-arm Offbreak', 'Right-arm Legbreak', 'Left-arm Fast Medium', 'None'].map(
            (style) => (
              <TouchableOpacity
                key={style}
                style={[styles.optionBtn, bowlingStyle === style && styles.optionBtnActive]}
                onPress={() => setBowlingStyle(style)}
              >
                <Text style={[styles.optionText, bowlingStyle === style && styles.optionTextActive]}>
                  {style}
                </Text>
              </TouchableOpacity>
            )
          )}
        </View>
        <Text style={styles.label}>Preferred Batting Order</Text>
        <View style={styles.optionRow}>
          {['Opener', 'Top Order (#3)', 'Middle Order (#4 or #5)', 'Lower Order'].map((order) => (
            <TouchableOpacity
              key={order}
              style={[styles.optionBtn, battingOrder === order && styles.optionBtnActive]}
              onPress={() => setBattingOrder(order)}
            >
              <Text style={[styles.optionText, battingOrder === order && styles.optionTextActive]}>{order}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={styles.label}>Jersey Number</Text>
        <TextInput
          style={styles.input}
          value={jerseyNumber}
          onChangeText={setJerseyNumber}
          keyboardType="number-pad"
        />
        <TouchableOpacity
          style={[styles.primaryBtn, profileSaving && styles.primaryBtnDisabled]}
          onPress={savePlayerProfile}
          disabled={profileSaving}
        >
          <Text style={styles.primaryBtnText}>{profileSaving ? 'Saving...' : 'Save Playing Profile'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Contact Privacy Guard</Text>
        <Text style={styles.helpText}>Protect your mobile number from public scorecards and listings.</Text>
        {renderToggle(
          'Mobile Number Privacy',
          privacyHidden ? 'Your number is protected from public view.' : 'Your number is visible publicly.',
          privacyHidden,
          () => setPrivacyHidden((value) => !value)
        )}
      </View>

      <View style={styles.idCard}>
        <View style={styles.rowBetween}>
          <Text style={styles.idCardBrand}>CricketMitra Digital Match Pass</Text>
          <Text style={styles.idCardActive}>ACTIVE</Text>
        </View>
        <Text style={styles.idCardName}>{displayName || user.name}</Text>
        <Text style={styles.idCardSub}>
          {playingRole} • #{jerseyNumber} • {user.teams[0] || 'Free Agent'}
        </Text>
        <Text style={styles.idCardSub}>ID: {user.digitalId}</Text>
        <View style={styles.rowBetween}>
          <Text style={styles.idCardQr}>▦ QR CHECK-IN</Text>
          <Text style={styles.idCardSub}>{user.locality}</Text>
        </View>
      </View>
    </>
  );

  const renderPlayerPerformance = () => {
    const recentMatches = Array.isArray(playerStats.recent_matches) ? playerStats.recent_matches : [];
    const clubs = Array.isArray(playerStats.teams_played_for) && playerStats.teams_played_for.length > 0
      ? playerStats.teams_played_for
      : user.teams;
    return (
      <>
        <View style={styles.cardFull}>
          <Text style={styles.sectionTitle}>Batting & Bowling Breakdown</Text>
          <View style={styles.grid}>
            {[
              { label: 'Innings', value: Number(playerStats.innings || 0) },
              { label: 'Runs', value: playerRuns },
              { label: 'Wickets', value: playerWickets },
              { label: 'Best Bowling', value: playerStats.best_bowling_figures || '—' },
              { label: 'Overs Bowled', value: Number(playerStats.overs_bowled || 0) },
              { label: 'Economy', value: Number(playerStats.bowling_economy || 0).toFixed(1) },
            ].map((item) => (
              <View key={item.label} style={styles.card}>
                <Text style={styles.cardLabel}>{item.label}</Text>
                <Text style={styles.cardValue}>{item.value}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.cardFull}>
          <Text style={styles.sectionTitle}>Innings-by-Innings Breakdown</Text>
          {recentMatches.length === 0 ? (
            <Text style={styles.empty}>
              No ball-by-ball innings history is available yet. Career totals above are synced from the live database.
            </Text>
          ) : (
            recentMatches.map((match: any, index: number) => (
              <View key={`${match.match_id || index}`} style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>
                    {match.tournament || 'Match'} {match.vs_team ? `vs ${match.vs_team}` : ''}
                  </Text>
                  <Text style={styles.rowSub}>
                    {match.venue || 'Venue'} • {match.date || ''}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.statHighlight}>
                    {Number(match.runs || 0)} ({Number(match.balls || 0)} balls)
                  </Text>
                  <Text style={styles.rowSub}>
                    {Number(match.wickets || 0)} wkts • {match.result || ''}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>

        <View style={styles.cardFull}>
          <Text style={styles.sectionTitle}>Club Affiliation History</Text>
          {clubs.length === 0 ? (
            <Text style={styles.empty}>No club history available yet.</Text>
          ) : (
            clubs.map((club: string, index: number) => (
              <View key={`${club}-${index}`} style={styles.rowBetween}>
                <Text style={styles.rowTitle}>{club}</Text>
                <Text style={styles.rowSub}>{index === 0 ? 'Current' : 'Previous'}</Text>
              </View>
            ))
          )}
        </View>
      </>
    );
  };

  const renderPlayerHonors = () => (
    <>
      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Honors & Match Medals</Text>
        <View style={styles.honorCard}>
          <Ionicons name="medal-outline" size={20} color="#B45309" />
          <Text style={styles.honorTitle}>Player of the Match</Text>
          <Text style={styles.honorSub}>
            {playerStats.last_match_performance || `${playerHighest || 0} runs best knock`}
          </Text>
        </View>
        <View style={[styles.honorCard, styles.honorPurple]}>
          <Ionicons name="trophy-outline" size={20} color="#7E22CE" />
          <Text style={styles.honorTitle}>Top Run Scorer</Text>
          <Text style={styles.honorSub}>{playerRuns} career runs</Text>
        </View>
        <View style={[styles.honorCard, styles.honorGreen]}>
          <Ionicons name="checkmark-circle-outline" size={20} color="#16A36A" />
          <Text style={styles.honorTitle}>Tournament Finalist</Text>
          <Text style={styles.honorSub}>{user.teams[0] ? `${user.teams[0]} squad member` : 'Career medal'}</Text>
        </View>
      </View>

      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Inaam Token Balance</Text>
        <Text style={styles.cardValue}>{user.inaamTokens || 0} Tokens</Text>
        <Text style={styles.rowSub}>Earned from verified grassroots matches and community rewards.</Text>

        <Text style={[styles.label, { marginTop: 12 }]}>UPI Payment Address (for Inaam / Prize Money)</Text>
        <TextInput
          style={styles.input}
          value={upiId}
          onChangeText={setUpiId}
          placeholder="yourname@upi"
          placeholderTextColor="#94A3B8"
          autoCapitalize="none"
        />
        <TouchableOpacity style={styles.secondaryBtn} onPress={savePlayerSettings}>
          <Text style={styles.secondaryBtnText}>Save UPI Address</Text>
        </TouchableOpacity>
      </View>
    </>
  );

  const renderPlayerAIScout = () => {
    const grade =
      playerRuns >= 300 ? 'A+ Elite Matchwinner' : playerRuns >= 150 ? 'A Solid Contributor' : 'B Developing Talent';
    return (
      <>
        <View style={styles.cardFull}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>CricAnalyst AI Performance Scout</Text>
              <Text style={styles.helpText}>
                Evaluation of match telemetry, boundary efficiency, and batting mechanics.
              </Text>
            </View>
            <View style={styles.gradeBadge}>
              <Text style={styles.gradeText}>{grade}</Text>
            </View>
          </View>
        </View>

        <View style={[styles.cardFull, styles.strengthCard]}>
          <Text style={styles.strengthTitle}>✓ AI-Identified Tactical Strengths</Text>
          <Text style={styles.bulletText}>
            • <Text style={styles.bold}>Scoring Momentum:</Text> {playerRuns} career runs at{' '}
            {playerStrikeRate.toFixed(1)} strike rate.
          </Text>
          <Text style={styles.bulletText}>
            • <Text style={styles.bold}>Boundary Power:</Text> {Number(playerStats.fours || 0)} fours and{' '}
            {Number(playerStats.sixes || 0)} sixes recorded.
          </Text>
          <Text style={styles.bulletText}>
            • <Text style={styles.bold}>All-Round Value:</Text> {playerWickets} wickets alongside batting contributions.
          </Text>
        </View>

        <View style={[styles.cardFull, styles.weaknessCard]}>
          <Text style={styles.weaknessTitle}>⚠ Vulnerabilities & Tactical Blindspots</Text>
          <Text style={styles.bulletText}>
            • <Text style={styles.bold}>Early Innings Pressure:</Text> Build a calmer start against the new ball and
            swinging deliveries.
          </Text>
          <Text style={styles.bulletText}>
            • <Text style={styles.bold}>Strike Rotation:</Text> Convert more dot balls into quick singles and twos.
          </Text>
        </View>

        <View style={styles.aiAdvice}>
          <Text style={styles.aiAdviceLabel}>AI TACTICAL COACHING ADVICE</Text>
          <Text style={styles.aiAdviceText}>
            {playerRuns > 0 || playerWickets > 0
              ? `Recommended gameplan: anchor the powerplay, then accelerate through the middle overs. Your current profile (${playerRuns} runs, ${playerWickets} wickets) suggests an ideal batting position of Number 3 as an anchor and accelerator.`
              : 'Play more verified matches so the AI Scout can build a reliable tactical profile for you.'}
          </Text>
        </View>
      </>
    );
  };

  const renderPlayerSettings = () => (
    <>
      <View style={styles.cardFull}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Player Profile & Account Settings</Text>
          {settingsSaved && (
            <View style={styles.savedBadge}>
              <Text style={styles.savedBadgeText}>Saved!</Text>
            </View>
          )}
        </View>
        <Text style={styles.helpText}>
          Manage contact details, match alert preferences, prize money UPI, and your digital career resume.
        </Text>

        <Text style={styles.label}>WhatsApp Number</Text>
        <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />

        <Text style={styles.label}>Prize Money UPI ID</Text>
        <TextInput
          style={styles.input}
          value={upiId}
          onChangeText={setUpiId}
          placeholder="yourname@upi"
          placeholderTextColor="#94A3B8"
          autoCapitalize="none"
        />

        <Text style={styles.label}>Alerts & Notifications</Text>
        {renderToggle(
          'Playing XI WhatsApp Notification',
          'Instant WhatsApp message when you are added to the match lineup.',
          matchAlertsWhatsapp,
          () => setMatchAlertsWhatsapp((value) => !value)
        )}
        {renderToggle(
          'Personal Milestone & MoTM Alerts',
          'Get notified for 50+ scores, 3+ wickets, and Man of the Match awards.',
          milestoneAlerts,
          () => setMilestoneAlerts((value) => !value)
        )}
        {renderToggle(
          'Public Scouting & Auction Pool',
          'Allow organizers and team owners to scout your career stats for auctions.',
          scoutingPublic,
          () => setScoutingPublic((value) => !value)
        )}

        <TouchableOpacity style={styles.primaryBtn} onPress={savePlayerSettings}>
          <Text style={styles.primaryBtnText}>Save Player Settings</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Career Data Backup</Text>
        <Text style={styles.helpText}>
          Export a verified record of your matches, role, and honors as a JSON career resume.
        </Text>
        <TouchableOpacity style={styles.secondaryBtn} onPress={shareCareerResume}>
          <Text style={styles.secondaryBtnText}>Export / Share Career Resume</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.cardFull}>
        <Text style={styles.sectionTitle}>Account Security: Change Password</Text>
        <TextInput
          style={styles.input}
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="New password (min 6 characters)"
          placeholderTextColor="#94A3B8"
          secureTextEntry
        />
        <TextInput
          style={styles.input}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          placeholder="Confirm new password"
          placeholderTextColor="#94A3B8"
          secureTextEntry
        />
        <TouchableOpacity
          style={[styles.primaryBtn, changingPassword && styles.primaryBtnDisabled]}
          onPress={changePassword}
          disabled={changingPassword}
        >
          <Text style={styles.primaryBtnText}>
            {changingPassword ? 'Updating...' : 'Update Password'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.cardFull}>
        <TouchableOpacity style={styles.secondaryBtn} onPress={() => navStore.navigate('edit_profile')}>
          <Text style={styles.secondaryBtnText}>Edit Personal Profile</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.dangerBtn, { marginTop: 10 }]}
          onPress={() => {
            Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Sign Out',
                style: 'destructive',
                onPress: () => {
                  authStore.logout();
                  navStore.navigate('index');
                },
              },
            ]);
          }}
        >
          <Text style={styles.dangerBtnText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </>
  );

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
          <Text style={styles.subtitle}>
            {displayName || user.name}
            {mode === 'captain' && teamName ? ` • ${teamName}` : ''}
          </Text>
        </View>
        {loading && <Text style={styles.loadingText}>Syncing…</Text>}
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

      {renderNotice()}

      {mode === 'captain' && activeTab === 'overview' && renderCaptainOverview()}
      {mode === 'captain' && activeTab === 'squad' && renderSquad()}
      {mode === 'captain' && activeTab === 'playing_xi' && renderPlayingXI()}
      {mode === 'captain' && activeTab === 'enroll' && renderEnroll()}
      {mode === 'captain' && activeTab === 'tournaments' && renderTournaments()}
      {mode === 'captain' && activeTab === 'matches' && renderMatches()}
      {mode === 'captain' && activeTab === 'settings' && renderCaptainSettings()}

      {mode === 'player' && activeTab === 'overview' && renderPlayerOverview()}
      {mode === 'player' && activeTab === 'profile' && renderPlayerProfile()}
      {mode === 'player' && activeTab === 'performance' && renderPlayerPerformance()}
      {mode === 'player' && activeTab === 'honors' && renderPlayerHonors()}
      {mode === 'player' && activeTab === 'ai_scout' && renderPlayerAIScout()}
      {mode === 'player' && activeTab === 'settings' && renderPlayerSettings()}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F7F5' },
  content: { padding: 14, paddingBottom: 44 },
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
  loadingText: { color: '#F4B942', fontSize: 10, fontWeight: '800' },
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
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
  },
  noticeText: { flex: 1, color: '#065F46', fontSize: 11, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10 },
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
    marginBottom: 10,
  },
  cardLabel: { color: '#64748B', fontSize: 11, fontWeight: '700' },
  cardValue: { marginTop: 6, fontSize: 22, fontWeight: '900', color: '#102D24' },
  sectionTitle: { color: '#102D24', fontSize: 14, fontWeight: '900', marginBottom: 8 },
  helpText: { color: '#64748B', fontSize: 11, lineHeight: 17, marginBottom: 8 },
  row: {
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  rowSelected: { backgroundColor: '#F0FDF4', borderRadius: 10, paddingHorizontal: 6 },
  rowTitle: { color: '#102D24', fontSize: 13, fontWeight: '900' },
  rowSub: { color: '#64748B', fontSize: 10, marginTop: 3 },
  empty: { color: '#64748B', fontSize: 12, textAlign: 'center', paddingVertical: 20 },
  label: { color: '#475569', fontSize: 11, fontWeight: '800', marginBottom: 5, marginTop: 6 },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    backgroundColor: '#FFFFFF',
    color: '#0F172A',
    fontSize: 13,
  },
  multiline: { minHeight: 90, textAlignVertical: 'top' },
  primaryBtn: {
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: '#16A36A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  primaryBtnDisabled: { opacity: 0.6 },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '900', fontSize: 12 },
  secondaryBtn: {
    minHeight: 42,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  secondaryBtnText: { color: '#102D24', fontWeight: '900', fontSize: 12 },
  dangerBtn: {
    minHeight: 42,
    borderRadius: 10,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerBtnText: { color: '#B91C1C', fontWeight: '900', fontSize: 12 },
  smallBtn: {
    backgroundColor: '#102D24',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  smallBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionCard: {
    width: '48%',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
  },
  actionTitle: { color: '#102D24', fontSize: 12, fontWeight: '900', marginTop: 6 },
  actionSub: { color: '#64748B', fontSize: 10, marginTop: 2 },
  availability: { color: '#16A36A', fontSize: 10, fontWeight: '800', marginTop: 4 },
  availabilityInjured: { color: '#B45309' },
  xiBtn: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#FFFFFF',
  },
  xiBtnOn: { backgroundColor: '#16A36A', borderColor: '#16A36A' },
  xiBtnText: { fontSize: 10, fontWeight: '900', color: '#475569' },
  xiBtnTextOn: { color: '#FFFFFF' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  chipActive: { backgroundColor: '#102D24', borderColor: '#102D24' },
  chipLocked: { backgroundColor: '#FEF3C7', borderColor: '#F4B942' },
  chipText: { fontSize: 10, fontWeight: '800', color: '#475569' },
  chipTextActive: { color: '#FFFFFF' },
  countBadge: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  countBadgeText: { color: '#065F46', fontSize: 12, fontWeight: '900' },
  tossResult: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: 10,
    padding: 10,
  },
  tossResultText: { color: '#92400E', fontSize: 12, fontWeight: '900', textAlign: 'center' },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  optionBtn: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  optionBtnActive: { backgroundColor: '#102D24', borderColor: '#102D24' },
  optionText: { color: '#475569', fontSize: 10, fontWeight: '800' },
  optionTextActive: { color: '#FFFFFF' },
  selectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 10,
    marginBottom: 7,
    backgroundColor: '#FFFFFF',
  },
  selectRowOn: { backgroundColor: '#F0FDF4', borderColor: '#16A36A' },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxOn: { backgroundColor: '#16A36A', borderColor: '#16A36A' },
  xiBadge: {
    backgroundColor: '#DCFCE7',
    color: '#166534',
    fontSize: 9,
    fontWeight: '900',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 20,
    overflow: 'hidden',
  },
  warnBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  warnText: { color: '#92400E', fontSize: 11, fontWeight: '700' },
  statusPill: {
    backgroundColor: '#FEF3C7',
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusApproved: { backgroundColor: '#DCFCE7' },
  statusRejected: { backgroundColor: '#FEE2E2' },
  statusPillText: { fontSize: 9, fontWeight: '900', color: '#102D24' },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  toggleLabel: { color: '#102D24', fontSize: 12, fontWeight: '900' },
  toggleSub: { color: '#64748B', fontSize: 10, marginTop: 2, lineHeight: 15 },
  togglePill: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5 },
  togglePillOn: { backgroundColor: '#DCFCE7' },
  togglePillOff: { backgroundColor: '#E2E8F0' },
  togglePillText: { fontSize: 10, fontWeight: '900' },
  togglePillTextOn: { color: '#166534' },
  togglePillTextOff: { color: '#475569' },
  playerHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  playerAvatar: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: '#102D24',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  playerAvatarImage: { width: '100%', height: '100%' },
  playerAvatarText: { color: '#F4B942', fontSize: 18, fontWeight: '900' },
  playerName: { color: '#102D24', fontSize: 16, fontWeight: '900' },
  statHighlight: { color: '#B45309', fontSize: 13, fontWeight: '900' },
  honorCard: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  honorPurple: { backgroundColor: '#FAF5FF', borderColor: '#E9D5FF' },
  honorGreen: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  honorTitle: { color: '#102D24', fontSize: 12, fontWeight: '900', marginTop: 4 },
  honorSub: { color: '#64748B', fontSize: 10, marginTop: 2 },
  strengthCard: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  strengthTitle: { color: '#166534', fontSize: 12, fontWeight: '900', marginBottom: 6 },
  weaknessCard: { backgroundColor: '#FFFBEB', borderColor: '#FCD34D' },
  weaknessTitle: { color: '#92400E', fontSize: 12, fontWeight: '900', marginBottom: 6 },
  bulletText: { color: '#334155', fontSize: 11, lineHeight: 17, marginBottom: 4 },
  bold: { fontWeight: '900', color: '#102D24' },
  aiAdvice: { backgroundColor: '#0F172A', borderRadius: 12, padding: 12, marginBottom: 10 },
  aiAdviceLabel: { color: '#C084FC', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  aiAdviceText: { color: '#E2E8F0', fontSize: 11, lineHeight: 17, marginTop: 4 },
  gradeBadge: { backgroundColor: '#EDE9FE', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  gradeText: { color: '#5B21B6', fontSize: 10, fontWeight: '900' },
  savedBadge: { backgroundColor: '#DCFCE7', borderRadius: 20, paddingHorizontal: 8, paddingVertical: 4 },
  savedBadgeText: { color: '#166534', fontSize: 9, fontWeight: '900' },
  idCard: {
    backgroundColor: '#102D24',
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
  },
  idCardBrand: { color: '#F4B942', fontSize: 11, fontWeight: '900' },
  idCardActive: { color: '#86EFAC', fontSize: 9, fontWeight: '900' },
  idCardName: { color: '#FFFFFF', fontSize: 18, fontWeight: '900', marginTop: 10 },
  idCardSub: { color: '#A7F3D0', fontSize: 10, marginTop: 4 },
  idCardQr: { color: '#F4B942', fontSize: 12, fontWeight: '900', marginTop: 10 },
});
