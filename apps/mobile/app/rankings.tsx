import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { cricketStore, PlayerRecord } from '../lib/cricketStore';

type RankingCategory =
  | 'orange'
  | 'purple'
  | 'sixes'
  | 'strikeRate'
  | 'economy'
  | 'matches';

export default function MobileRankingsScreen() {
  const [activeCategory, setActiveCategory] = useState<RankingCategory>('orange');
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerRecord | null>(null);

  const getRankData = (): {
    title: string;
    sub: string;
    players: PlayerRecord[];
    primaryMetric: (p: PlayerRecord) => string;
    secondaryMetric: (p: PlayerRecord) => string;
    badgeColor: string;
  } => {
    switch (activeCategory) {
      case 'orange':
        return {
          title: '🏏 Orange Cap • Most Runs (Top 10)',
          sub: 'Total runs scored across verified matches',
          players: cricketStore.getTop10OrangeCap(),
          primaryMetric: (p) => `${p.totalRuns} Runs`,
          secondaryMetric: (p) => `SR: ${p.strikeRate} • 50s: ${p.fifties}`,
          badgeColor: '#EA580C',
        };
      case 'purple':
        return {
          title: '⚾ Purple Cap • Most Wickets (Top 10)',
          sub: 'Highest wicket takers in local tournaments',
          players: cricketStore.getTop10PurpleCap(),
          primaryMetric: (p) => `${p.wickets} Wkts`,
          secondaryMetric: (p) => `Econ: ${p.economy} • Best: ${p.bestBowling}`,
          badgeColor: '#7C3AED',
        };
      case 'sixes':
        return {
          title: '💥 Maximum Sixes (Top 10)',
          sub: 'Biggest power hitters in grassroots cricket',
          players: cricketStore.getTop10Sixes(),
          primaryMetric: (p) => `${p.sixes} Sixes`,
          secondaryMetric: (p) => `${p.fours} Fours • ${p.totalRuns} Runs`,
          badgeColor: '#0284C7',
        };
      case 'strikeRate':
        return {
          title: '⚡ Highest Strike Rate (Top 10)',
          sub: 'Min. 200 runs scored in tournament matches',
          players: cricketStore.getTop10StrikeRate(),
          primaryMetric: (p) => `SR: ${p.strikeRate}`,
          secondaryMetric: (p) => `${p.totalRuns} Runs in ${p.matchesPlayed} Matches`,
          badgeColor: '#D97706',
        };
      case 'economy':
        return {
          title: '🎯 Best Bowling Economy (Top 10)',
          sub: 'Min. 10 wickets taken across spells',
          players: cricketStore.getTop10Economy(),
          primaryMetric: (p) => `Econ: ${p.economy}`,
          secondaryMetric: (p) => `${p.wickets} Wickets • Best: ${p.bestBowling}`,
          badgeColor: '#16A36A',
        };
      case 'matches':
        return {
          title: '🏟️ Most Matches Played (Top 10)',
          sub: 'Most experienced grassroots tournament veterans',
          players: cricketStore.getTop10Matches(),
          primaryMetric: (p) => `${p.matchesPlayed} Matches`,
          secondaryMetric: (p) => `${p.groundsPlayed.length} Grounds Played`,
          badgeColor: '#475569',
        };
    }
  };

  const currentCategoryData = getRankData();

  return (
    <View style={styles.container}>
      {/* Category Filter Horizontal Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoryScroll}
        contentContainerStyle={styles.categoryContainer}
      >
        <TouchableOpacity
          style={[styles.catChip, activeCategory === 'orange' && styles.catChipActive]}
          onPress={() => setActiveCategory('orange')}
        >
          <Text style={[styles.catChipText, activeCategory === 'orange' && styles.catChipTextActive]}>
            🔥 Orange Cap
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.catChip, activeCategory === 'purple' && styles.catChipActive]}
          onPress={() => setActiveCategory('purple')}
        >
          <Text style={[styles.catChipText, activeCategory === 'purple' && styles.catChipTextActive]}>
            💜 Purple Cap
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.catChip, activeCategory === 'sixes' && styles.catChipActive]}
          onPress={() => setActiveCategory('sixes')}
        >
          <Text style={[styles.catChipText, activeCategory === 'sixes' && styles.catChipTextActive]}>
            💥 Most Sixes
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.catChip, activeCategory === 'strikeRate' && styles.catChipActive]}
          onPress={() => setActiveCategory('strikeRate')}
        >
          <Text style={[styles.catChipText, activeCategory === 'strikeRate' && styles.catChipTextActive]}>
            ⚡ Strike Rate
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.catChip, activeCategory === 'economy' && styles.catChipActive]}
          onPress={() => setActiveCategory('economy')}
        >
          <Text style={[styles.catChipText, activeCategory === 'economy' && styles.catChipTextActive]}>
            🎯 Economy
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.catChip, activeCategory === 'matches' && styles.catChipActive]}
          onPress={() => setActiveCategory('matches')}
        >
          <Text style={[styles.catChipText, activeCategory === 'matches' && styles.catChipTextActive]}>
            🏟️ Matches
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Leaderboard List */}
      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
        <View style={styles.headerBox}>
          <Text style={styles.listTitle}>{currentCategoryData.title}</Text>
          <Text style={styles.listSub}>{currentCategoryData.sub}</Text>
        </View>

        {currentCategoryData.players.map((player, index) => {
          const rank = index + 1;
          const isGold = rank === 1;
          const isSilver = rank === 2;
          const isBronze = rank === 3;

          return (
            <TouchableOpacity
              key={player.id}
              style={[
                styles.playerRow,
                isGold && styles.playerRowGold,
              ]}
              onPress={() => setSelectedPlayer(player)}
            >
              <View style={styles.rankBadgeCol}>
                <View
                  style={[
                    styles.rankBadge,
                    isGold
                      ? styles.goldBadge
                      : isSilver
                      ? styles.silverBadge
                      : isBronze
                      ? styles.bronzeBadge
                      : styles.normalBadge,
                  ]}
                >
                  <Text
                    style={[
                      styles.rankNum,
                      (isGold || isSilver || isBronze) && styles.rankNumBold,
                    ]}
                  >
                    {rank}
                  </Text>
                </View>
              </View>

              <View style={styles.playerMeta}>
                <View style={styles.nameRow}>
                  <Text style={styles.playerName}>{player.name}</Text>
                  {isGold && <Text style={styles.trophyIcon}>👑</Text>}
                </View>
                <Text style={styles.playerCity}>📍 {player.locality.split(',')[0]}</Text>
                <Text style={styles.playerSecondary}>
                  {currentCategoryData.secondaryMetric(player)}
                </Text>
              </View>

              <View style={styles.scoreCol}>
                <Text
                  style={[
                    styles.scoreText,
                    { color: currentCategoryData.badgeColor },
                  ]}
                >
                  {currentCategoryData.primaryMetric(player)}
                </Text>
                <Text style={styles.tapToView}>View Stats →</Text>
              </View>
            </TouchableOpacity>
          );
        })}

        <View style={{ height: 30 }} />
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
                <View style={styles.statsGrid}>
                  <View style={styles.gridBox}>
                    <Text style={styles.gridNum}>{selectedPlayer.matchesPlayed}</Text>
                    <Text style={styles.gridLbl}>Matches</Text>
                  </View>
                  <View style={styles.gridBox}>
                    <Text style={[styles.gridNum, { color: '#EA580C' }]}>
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

                {/* Ground History ("Kaha Kaha Khela Hai") */}
                <View style={styles.detailCard}>
                  <Text style={styles.sectionTitle}>🏟️ Kaha Kaha Khela Hai</Text>
                  {selectedPlayer.groundsPlayed.map((ground, idx) => (
                    <View key={idx} style={styles.groundRow}>
                      <Ionicons name="location" size={14} color="#16A36A" />
                      <Text style={styles.groundText}>{ground}</Text>
                    </View>
                  ))}
                </View>

                {/* Last Match */}
                <View style={styles.detailCard}>
                  <Text style={styles.sectionTitle}>📅 Last Match</Text>
                  <Text style={styles.lastMatchTitle}>{selectedPlayer.lastMatch}</Text>
                  <Text style={styles.lastMatchDate}>Date: {selectedPlayer.lastPlayedDate}</Text>
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F7F5',
  },
  categoryScroll: {
    backgroundColor: '#102D24',
    maxHeight: 52,
  },
  categoryContainer: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  catChip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  catChipActive: {
    backgroundColor: '#F4B942',
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#A7D4C3',
  },
  catChipTextActive: {
    color: '#102D24',
    fontWeight: '900',
  },
  list: {
    flex: 1,
    padding: 16,
  },
  headerBox: {
    marginBottom: 14,
  },
  listTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#102D24',
  },
  listSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  playerRow: {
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
  playerRowGold: {
    borderColor: '#F59E0B',
    borderWidth: 1.5,
    backgroundColor: '#FFFDF7',
  },
  rankBadgeCol: {
    marginRight: 10,
  },
  rankBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  goldBadge: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1.5,
    borderColor: '#F59E0B',
  },
  silverBadge: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1.5,
    borderColor: '#94A3B8',
  },
  bronzeBadge: {
    backgroundColor: '#FFEDD5',
    borderWidth: 1.5,
    borderColor: '#EA580C',
  },
  normalBadge: {
    backgroundColor: '#F8FAFC',
  },
  rankNum: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#64748B',
  },
  rankNumBold: {
    color: '#1E293B',
    fontWeight: '900',
  },
  playerMeta: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  playerName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  trophyIcon: {
    fontSize: 14,
  },
  playerCity: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  playerSecondary: {
    fontSize: 10,
    color: '#16A36A',
    fontWeight: '600',
    marginTop: 2,
  },
  scoreCol: {
    alignItems: 'flex-end',
  },
  scoreText: {
    fontSize: 14,
    fontWeight: '900',
  },
  tapToView: {
    fontSize: 9,
    color: '#94A3B8',
    marginTop: 2,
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
    maxHeight: '85%',
    padding: 20,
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
    marginBottom: 8,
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
  lastMatchTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#1E293B',
    marginTop: 2,
  },
  lastMatchDate: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
});
