import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';

export default function MobileRankingsScreen() {
  const topBatsmen = [
    { rank: 1, name: 'Vicky Singh', city: 'Sarotiya', runs: 385, avg: '42.7' },
    { rank: 2, name: 'Aman Kumar', city: 'Sarotiya', runs: 342, avg: '38.0' },
    { rank: 3, name: 'Prince Tiwari', city: 'Kahalgaon', runs: 310, avg: '38.7' },
    { rank: 4, name: 'Md. Arbaaz', city: 'Mahagama', runs: 290, avg: '32.2' },
  ];

  const topBowlers = [
    { rank: 1, name: 'Rahul Ansari', city: 'Mahagama', wickets: 22, econ: '6.5' },
    { rank: 2, name: 'Sachin Yadav', city: 'Urjanagar', wickets: 15, econ: '6.0' },
    { rank: 3, name: 'Aman Kumar', city: 'Sarotiya', wickets: 14, econ: '6.4' },
    { rank: 4, name: 'Deepak Murmu', city: 'Godda', wickets: 12, econ: '6.7' },
  ];

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Local Cricket Rankings</Text>
      <Text style={styles.sub}>Derived from verified match scorecards • Godda & Sarotiya</Text>

      {/* Top Batsmen */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>🏏 Most Runs (Orange Cap)</Text>
        </View>
        {topBatsmen.map((b) => (
          <View key={b.name} style={styles.row}>
            <View style={styles.playerInfo}>
              <Text style={styles.rankNum}>{b.rank}</Text>
              <View>
                <Text style={styles.name}>{b.name}</Text>
                <Text style={styles.city}>{b.city}</Text>
              </View>
            </View>
            <View style={styles.scoreInfo}>
              <Text style={styles.score}>{b.runs} Runs</Text>
              <Text style={styles.metric}>Avg: {b.avg}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* Top Bowlers */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>⚾ Most Wickets (Purple Cap)</Text>
        </View>
        {topBowlers.map((b) => (
          <View key={b.name} style={styles.row}>
            <View style={styles.playerInfo}>
              <Text style={[styles.rankNum, styles.rankPurple]}>{b.rank}</Text>
              <View>
                <Text style={styles.name}>{b.name}</Text>
                <Text style={styles.city}>{b.city}</Text>
              </View>
            </View>
            <View style={styles.scoreInfo}>
              <Text style={[styles.score, { color: '#7C3AED' }]}>{b.wickets} Wkts</Text>
              <Text style={styles.metric}>Econ: {b.econ}</Text>
            </View>
          </View>
        ))}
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
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: '#102D24',
  },
  sub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 16,
  },
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionHeader: {
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    paddingBottom: 10,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#102D24',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  playerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rankNum: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FEF3C7',
    color: '#D97706',
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 26,
    fontSize: 12,
  },
  rankPurple: {
    backgroundColor: '#EDE9FE',
    color: '#7C3AED',
  },
  name: {
    fontWeight: 'bold',
    fontSize: 13,
    color: '#1E293B',
  },
  city: {
    fontSize: 11,
    color: '#64748B',
  },
  scoreInfo: {
    alignItems: 'flex-end',
  },
  score: {
    fontWeight: '900',
    fontSize: 14,
    color: '#D97706',
  },
  metric: {
    fontSize: 11,
    color: '#64748B',
  },
});
