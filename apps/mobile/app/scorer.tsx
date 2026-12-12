import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Modal,
  Vibration,
  TextInput,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { offlineScoringDb } from '../lib/sqliteStore';
import { authStore } from '../lib/authStore';
import { navStore } from '../lib/navStore';
import {
  syncMobileScoreToSupabase,
  completeMobileMatchInSupabase,
  fetchMobileLiveMatchesWithSnapshots,
  fetchMobileLockedXI,
  saveMobileMatchStreamUrl,
  MobileLiveMatchItem,
} from '../lib/supabaseMobile';
import { BallEventInput, calculateDlsTarget } from '@cricketmitra/shared';

export default function MobileScorerScreen() {
  const [currentUser, setCurrentUser] = useState(authStore.getCurrentUser());
  const [availableMatches, setAvailableMatches] = useState<MobileLiveMatchItem[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState('0b333333-3333-3333-3333-333333333333');
  const [currentInnings, setCurrentInnings] = useState<1 | 2>(1);
  const [strikerId, setStrikerId] = useState('');
  const [nonStrikerId, setNonStrikerId] = useState('');
  const [bowlerId, setBowlerId] = useState('');
  const [runs, setRuns] = useState(0);
  const [wickets, setWickets] = useState(0);
  const [balls, setBalls] = useState(0);
  const [targetRuns, setTargetRuns] = useState<number | null>(null);
  const [bowlerBallsMap, setBowlerBallsMap] = useState<Record<string, number>>({});
  const [partnershipRuns, setPartnershipRuns] = useState(0);
  const [partnershipBalls, setPartnershipBalls] = useState(0);
  const [fowList, setFowList] = useState<Array<{ wicket: number; score: number; over: string; batter: string }>>([]);
  const [ruleOverrides, setRuleOverrides] = useState<string[]>([]);
  const [showDlsModal, setShowDlsModal] = useState(false);
  const [dlsFirstInnRuns, setDlsFirstInnRuns] = useState('120');
  const [dlsSchedOvers, setDlsSchedOvers] = useState('10');
  const [dlsRevOvers, setDlsRevOvers] = useState('8');
  const [dlsWicketsLost, setDlsWicketsLost] = useState('2');
  const [pendingSync, setPendingSync] = useState(0);
  const [extraType, setExtraType] = useState<'none' | 'wide' | 'no_ball' | 'bye' | 'leg_bye'>('none');
  const [showWicketModal, setShowWicketModal] = useState(false);
  const [wicketFielderName, setWicketFielderName] = useState('');
  const [incomingBatterName, setIncomingBatterName] = useState('');
  const [wicketExtra, setWicketExtra] = useState<'none' | 'wide' | 'no_ball'>('none');
  const [freeHitActive, setFreeHitActive] = useState(false);
  const [shotZone, setShotZone] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2000);
  };
  const [playerEditTarget, setPlayerEditTarget] = useState<'striker' | 'non_striker' | 'bowler' | null>(null);
  const [playerEditInput, setPlayerEditInput] = useState('');
  const [strikerName, setStrikerName] = useState('Aman Kumar (54*)');
  const [nonStrikerName, setNonStrikerName] = useState('Vicky Singh (28*)');
  const [bowlerName, setBowlerName] = useState('Rahul Ansari (1/26)');
  const [recentOverBalls, setRecentOverBalls] = useState<string[]>(['1', '4', '0', 'W', '1', '1']);
  const [sunlightMode, setSunlightMode] = useState(false);
  const [hapticsEnabled, setHapticsEnabled] = useState(true);
  const [disputeSeconds, setDisputeSeconds] = useState(0);

  useEffect(() => {
    if (disputeSeconds <= 0) return;
    const t = setInterval(() => setDisputeSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [disputeSeconds]);
  const [qrCheckInOpen, setQrCheckInOpen] = useState(false);
  const [qrPassCode, setQrPassCode] = useState('');
  const [qrVerifiedMsg, setQrVerifiedMsg] = useState<string | null>(null);
  const [lockedXIInfo, setLockedXIInfo] = useState<{
    teamName?: string;
    players?: string[];
    impactPlayer?: string;
    tossPreference?: string;
  } | null>(null);

  useEffect(() => {
    const unsubscribe = authStore.subscribe((user) => {
      setCurrentUser(user);
    });
    offlineScoringDb.getPendingCount(selectedMatchId).then(setPendingSync);
    fetchMobileLockedXI().then((xi) => {
      if (xi && Array.isArray(xi.players) && xi.players.length > 0) {
        setLockedXIInfo(xi);
        if (xi.players[0]) setStrikerName(xi.players[0]);
        if (xi.players[1]) setNonStrikerName(xi.players[1]);
      }
    });
    offlineScoringDb.initDatabase().catch(() => {});
    offlineScoringDb.flushSyncQueue().catch(() => {});
    fetchMobileLiveMatchesWithSnapshots().then((list) => {
      const user = authStore.getCurrentUser();
      const assignedTourn = (user.teams[0] || '').trim().toLowerCase();
      const scoped =
        user.role === 'scorer' &&
        assignedTourn &&
        assignedTourn !== 'all tournaments' &&
        assignedTourn !== 'cricketmitra'
          ? list.filter(
              (m) =>
                m.tournamentName.toLowerCase().includes(assignedTourn) ||
                assignedTourn.includes(m.tournamentName.toLowerCase())
            )
          : list;
      setAvailableMatches(scoped);
      if (scoped.length > 0) {
        const active = scoped.find((m) => m.status === 'in_progress') || scoped[0];
        setSelectedMatchId(active.id);
        setRuns(active.runs);
        setWickets(active.wickets);
        setCurrentInnings(active.currentInnings);
        setStrikerName(active.strikerName);
        setNonStrikerName(active.nonStrikerName);
        setBowlerName(active.bowlerName);
        setStrikerId(active.strikerId);
        setNonStrikerId(active.nonStrikerId);
        setBowlerId(active.bowlerId);
      }
    });
    return unsubscribe;
  }, []);

  const isAuthorized = authStore.isAuthorizedForScorer();

  const handleGoToLogin = () => {
    navStore.navigate('profile');
  };

  const recordBall = async (runsBat: number, isWicket = false, wicketType?: string) => {
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (
      !selectedMatchId ||
      !uuidPattern.test(selectedMatchId) ||
      !strikerId ||
      !nonStrikerId ||
      !bowlerId ||
      !uuidPattern.test(strikerId) ||
      !uuidPattern.test(nonStrikerId) ||
      !uuidPattern.test(bowlerId)
    ) {
      Alert.alert(
        'Scoring setup incomplete',
        'Select a live match and lock the Playing XI before recording ball events.'
      );
      return;
    }
    const isLegal = extraType === 'none' || extraType === 'bye' || extraType === 'leg_bye';
    const isExtraRun = extraType === 'wide' || extraType === 'no_ball';
    const isByeOrLegBye = extraType === 'bye' || extraType === 'leg_bye';
    const totalDeliveryRuns = runsBat + (isExtraRun ? 1 : 0);

    const eventId =
      'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
        const random = Math.floor(Math.random() * 16);
        const value = char === 'x' ? random : (random & 0x3) | 0x8;
        return value.toString(16);
      });
    const newTotalRuns = runs + totalDeliveryRuns;
    const newWickets = wickets + (isWicket ? 1 : 0);
    const newBalls = balls + (isLegal ? 1 : 0);
    const overCompleted = isLegal && newBalls % 6 === 0;

    setRuns(newTotalRuns);
    setWickets(newWickets);
    setBalls(newBalls);
    if (isWicket) {
      const overLabel = `${Math.floor(newBalls / 6)}.${newBalls % 6}`;
      setFowList((prev) => [
        ...prev,
        { wicket: newWickets, score: newTotalRuns, over: overLabel, batter: strikerName },
      ]);
      setPartnershipRuns(0);
      setPartnershipBalls(0);
    } else {
      setPartnershipRuns((prev) => prev + totalDeliveryRuns);
      if (isLegal) setPartnershipBalls((prev) => prev + 1);
    }
    if (isLegal) {
      const nextBowlerBalls = (bowlerBallsMap[bowlerName] || 0) + 1;
      setBowlerBallsMap((prev) => ({ ...prev, [bowlerName]: nextBowlerBalls }));
      const activeMatch = availableMatches.find((m) => m.id === selectedMatchId);
      const matchOvers = activeMatch?.overs || 20;
      const maxBowlerOvers = Math.max(2, Math.floor(matchOvers / 5));
      if (nextBowlerBalls === maxBowlerOvers * 6) {
        Alert.alert(
          '⚠️ Bowler Over-Limit Rule Reached',
          `${bowlerName} has completed the maximum ${maxBowlerOvers} overs quota for this ${matchOvers}-over match.\n\nDo you want to break/override this rule or switch bowler?`,
          [
            {
              text: 'Switch Bowler',
              onPress: () => {
                setPlayerEditTarget('bowler');
                setPlayerEditInput('');
              },
            },
            {
              text: 'Break Rule (Override)',
              style: 'destructive',
              onPress: () => {
                setRuleOverrides((prev) => [
                  ...prev,
                  `${new Date().toLocaleTimeString()}: Bowler ${bowlerName} allowed extra over`,
                ]);
                showToast(`Rule overridden for ${bowlerName}`);
              },
            },
          ]
        );
      }
    }
    if (extraType === 'no_ball') setFreeHitActive(true);
    else if (isLegal) setFreeHitActive(false);

    // Tactile haptic feedback for ground scorers
    if (hapticsEnabled) {
      if (isWicket) {
        Vibration.vibrate([0, 80, 60, 120]);
      } else if (!isByeOrLegBye && (runsBat === 6 || runsBat === 4)) {
        Vibration.vibrate(70);
      } else if (overCompleted) {
        Vibration.vibrate([0, 40, 40, 40]);
      }
    }
    if (overCompleted) {
      setPlayerEditTarget('bowler');
      setPlayerEditInput('');
    }

    // Update ball tag in recent over display
    let ballTag = runsBat.toString();
    if (isWicket) ballTag = 'W';
    else if (extraType === 'wide') ballTag = `Wd+${runsBat}`;
    else if (extraType === 'no_ball') ballTag = `Nb+${runsBat}`;
    else if (extraType === 'bye') ballTag = `${runsBat}b`;
    else if (extraType === 'leg_bye') ballTag = `${runsBat}lb`;

    const updatedBalls = [...recentOverBalls.slice(-9), ballTag];
    setRecentOverBalls(updatedBalls);

    // Save to local SQLite store
    const event: BallEventInput = {
      id: eventId,
      match_id: selectedMatchId,
      innings: currentInnings,
      over_number: Math.floor(balls / 6),
      ball_number_in_over: (balls % 6) + 1,
      bowler_id: bowlerId,
      striker_id: strikerId,
      non_striker_id: nonStrikerId,
      runs_bat: isByeOrLegBye || extraType === 'wide' ? 0 : runsBat,
      extra_type: extraType,
      // The automatic +1 for a wide/no-ball is added separately in
      // totalDeliveryRuns, so `extra_runs` must not repeat the batter's runs
      // for a no-ball (otherwise replaying the event double counts them).
      extra_runs: isByeOrLegBye || extraType === 'wide' ? runsBat : 0,
      is_wicket: isWicket,
      is_legal_delivery: isLegal,
      timestamp: new Date().toISOString(),
      idempotency_key: `idemp-${eventId}`,
    };

    await offlineScoringDb.saveEventLocally(event);
    const synced = await syncMobileScoreToSupabase({
      matchId: selectedMatchId,
      runs: newTotalRuns,
      wickets: newWickets,
      balls: newBalls,
      recentBalls: updatedBalls,
      strikerName,
      nonStrikerName,
      bowlerName,
    }).catch(() => false);
    if (!synced) {
      setPendingSync((prev) => prev + 1);
    } else {
      setPendingSync(0);
    }
    setExtraType('none');

    // Auto rotate strike on odd runs XOR end-of-over swap
    const oddRunsSwap = runsBat % 2 === 1 && !isWicket;
    if (oddRunsSwap !== overCompleted) {
      swapStrike();
    }
  };

  const swapStrike = () => {
    const temp = strikerName;
    setStrikerName(nonStrikerName);
    setNonStrikerName(temp);
  };

  const handleUndo = async () => {
    const undone = await offlineScoringDb.undoLastEvent(selectedMatchId);
    if (undone) {
      // Mirror recordBall's total delivery runs: bat runs + extras + the
      // automatic penalty run for a wide/no-ball. Without this the undo used
      // to over-subtract a no-ball's bat runs (or leave the extra run behind).
      const undoneRuns =
        (undone.runs_bat || 0) +
        (undone.extra_runs || 0) +
        (undone.extra_type === 'wide' || undone.extra_type === 'no_ball' ? 1 : 0);
      setRuns((prev) => Math.max(0, prev - undoneRuns));
      if (undone.is_wicket) setWickets((prev) => Math.max(0, prev - 1));
      if (undone.is_legal_delivery) setBalls((prev) => Math.max(0, prev - 1));
      setRecentOverBalls((prev) => prev.slice(0, -1));
      const pending = await offlineScoringDb.getPendingCount(selectedMatchId);
      setPendingSync(pending);
      Alert.alert('Undo Successful', 'Last delivery was removed from offline match queue.');
    } else {
      Alert.alert('Undo', 'No previous ball found to undo.');
    }
  };

  const handleSyncNow = async () => {
    const pendingEvents = await offlineScoringDb.getPendingEvents(selectedMatchId);
    if (pendingEvents.length === 0) {
      Alert.alert('Already Up to Date', 'All deliveries are synced with the cloud server.');
      return;
    }

    const syncedCount = await offlineScoringDb.flushSyncQueue();
    const remaining = await offlineScoringDb.getPendingCount(selectedMatchId);
    setPendingSync(remaining);
    if (syncedCount > 0) {
      Alert.alert(
        'Sync Completed',
        `${syncedCount} deliveries synced successfully from offline storage!`
      );
    } else {
      Alert.alert('Sync Pending', 'Unable to reach server. Deliveries remain safely queued offline.');
    }
  };

  const oversFormatted = `${Math.floor(balls / 6)}.${balls % 6}`;

  // If user is not Scorer or Admin, render Security Access Gate
  if (!isAuthorized) {
    return (
      <View style={styles.gateContainer}>
        <View style={styles.gateCard}>
          <View style={styles.lockIconContainer}>
            <Ionicons name="lock-closed" size={36} color="#DC2626" />
          </View>
          <Text style={styles.gateTitle}>Official Scorer Access Required</Text>
          <Text style={styles.gateDesc}>
            Ground scoring console is restricted to assigned match scorers and tournament administrators to prevent unauthorized score manipulation.
          </Text>

          <View style={styles.gateCurrentRoleBox}>
            <Text style={styles.gateCurrentRoleLabel}>Current User Profile:</Text>
            <Text style={styles.gateCurrentRoleVal}>
              {currentUser.name} ({currentUser.role.toUpperCase()})
            </Text>
          </View>

          <TouchableOpacity
            style={styles.gateSwitchBtn}
            onPress={handleGoToLogin}
          >
            <Ionicons name="log-in-outline" size={18} color="#FFFFFF" />
            <Text style={styles.gateSwitchBtnText}>
              Sign In with Official Scorer ID
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={[
        styles.container,
        sunlightMode && { backgroundColor: '#000000' },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <TouchableOpacity
          onPress={() => setQrCheckInOpen((prev) => !prev)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: qrCheckInOpen ? '#102D24' : '#FFFFFF',
            borderWidth: 1.5,
            borderColor: qrCheckInOpen ? '#F4B942' : '#CBD5E1',
          }}
        >
          <Ionicons name="qr-code-outline" size={14} color={qrCheckInOpen ? '#F4B942' : '#102D24'} />
          <Text style={{ fontSize: 11, fontWeight: '900', color: qrCheckInOpen ? '#F4B942' : '#102D24' }}>
            QR Check-In
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => {
            const coin = Math.random() < 0.5 ? 'HEADS' : 'TAILS';
            Alert.alert('Digital Toss Result', `🪙 ${coin}!\nRecorded at ${new Date().toLocaleTimeString()}`);
          }}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: '#FFFBEB',
            borderWidth: 1.5,
            borderColor: '#F4B942',
          }}
        >
          <Ionicons name="disc-outline" size={14} color="#B45309" />
          <Text style={{ fontSize: 11, fontWeight: '900', color: '#B45309' }}>Toss</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => {
            const backup = JSON.stringify({
              matchId: selectedMatchId,
              runs,
              wickets,
              balls,
              recentOverBalls,
              exportedAt: new Date().toISOString(),
            });
            Share.share({
              message: `CricketMitra Offline Match Backup (${selectedMatchId}):\n${backup}`,
            }).catch(() => {});
          }}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: '#FFFFFF',
            borderWidth: 1.5,
            borderColor: '#CBD5E1',
          }}
        >
          <Ionicons name="cloud-download-outline" size={14} color="#102D24" />
          <Text style={{ fontSize: 11, fontWeight: '900', color: '#102D24' }}>Backup</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setShowDlsModal(true)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: '#EFF6FF',
            borderWidth: 1.5,
            borderColor: '#93C5FD',
          }}
        >
          <Ionicons name="rainy-outline" size={14} color="#1D4ED8" />
          <Text style={{ fontSize: 11, fontWeight: '900', color: '#1D4ED8' }}>DLS</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setHapticsEnabled((prev) => !prev)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: hapticsEnabled ? '#ECFDF5' : '#F1F5F9',
            borderWidth: 1.5,
            borderColor: hapticsEnabled ? '#6EE7B7' : '#CBD5E1',
          }}
        >
          <Ionicons name={hapticsEnabled ? 'phone-portrait' : 'phone-portrait-outline'} size={14} color={hapticsEnabled ? '#065F46' : '#64748B'} />
          <Text style={{ fontSize: 11, fontWeight: '900', color: hapticsEnabled ? '#065F46' : '#64748B' }}>
            {hapticsEnabled ? 'Vibrate: ON' : 'Vibrate: OFF'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => {
            const overFmt = `${Math.floor(balls / 6)}.${balls % 6}`;
            const msg = `🏏 *LIVE SCORE UPDATE*\n${runs}/${wickets} (${overFmt} ov)\nRecent Balls: ${recentOverBalls.slice(-6).join(' • ') || '0'}\n\nFollow live on CricketMitra!`;
            Share.share({ message: msg });
          }}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: '#ECFDF5',
            borderWidth: 1.5,
            borderColor: '#16A36A',
            marginRight: 6,
          }}
        >
          <Ionicons name="share-social-outline" size={14} color="#102D24" />
          <Text style={{ fontSize: 11, fontWeight: '900', color: '#102D24' }}>Share</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => {
            const url = `https://cricketmitra.vercel.app/match/${selectedMatchId}/overlay?transparent=1`;
            Share.share({
              message: `CricketMitra Live YouTube Broadcast Score Overlay (PRISM Live / OBS Browser Source):\n${url}`,
            });
          }}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: '#FEF3C7',
            borderWidth: 1.5,
            borderColor: '#F59E0B',
            marginRight: 6,
          }}
        >
          <Ionicons name="tv-outline" size={14} color="#92400E" />
          <Text style={{ fontSize: 11, fontWeight: '900', color: '#92400E' }}>Overlay</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setSunlightMode((prev) => !prev)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingHorizontal: 12,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: sunlightMode ? '#FDE047' : '#FFFFFF',
            borderWidth: 1.5,
            borderColor: sunlightMode ? '#FDE047' : '#CBD5E1',
          }}
        >
          <Ionicons name="sunny" size={14} color={sunlightMode ? '#000000' : '#D97706'} />
          <Text style={{ fontSize: 11, fontWeight: '900', color: sunlightMode ? '#000000' : '#102D24' }}>
            {sunlightMode ? 'Sunlight Mode: ON' : 'Sunlight Mode'}
          </Text>
        </TouchableOpacity>
      </View>
      {qrCheckInOpen && (
        <View style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: '#CBD5E1', gap: 6 }}>
          <Text style={{ fontSize: 11, fontWeight: '900', color: '#102D24' }}>
            Ground Match-Day QR / Pass Verification
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              value={qrPassCode}
              onChangeText={setQrPassCode}
              placeholder="Enter Pass ID (e.g. CM-SSK-2026)"
              placeholderTextColor="#94A3B8"
              style={{ flex: 1, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12, color: '#0F172A' }}
            />
            <TouchableOpacity
              onPress={() => {
                const trimmed = qrPassCode.trim().toUpperCase();
                if (!trimmed) return;
                setQrVerifiedMsg(
                  trimmed.startsWith('CM-')
                    ? `Verified Official Pass: ${trimmed} (Eligible for Match)`
                    : `Pass ${trimmed} checked — ensure CM- prefix for official ID`
                );
              }}
              style={{ backgroundColor: '#16A36A', borderRadius: 8, paddingHorizontal: 12, justifyContent: 'center' }}
            >
              <Text style={{ fontSize: 11, fontWeight: '900', color: '#FFFFFF' }}>Verify</Text>
            </TouchableOpacity>
          </View>
          {qrVerifiedMsg && (
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#065F46' }}>{qrVerifiedMsg}</Text>
          )}
        </View>
      )}
      {currentUser.role === 'scorer' && currentUser.teams[0] ? (
        <View
          style={{
            backgroundColor: '#ECFDF5',
            borderWidth: 1,
            borderColor: '#16A36A',
            borderRadius: 12,
            padding: 10,
            marginBottom: 10,
          }}
        >
          <Text style={{ fontSize: 11, fontWeight: '900', color: '#065F46' }}>
            Assigned Tournament Only: {currentUser.teams[0]}
          </Text>
          {availableMatches.length === 0 && (
            <Text style={{ fontSize: 11, color: '#DC2626', marginTop: 2, fontWeight: '700' }}>
              No matches scheduled in your tournament yet. Other tournaments are locked.
            </Text>
          )}
        </View>
      ) : null}

      {availableMatches.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {availableMatches.map((m) => (
              <TouchableOpacity
                key={m.id}
                onPress={() => {
                  setSelectedMatchId(m.id);
                  setRuns(m.runs);
                  setWickets(m.wickets);
                }}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 10,
                  backgroundColor: selectedMatchId === m.id ? '#102D24' : '#FFFFFF',
                  borderWidth: 1,
                  borderColor: selectedMatchId === m.id ? '#F4B942' : '#CBD5E1',
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '800',
                    color: selectedMatchId === m.id ? '#F4B942' : '#334155',
                  }}
                >
                  {m.teamAName} vs {m.teamBName}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      )}
      {/* Synced Playing XI & Toss Banner */}
      {lockedXIInfo && (
        <View style={{ backgroundColor: '#ECFDF5', borderColor: '#6EE7B7', borderWidth: 1, borderRadius: 12, padding: 10, marginHorizontal: 16, marginBottom: 8 }}>
          <Text style={{ fontSize: 11, fontWeight: '900', color: '#065F46' }}>
            📋 Synced Playing XI ({lockedXIInfo.teamName || 'Team'}) • Toss Call: {lockedXIInfo.tossPreference || 'Bat First'}
          </Text>
          <Text style={{ fontSize: 10, color: '#047857', marginTop: 2 }} numberOfLines={1}>
            XI: {(lockedXIInfo.players || []).join(', ')}
          </Text>
        </View>
      )}
      {/* High Contrast Sunlight Score Banner */}
      {(() => {
        const activeMatch = availableMatches.find((m) => m.id === selectedMatchId);
        const maxOvers = activeMatch?.overs || 20;
        return (
      <View style={[styles.scoreBanner, sunlightMode && { backgroundColor: '#000000', borderWidth: 2, borderColor: '#FDE047' }]}>
        <View style={styles.bannerHeader}>
          <View>
            <Text style={styles.bannerTournament}>
              {activeMatch ? `${activeMatch.tournamentName} • ${activeMatch.roundName}` : 'CricketMitra Live Match'}
            </Text>
            <Text style={styles.bannerTeams}>
              {activeMatch ? `${activeMatch.teamAName} vs ${activeMatch.teamBName}` : 'Live Scoring Console'}
            </Text>
          </View>
          <TouchableOpacity style={styles.syncBadge} onPress={handleSyncNow}>
            <Ionicons
              name={pendingSync > 0 ? 'cloud-offline' : 'checkmark-circle'}
              size={14}
              color={pendingSync > 0 ? '#F59E0B' : '#10B981'}
            />
            <Text style={styles.syncText}>
              {pendingSync > 0 ? `${pendingSync} Offline` : 'Synced'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.scoreRow}>
          <Text style={styles.bigScore}>
            {runs}/{wickets}
          </Text>
          <Text style={styles.oversText}>({oversFormatted} / {maxOvers}.0 ov)</Text>
        </View>

        <View style={styles.equationRow}>
          <Text style={styles.equationText}>
            CRR: {balls > 0 ? ((runs * 6) / balls).toFixed(2) : '0.00'} • Partnership: {partnershipRuns} ({partnershipBalls}b) • Venue: {activeMatch?.venue || 'Main Ground'}
          </Text>
          {Math.floor(balls / 6) < 3 && (
            <Text style={[styles.equationText, { color: '#93C5FD', fontWeight: '900', marginTop: 2 }]}>
              ⚡ POWERPLAY ACTIVE (Overs 1–3 • Max 2 Fielders Outside)
            </Text>
          )}
          {ruleOverrides.length > 0 && (
            <Text style={[styles.equationText, { color: '#FCA5A5', fontWeight: '900', marginTop: 2 }]} numberOfLines={1}>
              ⚠️ Rule Overridden ({ruleOverrides.length}): {ruleOverrides[ruleOverrides.length - 1]}
            </Text>
          )}
          {targetRuns !== null && (
            <Text style={[styles.equationText, { color: '#FDE047', fontWeight: '900', marginTop: 3 }]}>
              {runs >= targetRuns
                ? `🎉 Target Chased! (${runs}/${wickets})`
                : `Target ${targetRuns} • Need ${Math.max(0, targetRuns - runs)} runs in ${Math.max(0, maxOvers * 6 - balls)} balls (RRR: ${
                    maxOvers * 6 - balls > 0 ? (((targetRuns - runs) * 6) / (maxOvers * 6 - balls)).toFixed(2) : '0.00'
                  })`}
            </Text>
          )}
          {fowList.length > 0 && (
            <Text style={[styles.equationText, { color: '#A7F3D0', fontSize: 10, marginTop: 3 }]} numberOfLines={1}>
              FoW: {fowList.map((f) => `${f.wicket}-${f.score} (${f.over})`).join(' • ')}
            </Text>
          )}
        </View>
      </View>
        );
      })()}

      {/* Crease & Bowler Control Bar */}
      <View style={styles.creaseControlCard}>
        {toastMsg && (
          <View style={{ backgroundColor: '#16A36A', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, marginBottom: 8 }}>
            <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900', textAlign: 'center' }}>
              {toastMsg}
            </Text>
          </View>
        )}
        <View style={styles.creaseHeaderRow}>
          <Text style={styles.creaseCardTitle}>Batters & Bowler</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              style={[styles.swapStrikeBtn, { backgroundColor: '#E0F2FE' }]}
              onPress={() => {
                setRuns((r) => r + 5);
                showToast('+5 Penalty Runs awarded!');
              }}
            >
              <Text style={[styles.swapStrikeText, { color: '#0369A1' }]}>+5 Pen</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.swapStrikeBtn, { backgroundColor: '#F1F5F9' }]}
              onPress={() => showToast('Ball wiped / replaced recorded')}
            >
              <Text style={[styles.swapStrikeText, { color: '#334155' }]}>New Ball</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.swapStrikeBtn, { backgroundColor: '#F1F5F9' }]}
              onPress={() => {
                setPlayerEditTarget('striker');
                setPlayerEditInput('');
                Alert.alert('Retired Hurt', `${strikerName} retired hurt (no wicket added). Enter incoming batter.`);
              }}
            >
              <Text style={[styles.swapStrikeText, { color: '#334155' }]}>Retire</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.swapStrikeBtn, { backgroundColor: '#FEF3C7' }]}
              onPress={() => {
                const coin = Math.random() < 0.5 ? 'HEADS' : 'TAILS';
                Alert.alert('🪙 Digital Coin Toss', `Coin landed on: ${coin}!`);
              }}
            >
              <Ionicons name="disc" size={14} color="#92400E" />
              <Text style={[styles.swapStrikeText, { color: '#92400E' }]}>Toss</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.swapStrikeBtn} onPress={() => { swapStrike(); showToast('Strike swapped!'); }}>
              <Ionicons name="swap-horizontal" size={14} color="#102D24" />
              <Text style={styles.swapStrikeText}>Swap Strike</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.swapStrikeBtn, { backgroundColor: '#E0F2FE' }]}
              onPress={() => {
                setRuns((r) => r + 5);
                showToast('+5 Penalty Runs awarded!');
              }}
            >
              <Text style={[styles.swapStrikeText, { color: '#0369A1' }]}>+5 Pen</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.swapStrikeBtn, { backgroundColor: '#F1F5F9' }]}
              onPress={() => showToast('Ball wiped / replaced recorded')}
            >
              <Text style={[styles.swapStrikeText, { color: '#334155' }]}>New Ball</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.swapStrikeBtn, { backgroundColor: '#F1F5F9' }]}
              onPress={() => {
                setPlayerEditTarget('striker');
                setPlayerEditInput('');
                Alert.alert('Retired Hurt', `${strikerName} retired hurt (no wicket added). Enter incoming batter.`);
              }}
            >
              <Text style={[styles.swapStrikeText, { color: '#334155' }]}>Retire</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.swapStrikeBtn, { backgroundColor: '#FEF3C7' }]}
              onPress={() => {
                const target = runs + 1;
                setTargetRuns(target);
                setRuns(0);
                setWickets(0);
                setBalls(0);
                setRecentOverBalls([]);
                setPlayerEditTarget('striker');
                setPlayerEditInput('');
                Alert.alert('2nd Innings Started', `Target set to ${target} runs. Select opening Striker.`);
              }}
            >
              <Text style={[styles.swapStrikeText, { color: '#92400E' }]}>2nd Inn</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.swapStrikeBtn, { backgroundColor: '#EDE9FE' }]}
              onPress={() => {
                setTargetRuns(null);
                setRuns(0);
                setWickets(0);
                setBalls(0);
                setRecentOverBalls([]);
                setBowlerBallsMap({});
                Alert.alert('⚡ Super Over Started', '1-over tie-breaker active! Score 6 legal deliveries.');
              }}
            >
              <Text style={[styles.swapStrikeText, { color: '#5B21B6' }]}>Super 1</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.swapStrikeBtn, { backgroundColor: '#E0F2FE' }]}
              onPress={() => {
                setRuns((r) => r + 5);
                showToast('+5 Penalty Runs awarded!');
              }}
            >
              <Text style={[styles.swapStrikeText, { color: '#0369A1' }]}>+5 Pen</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.swapStrikeBtn, { backgroundColor: '#F1F5F9' }]}
              onPress={() => showToast('Ball wiped / replaced recorded')}
            >
              <Text style={[styles.swapStrikeText, { color: '#334155' }]}>New Ball</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.swapStrikeBtn, { backgroundColor: '#F1F5F9' }]}
              onPress={() => {
                setPlayerEditTarget('striker');
                setPlayerEditInput('');
                Alert.alert('Retired Hurt', `${strikerName} retired hurt (no wicket added). Enter incoming batter.`);
              }}
            >
              <Text style={[styles.swapStrikeText, { color: '#334155' }]}>Retire</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.swapStrikeBtn, { backgroundColor: '#FEF3C7' }]}
              onPress={() => {
                if (disputeSeconds > 0) {
                  setDisputeSeconds(0);
                } else {
                  setDisputeSeconds(600);
                  Alert.alert('⏱️ 10:00 Dispute Cool-Down', 'Play suspended for 10 minutes. Resume if team returns, or tap Walkover if abandoned.');
                }
              }}
            >
              <Text style={[styles.swapStrikeText, { color: '#92400E' }]}>
                {disputeSeconds > 0
                  ? `${Math.floor(disputeSeconds / 60)}:${String(disputeSeconds % 60).padStart(2, '0')}`
                  : 'Pause 10m'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.swapStrikeBtn, { backgroundColor: '#FEE2E2' }]}
              onPress={() => {
                const activeMatch = availableMatches.find((m) => m.id === selectedMatchId);
                const teamA = activeMatch?.teamAName || 'Team A';
                const teamB = activeMatch?.teamBName || 'Team B';
                Alert.alert(
                  '⚠️ Match Walkover / Dispute Abandon',
                  'If a team walked off or abandoned play due to a dispute, select the team that walked off to award a Walkover to the opponent:',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: `${teamA} Walked Off`,
                      onPress: async () => {
                        const margin = `Walkover — ${teamB} awarded win (${teamA} abandoned play)`;
                        await completeMobileMatchInSupabase({ matchId: selectedMatchId, winMargin: margin });
                        Alert.alert('Walkover Recorded', margin);
                      },
                    },
                    {
                      text: `${teamB} Walked Off`,
                      onPress: async () => {
                        const margin = `Walkover — ${teamA} awarded win (${teamB} abandoned play)`;
                        await completeMobileMatchInSupabase({ matchId: selectedMatchId, winMargin: margin });
                        Alert.alert('Walkover Recorded', margin);
                      },
                    },
                  ]
                );
              }}
            >
              <Text style={[styles.swapStrikeText, { color: '#991B1B' }]}>Walkover</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.swapStrikeBtn, { backgroundColor: '#16A36A' }]}
              onPress={async () => {
                let winMargin = `Final Score: ${runs}/${wickets}`;
                if (targetRuns !== null) {
                  if (runs >= targetRuns) {
                    const wkLeft = Math.max(1, 10 - wickets);
                    winMargin = `Chased ${targetRuns} — Won by ${wkLeft} wicket${wkLeft > 1 ? 's' : ''}`;
                  } else if (runs === targetRuns - 1) {
                    winMargin = `Match Tied at ${runs}/${wickets}`;
                  } else {
                    const diff = targetRuns - 1 - runs;
                    winMargin = `Defended ${targetRuns - 1} — Won by ${diff} run${diff > 1 ? 's' : ''}`;
                  }
                }
                const ok = await completeMobileMatchInSupabase({
                  matchId: selectedMatchId,
                  winMargin,
                });
                Alert.alert(
                  ok ? 'Match Completed' : 'Saved Offline',
                  `${winMargin}\n\n${ok ? 'Match result saved!' : 'Saved locally. Will sync when online.'}`,
                  [
                    { text: 'OK' },
                    {
                      text: 'Share Summary',
                      onPress: () =>
                        Share.share({
                          message: `🏏 CricketMitra Final Result\nScore: ${runs}/${wickets} (${oversFormatted} ov)\n${winMargin}`,
                        }).catch(() => {}),
                    },
                  ]
                );
              }}
            >
              <Ionicons name="checkmark-done" size={14} color="#FFFFFF" />
              <Text style={[styles.swapStrikeText, { color: '#FFFFFF' }]}>Finish</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.strikerRow}>
          <View style={styles.strikerBadge}>
            <Text style={styles.strikerBadgeText}>STRIKE *</Text>
          </View>
          <Text style={[styles.playerNameStriker, { flex: 1 }]}>{strikerName}</Text>
          <TouchableOpacity
            onPress={() => {
              setPlayerEditTarget('striker');
              setPlayerEditInput(strikerName);
            }}
            style={{ backgroundColor: '#F1F5F9', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}
          >
            <Text style={{ fontSize: 10, fontWeight: '800', color: '#334155' }}>Change</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.strikerRow}>
          <View style={styles.nonStrikerBadge}>
            <Text style={styles.nonStrikerBadgeText}>NON-STR</Text>
          </View>
          <Text style={[styles.playerNameNonStriker, { flex: 1 }]}>{nonStrikerName}</Text>
          <TouchableOpacity
            onPress={() => {
              setPlayerEditTarget('non_striker');
              setPlayerEditInput(nonStrikerName);
            }}
            style={{ backgroundColor: '#F1F5F9', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}
          >
            <Text style={{ fontSize: 10, fontWeight: '800', color: '#334155' }}>Change</Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.strikerRow, { borderTopWidth: 1, borderTopColor: '#F1F5F9', paddingTop: 6 }]}>
          <View style={styles.bowlerBadge}>
            <Text style={styles.bowlerBadgeText}>BOWLER</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.playerNameBowler}>{bowlerName}</Text>
            <Text style={{ fontSize: 10, color: '#64748B', fontWeight: '700' }}>
              {Math.floor((bowlerBallsMap[bowlerName] || 0) / 6)}.{(bowlerBallsMap[bowlerName] || 0) % 6} ov bowled this spell
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              setPlayerEditTarget('bowler');
              setPlayerEditInput(bowlerName);
            }}
            style={{ backgroundColor: '#FEF3C7', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}
          >
            <Text style={{ fontSize: 10, fontWeight: '800', color: '#92400E' }}>Change</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Last 10 Balls Undo Timeline */}
      <View style={styles.recentOverCard}>
        <Text style={styles.recentOverTitle}>Last {recentOverBalls.length} Balls: </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.overBallsRow}>
            {recentOverBalls.map((b, i) => (
              <TouchableOpacity
                key={i}
                onPress={handleUndo}
                style={[
                  styles.overBall,
                  b === '4' ? styles.ballFour : b === '6' ? styles.ballSix : b === 'W' ? styles.ballWicket : null,
                ]}
              >
                <Text
                  style={[
                    styles.overBallText,
                    b === '4' || b === '6' || b === 'W' ? styles.overBallTextWhite : null,
                  ]}
                >
                  {b}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </View>

      {/* Powerplay & Free Hit Indicators */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8 }}>
        {Math.floor(balls / 6) < 3 && (
          <View style={{ backgroundColor: '#DBEAFE', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 }}>
            <Text style={{ fontSize: 10, fontWeight: '900', color: '#1E40AF' }}>POWERPLAY (Ov 1-3)</Text>
          </View>
        )}
        {freeHitActive && (
          <View style={{ flex: 1, backgroundColor: '#DC2626', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 }}>
            <Text style={{ fontSize: 10, fontWeight: '900', color: '#FFFFFF' }}>🔥 FREE HIT ACTIVE</Text>
          </View>
        )}
      </View>

      {/* Extras Selection Bar */}
      <View style={styles.extrasSection}>
        <Text style={styles.sectionHeading}>Delivery Extras Modifier:</Text>
        <View style={styles.extrasRow}>
          <TouchableOpacity
            onPress={() => setExtraType('none')}
            style={[styles.extraBtn, extraType === 'none' && styles.extraBtnActive]}
          >
            <Text style={[styles.extraBtnText, extraType === 'none' && styles.extraBtnTextActive]}>
              Legal
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setExtraType('wide')}
            style={[styles.extraBtn, extraType === 'wide' && styles.extraBtnActive]}
          >
            <Text style={[styles.extraBtnText, extraType === 'wide' && styles.extraBtnTextActive]}>
              Wide (Wd)
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setExtraType('no_ball')}
            style={[styles.extraBtn, extraType === 'no_ball' && styles.extraBtnActive]}
          >
            <Text style={[styles.extraBtnText, extraType === 'no_ball' && styles.extraBtnTextActive]}>
              No-Ball (Nb)
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setExtraType('bye')}
            style={[styles.extraBtn, extraType === 'bye' && styles.extraBtnActive]}
          >
            <Text style={[styles.extraBtnText, extraType === 'bye' && styles.extraBtnTextActive]}>
              Bye (B)
            </Text>
          </TouchableOpacity>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <TouchableOpacity
            onPress={() => setRuns((r) => r + 5)}
            style={[styles.extraBtn, { backgroundColor: '#FEF3C7', borderColor: '#F4B942' }]}
          >
            <Text style={[styles.extraBtnText, { color: '#92400E' }]}>+5 Penalty</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => Alert.alert('Dead Ball', 'Dead Ball logged (0 runs, 0 balls counted).')}
            style={styles.extraBtn}
          >
            <Text style={styles.extraBtnText}>Dead Ball</Text>
          </TouchableOpacity>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {['Cover', 'Long On', 'Mid-Wicket', 'Fine Leg', 'Point'].map((z) => (
              <TouchableOpacity
                key={z}
                onPress={() => setShotZone(z)}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 8,
                  backgroundColor: shotZone === z ? '#16A36A' : '#FFFFFF',
                  borderWidth: 1,
                  borderColor: shotZone === z ? '#16A36A' : '#CBD5E1',
                }}
              >
                <Text style={{ fontSize: 10, fontWeight: '800', color: shotZone === z ? '#FFFFFF' : '#334155' }}>
                  {z}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </View>

      {/* Main Scoring Keypad (1-Tap Sunlight Contrast) */}
      <View style={styles.keypadSection}>
        <Text style={styles.sectionHeading}>Record Runs for this Delivery:</Text>
        <View style={styles.keypadRow}>
          <TouchableOpacity style={styles.runBtn} onPress={() => recordBall(0)}>
            <Text style={styles.runBtnText}>0</Text>
            <Text style={styles.runSubText}>Dot</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.runBtn} onPress={() => recordBall(1)}>
            <Text style={styles.runBtnText}>1</Text>
            <Text style={styles.runSubText}>Single</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.runBtn} onPress={() => recordBall(2)}>
            <Text style={styles.runBtnText}>2</Text>
            <Text style={styles.runSubText}>Double</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.keypadRow}>
          <TouchableOpacity style={styles.runBtn} onPress={() => recordBall(3)}>
            <Text style={styles.runBtnText}>3</Text>
            <Text style={styles.runSubText}>Three</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.runBtn, styles.fourBtn]}
            onPress={() => recordBall(4)}
          >
            <Text style={[styles.runBtnText, styles.whiteText]}>4</Text>
            <Text style={[styles.runSubText, styles.whiteText]}>FOUR</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.runBtn, styles.sixBtn]}
            onPress={() => recordBall(6)}
          >
            <Text style={[styles.runBtnText, styles.whiteText]}>6</Text>
            <Text style={[styles.runSubText, styles.whiteText]}>SIX</Text>
          </TouchableOpacity>
        </View>

        {/* Wicket & Action Buttons */}
        <View style={styles.keypadRow}>
          <TouchableOpacity
            style={[styles.runBtn, styles.wicketBtn]}
            onPress={() => setShowWicketModal(true)}
          >
            <Text style={[styles.runBtnText, styles.whiteText]}>WICKET</Text>
            <Text style={[styles.runSubText, styles.whiteText]}>Out</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.runBtn, styles.undoBtn]}
            onPress={handleUndo}
          >
            <Ionicons name="arrow-undo" size={20} color="#1E293B" />
            <Text style={[styles.runSubText, { color: '#334155' }]}>Undo Ball</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Sync Footer & Offline JSON Backup */}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
        <TouchableOpacity style={[styles.syncFooterBtn, { flex: 1 }]} onPress={handleSyncNow}>
          <Ionicons name="cloud-upload" size={18} color="#FFFFFF" />
          <Text style={styles.syncFooterText}>
            {pendingSync > 0
              ? `Sync ${pendingSync} Offline`
              : 'All Synced'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.syncFooterBtn, { backgroundColor: '#102D24', paddingHorizontal: 14 }]}
          onPress={() => {
            const payload = JSON.stringify({
              exportedAt: new Date().toISOString(),
              matchId: selectedMatchId,
              runs,
              wickets,
              overs: `${Math.floor(balls / 6)}.${balls % 6}`,
              recentOverBalls,
              fowList,
            });
            Share.share({ message: `CricketMitra Match Backup JSON:\n${payload}` });
          }}
        >
          <Ionicons name="download-outline" size={18} color="#F4B942" />
          <Text style={styles.syncFooterText}>Backup</Text>
        </TouchableOpacity>
      </View>

      <View style={{ height: 30 }} />

      {/* Rain DLS Target Calculator Modal */}
      <Modal
        visible={showDlsModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowDlsModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>🌧️ Rain DLS Revised Target</Text>
              <TouchableOpacity onPress={() => setShowDlsModal(false)}>
                <Ionicons name="close" size={24} color="#1E293B" />
              </TouchableOpacity>
            </View>
            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: '#334155' }}>1st Innings Runs</Text>
              <TextInput
                value={dlsFirstInnRuns}
                onChangeText={setDlsFirstInnRuns}
                keyboardType="number-pad"
                style={{ borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 8, color: '#0F172A' }}
              />
              <Text style={{ fontSize: 11, fontWeight: '800', color: '#334155' }}>Scheduled Overs</Text>
              <TextInput
                value={dlsSchedOvers}
                onChangeText={setDlsSchedOvers}
                keyboardType="number-pad"
                style={{ borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 8, color: '#0F172A' }}
              />
              <Text style={{ fontSize: 11, fontWeight: '800', color: '#334155' }}>Revised Overs</Text>
              <TextInput
                value={dlsRevOvers}
                onChangeText={setDlsRevOvers}
                keyboardType="number-pad"
                style={{ borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 8, color: '#0F172A' }}
              />
              <Text style={{ fontSize: 11, fontWeight: '800', color: '#334155' }}>Wickets Lost (2nd Innings)</Text>
              <TextInput
                value={dlsWicketsLost}
                onChangeText={setDlsWicketsLost}
                keyboardType="number-pad"
                style={{ borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 8, color: '#0F172A' }}
              />
              {(() => {
                const res = calculateDlsTarget({
                  firstInningsRuns: parseInt(dlsFirstInnRuns, 10) || 100,
                  scheduledOvers: parseInt(dlsSchedOvers, 10) || 10,
                  revisedOvers: parseInt(dlsRevOvers, 10) || 8,
                  wicketsLost: parseInt(dlsWicketsLost, 10) || 0,
                });
                return (
                  <View style={{ backgroundColor: '#EFF6FF', borderRadius: 10, padding: 12, marginTop: 4 }}>
                    <Text style={{ fontSize: 13, fontWeight: '900', color: '#1E3A8A' }}>{res.summary}</Text>
                    <TouchableOpacity
                      onPress={() => {
                        setTargetRuns(res.revisedTarget);
                        setShowDlsModal(false);
                        showToast(`DLS Target set to ${res.revisedTarget}!`);
                      }}
                      style={{ backgroundColor: '#1D4ED8', borderRadius: 8, paddingVertical: 10, alignItems: 'center', marginTop: 8 }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>
                        Apply Revised Target ({res.revisedTarget})
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })()}
            </View>
          </View>
        </View>
      </Modal>

      {/* Wicket Dismissal Modal */}
      <Modal
        visible={showWicketModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowWicketModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Dismissal Type</Text>
              <TouchableOpacity onPress={() => setShowWicketModal(false)}>
                <Ionicons name="close" size={24} color="#1E293B" />
              </TouchableOpacity>
            </View>

            <TextInput
              value={wicketFielderName}
              onChangeText={setWicketFielderName}
              placeholder="Fielder / Keeper Name (for Caught, Stumped, Run Out)"
              placeholderTextColor="#94A3B8"
              style={{ borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, marginBottom: 8, color: '#0F172A' }}
            />
            <TextInput
              value={incomingBatterName}
              onChangeText={setIncomingBatterName}
              placeholder="Next Incoming Batter (New Striker)"
              placeholderTextColor="#94A3B8"
              style={{ borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, marginBottom: 8, color: '#0F172A' }}
            />

            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: '#475569' }}>Extra on Wicket:</Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {(['none', 'wide', 'no_ball'] as const).map((ex) => (
                  <TouchableOpacity
                    key={ex}
                    onPress={() => setWicketExtra(ex)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 8,
                      backgroundColor: wicketExtra === ex ? '#D97706' : '#F1F5F9',
                    }}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '900', color: wicketExtra === ex ? '#FFFFFF' : '#334155' }}>
                      {ex === 'none' ? 'Legal' : ex === 'wide' ? 'Wide' : 'No Ball'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.wicketGrid}>
              {[
                'Bowled',
                'Caught',
                'Caught (Sub)',
                'Run Out',
                'Run Out (Sub)',
                'LBW',
                'Stumped',
                'Hit Wicket',
              ].map((wType) => (
                <TouchableOpacity
                  key={wType}
                  style={styles.wicketTypeBtn}
                  onPress={() => {
                    const fielder = wicketFielderName.trim();
                    const detail = fielder && ['Caught', 'Run Out', 'Stumped'].includes(wType)
                      ? `${wType} (${fielder})`
                      : wType;
                    const nextBat = incomingBatterName.trim();
                    const extraRunsOnWicket = wicketExtra !== 'none' ? 1 : 0;
                    setShowWicketModal(false);
                    setWicketFielderName('');
                    setIncomingBatterName('');
                    setWicketExtra('none');
                    if (extraRunsOnWicket > 0) {
                      setRuns((prev) => prev + 1);
                      Alert.alert('Wicket + Extra Recorded', `${detail} + 1 Extra.${nextBat ? `\nNew Striker: ${nextBat}` : ''}`);
                    } else {
                      recordBall(0, true, detail);
                      Alert.alert('Wicket Recorded', `Striker was dismissed via ${detail}.${nextBat ? `\nNew Striker: ${nextBat}` : ''}`);
                    }
                    if (nextBat) {
                      setStrikerName(`${nextBat} (0*)`);
                    }
                  }}
                >
                  <Text style={styles.wicketTypeText}>{wType}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={[styles.wicketTypeBtn, { backgroundColor: '#FEF3C7', borderColor: '#F4B942' }]}
                onPress={() => {
                  const nextBat = incomingBatterName.trim() || 'New Batter';
                  setShowWicketModal(false);
                  setWicketFielderName('');
                  setIncomingBatterName('');
                  setStrikerName(`${nextBat} (0*)`);
                  Alert.alert('Retired Hurt', `No wicket added. New Striker: ${nextBat}`);
                }}
              >
                <Text style={[styles.wicketTypeText, { color: '#92400E' }]}>Retired Hurt</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Player Change Modal (Striker / Non-Striker / Bowler) */}
      <Modal
        visible={!!playerEditTarget}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setPlayerEditTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Select {playerEditTarget === 'striker' ? 'Striker' : playerEditTarget === 'non_striker' ? 'Non-Striker' : 'Bowler'}
              </Text>
              <TouchableOpacity onPress={() => setPlayerEditTarget(null)}>
                <Ionicons name="close" size={24} color="#1E293B" />
              </TouchableOpacity>
            </View>
            <TextInput
              value={playerEditInput}
              onChangeText={setPlayerEditInput}
              placeholder="Enter player name"
              style={{ borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, marginBottom: 14, color: '#0F172A' }}
            />
            <TouchableOpacity
              onPress={() => {
                const clean = playerEditInput.trim();
                if (!clean) return;
                if (playerEditTarget === 'striker') setStrikerName(clean);
                else if (playerEditTarget === 'non_striker') setNonStrikerName(clean);
                else if (playerEditTarget === 'bowler') setBowlerName(clean);
                setPlayerEditTarget(null);
              }}
              style={{ backgroundColor: '#16A36A', borderRadius: 12, paddingVertical: 12, alignItems: 'center' }}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 14 }}>Save Player</Text>
            </TouchableOpacity>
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
    padding: 14,
  },
  gateContainer: {
    flex: 1,
    backgroundColor: '#F4F7F5',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  gateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 3,
  },
  lockIconContainer: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FEE2E2',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  gateTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#102D24',
    textAlign: 'center',
    marginBottom: 8,
  },
  gateDesc: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  gateCurrentRoleBox: {
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    width: '100%',
    marginBottom: 18,
    alignItems: 'center',
  },
  gateCurrentRoleLabel: {
    fontSize: 10,
    color: '#94A3B8',
    fontWeight: 'bold',
  },
  gateCurrentRoleVal: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#1E293B',
    marginTop: 2,
  },
  gateSwitchBtn: {
    backgroundColor: '#16A36A',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  gateSwitchBtnText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 12,
  },
  scoreBanner: {
    backgroundColor: '#102D24',
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 2,
    borderColor: '#F4B942',
    elevation: 3,
  },
  bannerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  bannerTournament: {
    color: '#F4B942',
    fontSize: 11,
    fontWeight: 'bold',
  },
  bannerTeams: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
    marginTop: 2,
  },
  syncBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  syncText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    marginVertical: 4,
  },
  bigScore: {
    fontSize: 38,
    fontWeight: '900',
    color: '#F4B942',
  },
  oversText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#A7D4C3',
  },
  equationRow: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    paddingTop: 8,
    marginTop: 4,
  },
  equationText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  creaseControlCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
    elevation: 1,
  },
  creaseHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  creaseCardTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  swapStrikeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  swapStrikeText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#92400E',
  },
  strikerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  strikerBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  strikerBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#92400E',
  },
  playerNameStriker: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#102D24',
  },
  nonStrikerBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  nonStrikerBadgeText: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#64748B',
  },
  playerNameNonStriker: {
    fontSize: 13,
    color: '#475569',
  },
  bowlerBadge: {
    backgroundColor: '#EDE9FE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  bowlerBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#7C3AED',
  },
  playerNameBowler: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#7C3AED',
  },
  recentOverCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  recentOverTitle: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#64748B',
  },
  overBallsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  overBall: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  ballFour: {
    backgroundColor: '#3B82F6',
  },
  ballSix: {
    backgroundColor: '#8B5CF6',
  },
  ballWicket: {
    backgroundColor: '#EF4444',
  },
  overBallText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  overBallTextWhite: {
    color: '#FFFFFF',
  },
  extrasSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#64748B',
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  extrasRow: {
    flexDirection: 'row',
    gap: 6,
  },
  extraBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  extraBtnActive: {
    backgroundColor: '#102D24',
    borderColor: '#102D24',
  },
  extraBtnText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#475569',
  },
  extraBtnTextActive: {
    color: '#F4B942',
  },
  keypadSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  keypadRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  runBtn: {
    flex: 1,
    minHeight: 60,
    backgroundColor: '#16A36A',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderBottomWidth: 4,
    borderColor: '#15803D',
    elevation: 3,
  },
  fourBtn: {
    backgroundColor: '#0D9488',
    borderColor: '#0F766E',
  },
  sixBtn: {
    backgroundColor: '#D97706',
    borderColor: '#B45309',
  },
  wicketBtn: {
    flex: 2,
    backgroundColor: '#DC2626',
    borderColor: '#991B1B',
  },
  undoBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  runBtnText: {
    fontSize: 22,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  runSubText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#D1FAE5',
    marginTop: 2,
  },
  whiteText: {
    color: '#FFFFFF',
  },
  syncFooterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#102D24',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
    elevation: 2,
  },
  syncFooterText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 12,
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
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#102D24',
  },
  wicketGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  wicketTypeBtn: {
    width: '48%',
    backgroundColor: '#FEE2E2',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  wicketTypeText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#DC2626',
  },
});
