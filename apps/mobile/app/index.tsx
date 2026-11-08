import React from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Link } from 'expo-router';

export default function MobileHomeScreen() {
  return (
    <ScrollView style={styles.container}>
      {/* Top Locality Badge */}
      <View style={styles.localityBadge}>
        <Text style={styles.localityText}>
          📍 Sarotiya, Mahagama, Godda (Jharkhand) – 814165
        </Text>
      </View>

      {/* Hero Header */}
      <View style={styles.heroSection}>
        <Text style={styles.heroTitle}>Your Cricket, Your Community</Text>
        <Text style={styles.heroSubtitle}>
          Local cricket tournament discovery and live scoring across Godda, Mahagama, and Sarotiya.
        </Text>
      </View>

      {/* Live Match Card Widget */}
      <View style={styles.liveCard}>
        <View style={styles.liveHeader}>
          <Text style={styles.liveTag}>● LIVE MATCH</Text>
          <Text style={styles.liveTournament}>SPL 2026 Season 4</Text>
        </View>

        <View style={styles.teamsRow}>
          <View>
            <Text style={styles.teamName}>Sarotiya Super Kings</Text>
            <Text style={styles.teamSub}>Target: 165 runs (2nd Innings)</Text>
          </View>
          <Text style={styles.scoreText}>118/3</Text>
        </View>

        <View style={styles.oversRow}>
          <Text style={styles.oversText}>12.2 / 20 Overs</Text>
          <Text style={styles.equationText}>Need 47 runs from 46 balls</Text>
        </View>

        <View style={styles.recentBallsRow}>
          <Text style={styles.recentLabel}>Recent: </Text>
          {['1', '4', '0', '6', '1', '1', '4'].map((b, i) => (
            <View
              key={i}
              style={[
                styles.ballCircle,
                b === '4' ? styles.ballFour : b === '6' ? styles.ballSix : null,
              ]}
            >
              <Text
                style={[
                  styles.ballText,
                  b === '4' || b === '6' ? styles.ballTextWhite : null,
                ]}
              >
                {b}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Quick Action Buttons */}
      <View style={styles.quickGrid}>
        <Link href="/tournaments" asChild>
          <TouchableOpacity style={styles.actionBtn}>
            <Text style={styles.actionBtnText}>🏆 Browse Tournaments</Text>
          </TouchableOpacity>
        </Link>
        <Link href="/scorer" asChild>
          <TouchableOpacity style={[styles.actionBtn, styles.actionBtnScorer]}>
            <Text style={[styles.actionBtnText, styles.actionBtnScorerText]}>
              ⚡ Scorer Console
            </Text>
          </TouchableOpacity>
        </Link>
      </View>

      {/* Standings Summary */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Sarotiya Premier League 2026 Table</Text>
        <View style={styles.tableHeader}>
          <Text style={[styles.th, { flex: 3 }]}>Team</Text>
          <Text style={[styles.th, { flex: 1, textAlign: 'center' }]}>P</Text>
          <Text style={[styles.th, { flex: 1, textAlign: 'center' }]}>W</Text>
          <Text style={[styles.th, { flex: 1, textAlign: 'center' }]}>PTS</Text>
          <Text style={[styles.th, { flex: 1.5, textAlign: 'right' }]}>NRR</Text>
        </View>
        <View style={styles.tableRow}>
          <Text style={[styles.td, { flex: 3, fontWeight: 'bold' }]}>Sarotiya Super Kings</Text>
          <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>3</Text>
          <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>3</Text>
          <Text style={[styles.td, { flex: 1, textAlign: 'center', fontWeight: 'bold' }]}>6</Text>
          <Text style={[styles.td, { flex: 1.5, textAlign: 'right', color: '#16A36A', fontWeight: 'bold' }]}>+1.450</Text>
        </View>
        <View style={styles.tableRow}>
          <Text style={[styles.td, { flex: 3 }]}>Mahagama Royals</Text>
          <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>3</Text>
          <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>2</Text>
          <Text style={[styles.td, { flex: 1, textAlign: 'center', fontWeight: 'bold' }]}>4</Text>
          <Text style={[styles.td, { flex: 1.5, textAlign: 'right', color: '#16A36A' }]}>+0.820</Text>
        </View>
        <View style={styles.tableRow}>
          <Text style={[styles.td, { flex: 3 }]}>Urjanagar Blasters</Text>
          <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>3</Text>
          <Text style={[styles.td, { flex: 1, textAlign: 'center' }]}>1</Text>
          <Text style={[styles.td, { flex: 1, textAlign: 'center', fontWeight: 'bold' }]}>2</Text>
          <Text style={[styles.td, { flex: 1.5, textAlign: 'right', color: '#EF4444' }]}>-0.410</Text>
        </View>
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
  localityBadge: {
    backgroundColor: '#102D24',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  localityText: {
    color: '#A7D4C3',
    fontSize: 11,
    fontWeight: 'bold',
  },
  heroSection: {
    marginBottom: 20,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#102D24',
  },
  heroSubtitle: {
    fontSize: 12,
    color: '#555',
    marginTop: 4,
  },
  liveCard: {
    backgroundColor: '#102D24',
    borderRadius: 20,
    padding: 16,
    marginBottom: 20,
    borderWidth: 2,
    borderColor: '#F4B942',
  },
  liveHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  liveTag: {
    color: '#EF4444',
    fontWeight: 'bold',
    fontSize: 12,
  },
  liveTournament: {
    color: '#F4B942',
    fontSize: 12,
    fontWeight: 'bold',
  },
  teamsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  teamName: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 16,
  },
  teamSub: {
    color: '#A7D4C3',
    fontSize: 11,
    marginTop: 2,
  },
  scoreText: {
    color: '#F4B942',
    fontSize: 26,
    fontWeight: '900',
  },
  oversRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    paddingTop: 8,
  },
  oversText: {
    color: '#A7D4C3',
    fontSize: 12,
    fontWeight: 'bold',
  },
  equationText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  recentBallsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
  },
  recentLabel: {
    color: '#A7D4C3',
    fontSize: 11,
  },
  ballCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#F4F7F5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  ballFour: {
    backgroundColor: '#3B82F6',
  },
  ballSix: {
    backgroundColor: '#8B5CF6',
  },
  ballText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#102D24',
  },
  ballTextWhite: {
    color: '#FFFFFF',
  },
  quickGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  actionBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  actionBtnScorer: {
    backgroundColor: '#16A36A',
    borderColor: '#16A36A',
  },
  actionBtnText: {
    fontWeight: 'bold',
    fontSize: 12,
    color: '#102D24',
  },
  actionBtnScorerText: {
    color: '#FFFFFF',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 24,
  },
  cardTitle: {
    fontWeight: 'bold',
    fontSize: 14,
    color: '#102D24',
    marginBottom: 12,
  },
  tableHeader: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 6,
    marginBottom: 6,
  },
  th: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#64748B',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  td: {
    fontSize: 12,
    color: '#334155',
  },
});
