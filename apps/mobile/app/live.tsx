import React, { useState } from 'react';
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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { extractYouTubeVideoId } from '@cricketmitra/shared';

export default function MobileLiveScreen() {
  const [showFullScorecard, setShowFullScorecard] = useState(false);
  const [activeScorecardTab, setActiveScorecardTab] = useState<'inn1' | 'inn2'>('inn2');
  const [ytInput, setYtInput] = useState('');
  const [ytVideoId, setYtVideoId] = useState<string | null>(null);
  const [showYtEditor, setShowYtEditor] = useState(false);

  const matchData = {
    title: 'SPL 2026 • Match 7 (Super League)',
    venue: 'Gandhi Maidan, Sarotiya',
    team1: {
      name: 'Mahagama Royals',
      score: '164/7',
      overs: '20.0',
    },
    team2: {
      name: 'Sarotiya Super Kings',
      score: '118/3',
      overs: '12.2',
      isBatting: true,
    },
    equation: 'Sarotiya Super Kings need 47 runs in 46 balls (Req RR: 6.13)',
    striker: { name: 'Aman Kumar', runs: 54, balls: 32, fours: 5, sixes: 3, sr: '168.7' },
    nonStriker: { name: 'Vicky Singh', runs: 28, balls: 19, fours: 3, sixes: 1, sr: '147.3' },
    bowler: { name: 'Rahul Ansari', overs: '2.2', maidens: 0, runs: 26, wickets: 1, econ: '11.1' },
    recentOver: ['1', '4', '0', 'W', '1', '1'],
    currentPartnerShip: '48 runs off 31 balls',
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <Text style={styles.heading}>Live & Today's Matches</Text>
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
              {ytVideoId ? 'Change Stream' : 'Host: Connect YouTube'}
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
              onPress={() => {
                const id = extractYouTubeVideoId(ytInput);
                if (!id) {
                  Alert.alert('Invalid Link', 'Please enter a valid YouTube Live URL.');
                  return;
                }
                setYtVideoId(id);
                setShowYtEditor(false);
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
              : 'Host YouTube Live Stream Ready'}
          </Text>
          <Text style={styles.videoSub}>
            {ytVideoId
              ? `Stream ID: ${ytVideoId} • Live TV scorebug active below`
              : 'Tournament host apna YouTube channel live link connect kar sakte hain.'}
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
            <Text style={styles.tvEq}>Need 47 in 46b</Text>
          </View>
        </View>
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
            <Text style={styles.teamName}>{matchData.team1.name}</Text>
            <Text style={styles.teamRuns}>
              {matchData.team1.score} ({matchData.team1.overs})
            </Text>
          </View>
          <View style={[styles.teamLine, styles.activeTeamLine]}>
            <View style={styles.activeTeamTitleRow}>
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

        {/* Full Scorecard Button */}
        <TouchableOpacity
          style={styles.scorecardBtn}
          onPress={() => setShowFullScorecard(true)}
        >
          <Ionicons name="document-text-outline" size={16} color="#102D24" />
          <Text style={styles.scorecardBtnText}>View Full Match Scorecard</Text>
        </TouchableOpacity>
      </View>

      {/* Match 2: Upcoming Match Today */}
      <View style={[styles.matchCard, styles.upcomingCard]}>
        <View style={styles.matchHeader}>
          <Text style={styles.upcomingBadge}>UPCOMING TODAY • 02:30 PM</Text>
          <Text style={styles.tournamentName}>SPL 2026 • Match 8</Text>
        </View>
        <Text style={styles.upcomingTeams}>
          Urjanagar Blasters vs Godda Warriors
        </Text>
        <Text style={styles.upcomingVenue}>
          📍 Gandhi Maidan Ground, Sarotiya
        </Text>
        <View style={styles.upcomingMetaRow}>
          <Text style={styles.upcomingMeta}>Toss: 02:15 PM</Text>
          <Text style={styles.upcomingMeta}>Leather Ball • 20 Overs</Text>
        </View>
      </View>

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

            {/* Innings Switcher Tabs */}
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

            <ScrollView style={styles.modalScroll}>
              {activeScorecardTab === 'inn2' ? (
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
              )}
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
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    padding: 20,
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
