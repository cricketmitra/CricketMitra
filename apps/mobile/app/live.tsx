import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  Linking,
  Alert,
  Share,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  extractYouTubeVideoId,
  computeInningsChartSeries,
  computeRunDistribution,
  computeWagonWheelZones,
  generateBallCommentary,
} from '@cricketmitra/shared';
import {
  fetchMobileLiveMatchesWithSnapshots,
  fetchMobileMatchStreamUrl,
  saveMobileMatchStreamUrl,
  MobileLiveMatchItem,
} from '../lib/supabaseMobile';

export default function MobileLiveScreen() {
  const [showFullScorecard, setShowFullScorecard] = useState(false);
  const [activeScorecardTab, setActiveScorecardTab] = useState<'inn1' | 'inn2'>('inn2');
  const [matchCenterTab, setMatchCenterTab] = useState<'scorecard' | 'commentary' | 'graphs' | 'squads'>('scorecard');
  const [ytInput, setYtInput] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [ytVideoId, setYtVideoId] = useState<string | null>(null);
  const [showYtEditor, setShowYtEditor] = useState(false);
  const [liveMatches, setLiveMatches] = useState<MobileLiveMatchItem[]>([]);

  const loadLive = () => {
    fetchMobileLiveMatchesWithSnapshots().then(async (items) => {
      setLiveMatches(items);
      if (items.length > 0) {
        const primary = items.find((m) => m.status === 'in_progress') || items[0];
        if (primary?.id) {
          const stream = await fetchMobileMatchStreamUrl(primary.id);
          if (stream) {
            const vid = extractYouTubeVideoId(stream);
            if (vid) setYtVideoId(vid);
          }
        }
      }
    });
  };

  useEffect(() => {
    loadLive();
    const interval = setInterval(loadLive, 8000);
    const socket = new WebSocket(
      `wss://lhecaldvnvlxaffjfcnh.supabase.co/realtime/v1/websocket?apikey=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxoZWNhbGR2bnZseGFmZmpmY25oIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQyMTM2OTIsImV4cCI6MjEwOTc4OTY5Mn0.7HrLpORdFABucWnFnXY99VXDTkgO9jmxPAR9nmfZhZ4&vsn=1.0.0`
    );
    socket.onopen = () => {
      socket.send(JSON.stringify({
        topic: 'realtime:public:match-live',
        event: 'phx_join',
        payload: {
          config: {
            postgres_changes: [
              { event: '*', schema: 'public', table: 'matches' },
              { event: '*', schema: 'public', table: 'match_score_snapshots' },
            ],
          },
        },
        ref: 'match-live',
      }));
    };
    socket.onmessage = (message) => {
      try {
        const parsed = JSON.parse(String(message.data));
        if (parsed.event === 'postgres_changes') loadLive();
      } catch {}
    };
    return () => {
      clearInterval(interval);
      socket.close();
    };
  }, []);

  const primaryLive = liveMatches.find((m) => m.status === 'in_progress') || liveMatches[0];

  const matchData = primaryLive
    ? {
        title: `${primaryLive.roundName} (${primaryLive.matchType})`,
        venue: primaryLive.venue,
        team1: {
          name: primaryLive.teamAName,
          score:
            primaryLive.battingTeamName === primaryLive.teamAName
              ? `${primaryLive.runs}/${primaryLive.wickets}`
              : '0/0',
          overs:
            primaryLive.battingTeamName === primaryLive.teamAName
              ? primaryLive.oversFormatted
              : '0.0',
          isBatting: primaryLive.battingTeamName === primaryLive.teamAName,
        },
        team2: {
          name: primaryLive.teamBName,
          score:
            primaryLive.battingTeamName === primaryLive.teamBName
              ? `${primaryLive.runs}/${primaryLive.wickets}`
              : '0/0',
          overs:
            primaryLive.battingTeamName === primaryLive.teamBName
              ? primaryLive.oversFormatted
              : '0.0',
          isBatting: primaryLive.battingTeamName === primaryLive.teamBName,
        },
        equation: `CRR: ${primaryLive.crr} • ${primaryLive.overs} Overs Match`,
        striker: { name: 'Striker', runs: 0, balls: 0, fours: 0, sixes: 0, sr: '0.0' },
        nonStriker: { name: 'Non-Striker', runs: 0, balls: 0, fours: 0, sixes: 0, sr: '0.0' },
        bowler: { name: 'Current Bowler', overs: primaryLive.oversFormatted, maidens: 0, runs: primaryLive.runs, wickets: primaryLive.wickets, econ: String(primaryLive.crr) },
        recentOver: primaryLive.recentBalls.length > 0 ? primaryLive.recentBalls : ['0'],
        currentPartnerShip: 'Live Sync Active',
      }
    : {
    title: 'No Live Match Right Now',
    venue: 'CricketMitra Match Center',
    team1: {
      name: 'Team A',
      score: '0/0',
      overs: '0.0',
    },
    team2: {
      name: 'Team B',
      score: '0/0',
      overs: '0.0',
      isBatting: false,
    },
    equation: 'Live scores will appear here as soon as a match begins.',
    striker: { name: 'Striker', runs: 0, balls: 0, fours: 0, sixes: 0, sr: '0.0' },
    nonStriker: { name: 'Non-Striker', runs: 0, balls: 0, fours: 0, sixes: 0, sr: '0.0' },
    bowler: { name: 'Bowler', overs: '0.0', maidens: 0, runs: 0, wickets: 0, econ: '0.0' },
    recentOver: [] as string[],
    currentPartnerShip: 'Waiting for match start',
  };

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
      stickyHeaderIndices={[0]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            fetchMobileLiveMatchesWithSnapshots()
              .then(setLiveMatches)
              .finally(() => setRefreshing(false));
          }}
          colors={['#16A36A']}
        />
      }
    >
      {/* Floating Sticky Scorebug */}
      <View style={{ backgroundColor: '#102D24', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, marginBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#16A36A' }}>
        <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>
          ● {matchData.team1.isBatting ? matchData.team1.name : matchData.team2.name}{' '}
          {matchData.team1.isBatting ? matchData.team1.score : matchData.team2.score}
          ({matchData.team1.isBatting ? matchData.team1.overs : matchData.team2.overs})
        </Text>
        <Text style={{ color: '#F4B942', fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
          {primaryLive ? `CRR ${primaryLive.crr}` : 'LIVE'}
        </Text>
      </View>

      <Text style={styles.heading}>Live &amp; Today&apos;s Matches</Text>
      <Text style={styles.subheading}>
        Grassroots live scorecards with ball-by-ball updates from ground scorers.
      </Text>

      {/* YouTube Live Stream + International Broadcast Ticker */}
      <View style={styles.broadcastCard}>
        <View style={styles.broadcastTopBar}>
          <View style={styles.ytBadge}>
            <Ionicons name="logo-youtube" size={14} color="#FFFFFF" />
            <Text style={styles.ytBadgeText}>YOUTUBE LIVE + TV TICKER</Text>
          </View>
          <TouchableOpacity
            style={styles.connectStreamBtn}
            onPress={() => setShowYtEditor((v) => !v)}
          >
            <Text style={styles.connectStreamText}>
              {ytVideoId ? 'Change Stream' : 'Connect YouTube'}
            </Text>
          </TouchableOpacity>
        </View>

        {showYtEditor && (
          <View style={styles.ytInputRow}>
            <TextInput
              style={styles.ytInput}
              placeholder="Paste YouTube Live URL (youtu.be/... or youtube.com/live/...)"
              placeholderTextColor="#94A3B8"
              value={ytInput}
              onChangeText={setYtInput}
              autoCapitalize="none"
            />
            <TouchableOpacity
              style={styles.ytSaveBtn}
              onPress={async () => {
                const id = extractYouTubeVideoId(ytInput);
                if (!id) {
                  Alert.alert('Invalid Link', 'Please enter a valid YouTube Live URL.');
                  return;
                }
                setYtVideoId(id);
                setShowYtEditor(false);
                if (primaryLive?.id) {
                  await saveMobileMatchStreamUrl(primaryLive.id, ytInput);
                }
              }}
            >
              <Text style={styles.ytSaveText}>Connect</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.videoFrame}>
          <Ionicons name="play-circle" size={44} color="#F4B942" />
          <Text style={styles.videoTitle}>
            {ytVideoId
              ? 'YouTube Live Stream Connected!'
              : 'Organizer YouTube Live Stream'}
          </Text>
          <Text style={styles.videoSub}>
            {ytVideoId
              ? `Stream ID: ${ytVideoId} • Live TV scorebug active below`
              : 'Tournament organizers can connect their YouTube Live stream link.'}
          </Text>
          {ytVideoId && (
            <TouchableOpacity
              style={styles.watchYtBtn}
              onPress={() =>
                Linking.openURL(`https://www.youtube.com/watch?v=${ytVideoId}`)
              }
            >
              <Ionicons name="open-outline" size={14} color="#102D24" />
              <Text style={styles.watchYtText}>Watch Live Video</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* International TV-Style Scorebug Ticker */}
        <View style={styles.tvTicker}>
          <View style={styles.tvTickerTop}>
            <View>
              <Text style={styles.tvTeam}>{matchData.team2.name}</Text>
              <Text style={styles.tvScore}>
                {matchData.team2.score}{' '}
                <Text style={styles.tvOvers}>({matchData.team2.overs}/20)</Text>
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.tvBat}>
                ★ {matchData.striker.name} {matchData.striker.runs}({matchData.striker.balls})
              </Text>
              <Text style={styles.tvBatSub}>
                {matchData.nonStriker.name} {matchData.nonStriker.runs}({matchData.nonStriker.balls})
              </Text>
            </View>
          </View>
          <View style={styles.tvTickerBottom}>
            <Text style={styles.tvBowl}>
              🎳 {matchData.bowler.name} {matchData.bowler.wickets}-{matchData.bowler.runs} ({matchData.bowler.overs})
            </Text>
            <Text style={styles.tvEq}>CRR {primaryLive ? primaryLive.crr : '0.00'}</Text>
          </View>
        </View>

        {/* Live Win Probability Bar */}
        {(() => {
          const crrVal = primaryLive ? Number(primaryLive.crr) || 7.5 : 9.6;
          const wicketsVal = primaryLive ? primaryLive.wickets : 3;
          const batWinPct = Math.min(92, Math.max(8, Math.round(52 + (crrVal - 7.5) * 4 - wicketsVal * 3.5)));
          const bowlWinPct = 100 - batWinPct;
          return (
            <View style={{ backgroundColor: '#F4F7F5', borderRadius: 12, padding: 10, marginTop: 10, borderWidth: 1, borderColor: '#E2E8F0' }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <Text style={{ fontSize: 11, fontWeight: '900', color: '#16A36A' }}>
                  {matchData.team2.name} {batWinPct}%
                </Text>
                <Text style={{ fontSize: 10, fontWeight: '800', color: '#64748B' }}>WIN PROBABILITY</Text>
                <Text style={{ fontSize: 11, fontWeight: '900', color: '#102D24' }}>
                  {bowlWinPct}% {matchData.team1.name}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', height: 8, borderRadius: 999, overflow: 'hidden', backgroundColor: '#CBD5E1' }}>
                <View style={{ width: `${batWinPct}%`, backgroundColor: '#16A36A' }} />
                <View style={{ width: `${bowlWinPct}%`, backgroundColor: '#102D24' }} />
              </View>
            </View>
          );
        })()}
      </View>

      {/* Main Live Match Card */}
      <View style={styles.matchCard}>
        <View style={styles.matchHeader}>
          <View style={styles.liveIndicator}>
            <View style={styles.redDot} />
            <Text style={styles.liveLabel}>LIVE INNINGS 2</Text>
          </View>
          <Text style={styles.tournamentName}>{matchData.title}</Text>
        </View>

        <Text style={styles.venueText}>📍 {matchData.venue}</Text>

        <View style={styles.teamScoreBlock}>
          <View style={styles.teamLine}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#102D24', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#F4B942', fontSize: 9, fontWeight: '900' }}>
                  {matchData.team1.name.split(/\s+/).map((w) => w[0] || '').join('').slice(0, 3).toUpperCase()}
                </Text>
              </View>
              <Text style={styles.teamName}>{matchData.team1.name}</Text>
            </View>
            <Text style={styles.teamRuns}>
              {matchData.team1.score} ({matchData.team1.overs})
            </Text>
          </View>
          <View style={[styles.teamLine, styles.activeTeamLine]}>
            <View style={styles.activeTeamTitleRow}>
              <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#16A36A', alignItems: 'center', justifyContent: 'center', marginRight: 6 }}>
                <Text style={{ color: '#FFFFFF', fontSize: 9, fontWeight: '900' }}>
                  {matchData.team2.name.split(/\s+/).map((w) => w[0] || '').join('').slice(0, 3).toUpperCase()}
                </Text>
              </View>
              <Text style={styles.activeTeamName}>{matchData.team2.name}</Text>
              <Text style={styles.battingIndicatorBadge}>🏏 Batting</Text>
            </View>
            <Text style={styles.activeScore}>
              {matchData.team2.score} ({matchData.team2.overs})
            </Text>
          </View>
        </View>

        <View style={styles.equationBox}>
          <Text style={styles.equationText}>{matchData.equation}</Text>
          <Text style={styles.partnershipText}>
            Partnership: {matchData.currentPartnerShip}
          </Text>
        </View>

        {/* Live Batsmen On Crease */}
        <View style={styles.creaseBox}>
          <View style={styles.creaseHeader}>
            <Text style={styles.creaseHeaderTitle}>Batters on Crease</Text>
            <Text style={styles.creaseHeaderSub}>R (B) 4s 6s SR</Text>
          </View>

          {/* Striker */}
          <View style={styles.batterRow}>
            <View style={styles.batterNameCol}>
              <Text style={styles.batterNameBold}>{matchData.striker.name} *</Text>
              <Text style={styles.strikerLabel}>On Strike</Text>
            </View>
            <Text style={styles.batterStats}>
              {matchData.striker.runs} ({matchData.striker.balls}) {matchData.striker.fours} {matchData.striker.sixes} {matchData.striker.sr}
            </Text>
          </View>

          {/* Non-Striker */}
          <View style={styles.batterRow}>
            <View style={styles.batterNameCol}>
              <Text style={styles.batterName}>{matchData.nonStriker.name}</Text>
              <Text style={styles.nonStrikerLabel}>Non-Striker</Text>
            </View>
            <Text style={styles.batterStats}>
              {matchData.nonStriker.runs} ({matchData.nonStriker.balls}) {matchData.nonStriker.fours} {matchData.nonStriker.sixes} {matchData.nonStriker.sr}
            </Text>
          </View>
        </View>

        {/* Current Bowler Spell */}
        <View style={styles.bowlerBox}>
          <View style={styles.bowlerHeader}>
            <Text style={styles.creaseHeaderTitle}>Current Bowler</Text>
            <Text style={styles.creaseHeaderSub}>O M R W Econ</Text>
          </View>
          <View style={styles.bowlerRow}>
            <Text style={styles.bowlerName}>{matchData.bowler.name}</Text>
            <Text style={styles.bowlerStats}>
              {matchData.bowler.overs} {matchData.bowler.maidens} {matchData.bowler.runs} {matchData.bowler.wickets} {matchData.bowler.econ}
            </Text>
          </View>
        </View>

        {/* This Over Deliveries */}
        <View style={styles.recentOverRow}>
          <Text style={styles.recentTitle}>This Over: </Text>
          <View style={styles.ballList}>
            {matchData.recentOver.map((b, i) => (
              <View
                key={i}
                style={[
                  styles.ball,
                  b === '4' ? styles.ballFour : b === 'W' ? styles.ballWicket : null,
                ]}
              >
                <Text
                  style={[
                    styles.ballTxt,
                    b === '4' || b === 'W' ? styles.ballTxtWhite : null,
                  ]}
                >
                  {b}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Full Scorecard & Share Row */}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity
            style={[styles.scorecardBtn, { flex: 1 }]}
            onPress={() => setShowFullScorecard(true)}
          >
            <Ionicons name="document-text-outline" size={16} color="#102D24" />
            <Text style={styles.scorecardBtnText}>Full Match Center</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.scorecardBtn, { backgroundColor: '#16A36A', paddingHorizontal: 14 }]}
            onPress={() => {
              Share.share({
                message: `🏏 *${matchData.team1.name} vs ${matchData.team2.name}*\n${matchData.team2.name}: ${matchData.team2.score} (${matchData.team2.overs} ov)\n★ ${matchData.striker.name} ${matchData.striker.runs}(${matchData.striker.balls}) | ${matchData.nonStriker.name} ${matchData.nonStriker.runs}(${matchData.nonStriker.balls})\n🎳 ${matchData.bowler.name} ${matchData.bowler.wickets}-${matchData.bowler.runs} (${matchData.bowler.overs})\n${matchData.equation}\nVenue: ${matchData.venue}\nLive on CricketMitra!`,
              }).catch(() => {});
            }}
          >
            <Ionicons name="share-social-outline" size={16} color="#FFFFFF" />
            <Text style={[styles.scorecardBtnText, { color: '#FFFFFF' }]}>Share</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Upcoming Matches Placeholder removed when 0 scheduled */}

      {/* Full Scorecard Modal */}
      <Modal
        visible={showFullScorecard}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowFullScorecard(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Detailed Match Scorecard</Text>
                <Text style={styles.modalSub}>{matchData.title}</Text>
              </View>
              <TouchableOpacity onPress={() => setShowFullScorecard(false)}>
                <Ionicons name="close" size={24} color="#1E293B" />
              </TouchableOpacity>
            </View>

            {/* CricHeroes 4-Tab Match Center Bar */}
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
              {(
                [
                  { id: 'scorecard', label: 'Scorecard' },
                  { id: 'commentary', label: 'Commentary' },
                  { id: 'graphs', label: 'Graphs' },
                  { id: 'squads', label: 'XI & MVP' },
                ] as const
              ).map((tab) => (
                <TouchableOpacity
                  key={tab.id}
                  onPress={() => setMatchCenterTab(tab.id)}
                  style={{
                    flex: 1,
                    paddingVertical: 7,
                    borderRadius: 10,
                    backgroundColor: matchCenterTab === tab.id ? '#102D24' : '#F1F5F9',
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: matchCenterTab === tab.id ? '#F4B942' : '#475569' }}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {matchCenterTab === 'scorecard' && (
            <View style={styles.inningsTabRow}>
              <TouchableOpacity
                style={[
                  styles.inningsTab,
                  activeScorecardTab === 'inn1' && styles.inningsTabActive,
                ]}
                onPress={() => setActiveScorecardTab('inn1')}
              >
                <Text
                  style={[
                    styles.inningsTabText,
                    activeScorecardTab === 'inn1' && styles.inningsTabTextActive,
                  ]}
                >
                  1st Inn: Mahagama (164/7)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.inningsTab,
                  activeScorecardTab === 'inn2' && styles.inningsTabActive,
                ]}
                onPress={() => setActiveScorecardTab('inn2')}
              >
                <Text
                  style={[
                    styles.inningsTabText,
                    activeScorecardTab === 'inn2' && styles.inningsTabTextActive,
                  ]}
                >
                  2nd Inn: Sarotiya (118/3)
                </Text>
              </TouchableOpacity>
            </View>
            )}

            <ScrollView style={styles.modalScroll}>
              {matchCenterTab === 'commentary' && (
                <View style={{ gap: 8 }}>
                  <Text style={styles.tableHead}>Ball-by-Ball Commentary</Text>
                  {[
                    { overBall: '12.2', runs: 1, wicket: false, batter: 'Aman Kumar', bowler: 'Rahul Ansari', zone: 'Long On' },
                    { overBall: '12.1', runs: 4, wicket: false, batter: 'Aman Kumar', bowler: 'Rahul Ansari', zone: 'Deep Cover' },
                    { overBall: '11.6', runs: 0, wicket: true, batter: 'Ramesh Yadav', bowler: 'Rahul Ansari', zone: 'Straight' },
                    { overBall: '11.5', runs: 6, wicket: false, batter: 'Vicky Singh', bowler: 'Rahul Ansari', zone: 'Deep Mid-Wicket' },
                    { overBall: '11.4', runs: 2, wicket: false, batter: 'Vicky Singh', bowler: 'Rahul Ansari', zone: 'Fine Leg' },
                  ].map((item, idx) => (
                    <View key={idx} style={{ padding: 10, borderRadius: 12, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' }}>
                      <Text style={{ fontSize: 11, fontWeight: '900', color: item.wicket ? '#DC2626' : '#16A36A' }}>
                        Over {item.overBall} • {item.wicket ? 'WICKET' : `${item.runs} Runs`}
                      </Text>
                      <Text style={{ fontSize: 12, color: '#0F172A', marginTop: 2 }}>
                        {generateBallCommentary({
                          overBall: item.overBall,
                          runs: item.runs,
                          isWicket: item.wicket,
                          batterName: item.batter,
                          bowlerName: item.bowler,
                          shotZone: item.zone,
                        })}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {matchCenterTab === 'graphs' && (() => {
                const manhattan = computeInningsChartSeries([8, 12, 6, 15, 9, 14], [0, 1, 0, 0, 1, 0]);
                const dist = computeRunDistribution({
                  dots: 14,
                  ones: 18,
                  twos: 6,
                  threes: 1,
                  fours: 8,
                  sixes: 4,
                  extras: 5,
                });
                const wagon = computeWagonWheelZones([
                  { zone: 'Deep Cover', runs: 16 },
                  { zone: 'Long On', runs: 22 },
                  { zone: 'Deep Mid-Wicket', runs: 18 },
                  { zone: 'Fine Leg', runs: 8 },
                ]).filter((w) => w.runs > 0);
                return (
                  <View style={{ gap: 14 }}>
                    <Text style={styles.tableHead}>Over-by-Over Run Rate Comparison (Team 1 vs Team 2)</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 8, backgroundColor: '#F8FAFC', padding: 12, borderRadius: 12 }}>
                      {manhattan.map((m, idx) => {
                        const inn1Runs = [7, 10, 9, 11, 8, 12][idx] || 8;
                        return (
                          <View key={m.over} style={{ flex: 1, alignItems: 'center' }}>
                            <Text style={{ fontSize: 9, fontWeight: '800', color: '#102D24', marginBottom: 2 }}>
                              {inn1Runs}/{m.runs}
                            </Text>
                            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
                              <View style={{ width: 9, height: Math.max(8, inn1Runs * 5), backgroundColor: '#94A3B8', borderRadius: 4 }} />
                              <View style={{ width: 9, height: Math.max(8, m.runs * 5), backgroundColor: m.wickets > 0 ? '#DC2626' : '#16A36A', borderRadius: 4 }} />
                            </View>
                            <Text style={{ fontSize: 10, color: '#64748B', marginTop: 3 }}>Ov {m.over}</Text>
                          </View>
                        );
                      })}
                    </View>

                    <Text style={styles.tableHead}>Run Distribution &amp; Boundaries</Text>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#F8FAFC', padding: 12, borderRadius: 12 }}>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: '#334155' }}>0s: {dist.dots}</Text>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: '#334155' }}>1s: {dist.ones}</Text>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: '#334155' }}>2s: {dist.twos}</Text>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: '#2563EB' }}>4s: {dist.fours}</Text>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: '#7C3AED' }}>6s: {dist.sixes}</Text>
                    </View>

                    <Text style={styles.tableHead}>Wagon Wheel Zones</Text>
                    {wagon.map((w) => (
                      <View key={w.zone} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>{w.zone}</Text>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: '#16A36A' }}>{w.runs} Runs ({w.percentage}%)</Text>
                      </View>
                    ))}
                  </View>
                );
              })()}

              {matchCenterTab === 'squads' && (
                <View style={{ gap: 10 }}>
                  <Text style={styles.tableHead}>Match MVP Leaderboard</Text>
                  {[
                    { name: 'Aman Kumar (SSK)', pts: 88.5, note: '54* (32) • 1 Catch' },
                    { name: 'Rahul Ansari (MR)', pts: 64.0, note: '1/26 (2.2) • 22 (14)' },
                    { name: 'Vicky Singh (SSK)', pts: 52.0, note: '28* (19) • 1/18' },
                  ].map((mvp, i) => (
                    <View key={mvp.name} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10, borderRadius: 12, backgroundColor: i === 0 ? '#FEF3C7' : '#F8FAFC' }}>
                      <View>
                        <Text style={{ fontSize: 13, fontWeight: '900', color: '#102D24' }}>#{i + 1} {mvp.name}</Text>
                        <Text style={{ fontSize: 11, color: '#475569' }}>{mvp.note}</Text>
                      </View>
                      <Text style={{ fontSize: 13, fontWeight: '900', color: '#B45309' }}>{mvp.pts} pts</Text>
                    </View>
                  ))}

                  <Text style={styles.tableHead}>Playing XI • {matchData.team2.name}</Text>
                  <Text style={{ fontSize: 12, color: '#334155', lineHeight: 20 }}>
                    Aman Kumar (C), Vicky Singh, Rohit Paswan (WK), Imran Khan, Suman Das, Deepak Mandal, Rakesh Soren, Vivek Kumar, Santosh Raj, Rajesh Kumar, Pankaj Yadav
                  </Text>
                </View>
              )}

              {matchCenterTab === 'scorecard' && (activeScorecardTab === 'inn2' ? (
                <View>
                  <Text style={styles.tableHead}>Batting - Sarotiya Super Kings</Text>
                  <View style={styles.tableRowHead}>
                    <Text style={[styles.th, { flex: 3 }]}>Batter</Text>
                    <Text style={[styles.th, { flex: 1, textAlign: 'center' }]}>R</Text>
                    <Text style={[styles.th, { flex: 1, textAlign: 'center' }]}>B</Text>
                    <Text style={[styles.th, { flex: 1, textAlign: 'center' }]}>4s</Text>
                    <Text style={[styles.th, { flex: 1, textAlign: 'center' }]}>6s</Text>
                    <Text style={[styles.th, { flex: 1.5, textAlign: 'right' }]}>SR</Text>
                  </View>

                  <View style={styles.tableRow}>
                    <Text style={[styles.td, { flex: 3, fontWeight: 'bold' }]}>Aman Kumar *</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center', fontWeight: 'bold' }]}>54</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>32</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>5</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>3</Text>
                    <Text style={[styles.td, { flex: 1.5, textAlign: 'right' }]}>168.7</Text>
                  </View>

                  <View style={styles.tableRow}>
                    <Text style={[styles.td, { flex: 3, fontWeight: 'bold' }]}>Vicky Singh</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center', fontWeight: 'bold' }]}>28</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>19</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>3</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>1</Text>
                    <Text style={[styles.td, { flex: 1.5, textAlign: 'right' }]}>147.3</Text>
                  </View>

                  <View style={styles.tableRow}>
                    <Text style={[styles.td, { flex: 3 }]}>Pawan Jha (b Rahul)</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>16</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>12</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>2</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>0</Text>
                    <Text style={[styles.td, { flex: 1.5, textAlign: 'right' }]}>133.3</Text>
                  </View>

                  <View style={styles.tableRow}>
                    <Text style={[styles.td, { flex: 3 }]}>Sonu Yadav (run out)</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>12</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>9</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>1</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>1</Text>
                    <Text style={[styles.td, { flex: 1.5, textAlign: 'right' }]}>133.3</Text>
                  </View>

                  <Text style={[styles.tableHead, { marginTop: 16 }]}>Bowling - Mahagama Royals</Text>
                  <View style={styles.tableRowHead}>
                    <Text style={[styles.th, { flex: 3 }]}>Bowler</Text>
                    <Text style={[styles.th, { flex: 1, textAlign: 'center' }]}>O</Text>
                    <Text style={[styles.th, { flex: 1, textAlign: 'center' }]}>M</Text>
                    <Text style={[styles.th, { flex: 1, textAlign: 'center' }]}>R</Text>
                    <Text style={[styles.th, { flex: 1, textAlign: 'center' }]}>W</Text>
                    <Text style={[styles.th, { flex: 1.5, textAlign: 'right' }]}>Econ</Text>
                  </View>

                  <View style={styles.tableRow}>
                    <Text style={[styles.td, { flex: 3, fontWeight: 'bold' }]}>Rahul Ansari</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>2.2</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>0</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>26</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center', fontWeight: 'bold' }]}>1</Text>
                    <Text style={[styles.td, { flex: 1.5, textAlign: 'right' }]}>11.1</Text>
                  </View>

                  <View style={styles.tableRow}>
                    <Text style={[styles.td, { flex: 3 }]}>Md. Arbaaz</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>3.0</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>0</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>22</Text>
                    <Text style={[styles.td, { flex: 1, textAlign: 'center', fontWeight: 'bold' }]}>1</Text>
                    <Text style={[styles.td, { flex: 1.5, textAlign: 'right' }]}>7.3</Text>
                  </View>
                </View>
              ) : (
                <View>
                  <Text style={styles.tableHead}>Batting - Mahagama Royals (164/7)</Text>
                  <Text style={styles.firstInnSummary}>
                    Prince Tiwari 58 (36), Md. Arbaaz 38 (24) • Best Bowling: Vicky Singh 2/24 (4.0 ov)
                  </Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F7F5',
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
  matchCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
    elevation: 2,
  },
  upcomingCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#F4B942',
  },
  matchHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  venueText: {
    fontSize: 11,
    color: '#64748B',
    marginBottom: 12,
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  redDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  liveLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: '#EF4444',
  },
  tournamentName: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  teamScoreBlock: {
    gap: 6,
    marginBottom: 12,
  },
  teamLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  activeTeamLine: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
  },
  activeTeamTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  teamName: {
    fontSize: 14,
    color: '#475569',
  },
  activeTeamName: {
    fontWeight: 'bold',
    color: '#102D24',
    fontSize: 15,
  },
  battingIndicatorBadge: {
    fontSize: 10,
    backgroundColor: '#DCFCE7',
    color: '#166534',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
    fontWeight: 'bold',
  },
  teamRuns: {
    fontSize: 13,
    color: '#64748B',
  },
  activeScore: {
    fontSize: 20,
    fontWeight: '900',
    color: '#16A36A',
  },
  equationBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  equationText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1E293B',
    textAlign: 'center',
  },
  partnershipText: {
    fontSize: 11,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 2,
  },
  creaseBox: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
    marginBottom: 10,
  },
  creaseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  creaseHeaderTitle: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  creaseHeaderSub: {
    fontSize: 10,
    color: '#94A3B8',
    fontWeight: 'bold',
  },
  batterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 3,
  },
  batterNameCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  batterNameBold: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#102D24',
  },
  batterName: {
    fontSize: 13,
    color: '#334155',
  },
  strikerLabel: {
    fontSize: 9,
    backgroundColor: '#FEF3C7',
    color: '#92400E',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
    fontWeight: 'bold',
  },
  nonStrikerLabel: {
    fontSize: 9,
    backgroundColor: '#F1F5F9',
    color: '#64748B',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  batterStats: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1E293B',
  },
  bowlerBox: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
    marginBottom: 10,
  },
  bowlerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  bowlerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bowlerName: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  bowlerStats: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1E293B',
  },
  recentOverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginBottom: 12,
  },
  recentTitle: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: 'bold',
  },
  ballList: {
    flexDirection: 'row',
    gap: 6,
  },
  ball: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  ballFour: {
    backgroundColor: '#3B82F6',
  },
  ballWicket: {
    backgroundColor: '#EF4444',
  },
  ballTxt: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  ballTxtWhite: {
    color: '#FFFFFF',
  },
  scorecardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  scorecardBtnText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#102D24',
  },
  upcomingBadge: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#B45309',
  },
  upcomingTeams: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#102D24',
    marginBottom: 4,
  },
  upcomingVenue: {
    fontSize: 12,
    color: '#64748B',
  },
  upcomingMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 6,
  },
  upcomingMeta: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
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
  },
  inningsTabRow: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 12,
  },
  inningsTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  inningsTabActive: {
    backgroundColor: '#102D24',
  },
  inningsTabText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#64748B',
  },
  inningsTabTextActive: {
    color: '#F4B942',
  },
  modalScroll: {
    marginTop: 4,
  },
  tableHead: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#102D24',
    marginBottom: 6,
  },
  tableRowHead: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#CBD5E1',
    paddingBottom: 4,
    marginBottom: 4,
  },
  th: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  td: {
    fontSize: 12,
    color: '#1E293B',
  },
  firstInnSummary: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 18,
    marginTop: 8,
  },
  broadcastCard: {
    backgroundColor: '#0B1F19',
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#16A36A',
  },
  broadcastTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#102D24',
  },
  ytBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DC2626',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    gap: 4,
  },
  ytBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  connectStreamBtn: {
    backgroundColor: '#064E3B',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#16A36A',
  },
  connectStreamText: {
    color: '#F4B942',
    fontSize: 11,
    fontWeight: '800',
  },
  ytInputRow: {
    flexDirection: 'row',
    padding: 10,
    gap: 8,
    backgroundColor: '#091813',
  },
  ytInput: {
    flex: 1,
    backgroundColor: '#1E293B',
    color: '#FFFFFF',
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  ytSaveBtn: {
    backgroundColor: '#16A36A',
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: 8,
  },
  ytSaveText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  videoFrame: {
    padding: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  videoTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  videoSub: {
    color: '#A7F3D0',
    fontSize: 11,
    textAlign: 'center',
  },
  watchYtBtn: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F4B942',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  watchYtText: {
    color: '#102D24',
    fontSize: 12,
    fontWeight: '900',
  },
  tvTicker: {
    backgroundColor: '#102D24',
    borderTopWidth: 2,
    borderTopColor: '#F4B942',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
  },
  tvTickerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tvTeam: {
    color: '#A7F3D0',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  tvScore: {
    color: '#F4B942',
    fontSize: 18,
    fontWeight: '900',
  },
  tvOvers: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  tvBat: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  tvBatSub: {
    color: '#CBD5E1',
    fontSize: 11,
  },
  tvTickerBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#064E3B',
    paddingTop: 6,
  },
  tvBowl: {
    color: '#A7F3D0',
    fontSize: 11,
    fontWeight: '700',
  },
  tvEq: {
    color: '#F4B942',
    fontSize: 11,
    fontWeight: '900',
  },
});
