import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';

export default function MobileLiveScreen() {
  return (
    <ScrollView style={styles.container}>
      <Text style={styles.heading}>Live & Today's Matches</Text>
      <Text style={styles.subheading}>
        Real-time scorecards and updates from local grounds
      </Text>

      {/* Match 1: Live */}
      <View style={styles.matchCard}>
        <View style={styles.matchHeader}>
          <View style={styles.liveIndicator}>
            <View style={styles.redDot} />
            <Text style={styles.liveLabel}>LIVE INNINGS 2</Text>
          </View>
          <Text style={styles.tournamentName}>SPL 2026 • Match 7</Text>
        </View>

        <View style={styles.teamScoreBlock}>
          <View style={styles.teamLine}>
            <Text style={styles.teamName}>Mahagama Royals</Text>
            <Text style={styles.teamRuns}>164/7 (20.0)</Text>
          </View>
          <View style={[styles.teamLine, styles.activeTeamLine]}>
            <Text style={[styles.teamName, styles.activeTeamName]}>
              Sarotiya Super Kings *
            </Text>
            <Text style={styles.activeScore}>118/3 (12.2)</Text>
          </View>
        </View>

        <View style={styles.equationBox}>
          <Text style={styles.equationText}>
            Sarotiya Super Kings need 47 runs in 46 balls (Req RR: 6.13)
          </Text>
        </View>

        <View style={styles.batsmanBowlerBox}>
          <View style={styles.playerRow}>
            <Text style={styles.playerRole}>Batting:</Text>
            <Text style={styles.playerName}>Aman Kumar 54* (32)</Text>
            <Text style={styles.playerName}>Vicky Singh 28 (19)</Text>
          </View>
          <View style={styles.playerRow}>
            <Text style={styles.playerRole}>Bowling:</Text>
            <Text style={styles.playerName}>Rahul Ansari 1/26 (2.2 ov)</Text>
          </View>
        </View>

        <View style={styles.recentOverRow}>
          <Text style={styles.recentTitle}>This Over: </Text>
          <View style={styles.ballList}>
            {['1', '4', '0', 'W', '1'].map((b, i) => (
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
      </View>

      {/* Match 2: Upcoming */}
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
      </View>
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
  },
  upcomingCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#F4B942',
  },
  matchHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
    paddingTop: 6,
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
  teamRuns: {
    fontSize: 13,
    color: '#64748B',
  },
  activeScore: {
    fontSize: 18,
    fontWeight: '900',
    color: '#16A36A',
  },
  equationBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },
  equationText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#1E293B',
    textAlign: 'center',
  },
  batsmanBowlerBox: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
    marginBottom: 12,
    gap: 4,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  playerRole: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#94A3B8',
    width: 55,
  },
  playerName: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '500',
  },
  recentOverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
    width: 22,
    height: 22,
    borderRadius: 11,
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
});
