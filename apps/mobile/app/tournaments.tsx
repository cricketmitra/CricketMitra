import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';

export default function MobileTournamentsScreen() {
  const tournaments = [
    {
      id: 't1',
      name: 'Sarotiya Premier League 2026 (Season 4)',
      locality: 'Sarotiya, Mahagama (814165)',
      dates: '01 Nov – 15 Nov 2026',
      status: 'Ongoing',
      teams: '16 Teams',
      prize: '₹25,000 + Trophy',
      overs: 'T20 (Leather Ball)',
    },
    {
      id: 't2',
      name: 'Mahagama Subdivision T10 Knockout Trophy',
      locality: 'High School Ground, Mahagama',
      dates: '20 Nov – 28 Nov 2026',
      status: 'Registration Open',
      teams: '24 Teams Limit',
      prize: '₹15,000 + Trophy',
      overs: 'T10 (Tennis Ball)',
    },
    {
      id: 't3',
      name: 'Godda District Open Championship 2026',
      locality: 'Gandhi Maidan, Godda',
      dates: '05 Dec – 18 Dec 2026',
      status: 'Registration Open',
      teams: '32 Teams Limit',
      prize: '₹51,000 + Trophy',
      overs: 'T20 (Leather Ball)',
    },
  ];

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.heading}>Local Cricket Tournaments</Text>
      <Text style={styles.subheading}>
        Explore upcoming and ongoing tournaments in Sarotiya, Mahagama & Godda
      </Text>

      {tournaments.map((t) => (
        <View key={t.id} style={styles.card}>
          <View style={styles.cardHeader}>
            <Text
              style={[
                styles.badge,
                t.status === 'Ongoing' ? styles.badgeLive : styles.badgeOpen,
              ]}
            >
              {t.status}
            </Text>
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
          </View>
        </View>
      ))}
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
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  badge: {
    fontSize: 11,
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
});
