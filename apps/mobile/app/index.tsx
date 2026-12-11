import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
} from 'react-native';
import { navStore } from '../lib/navStore';
import { authStore } from '../lib/authStore';
import { Ionicons } from '@expo/vector-icons';
import { cricketStore, PlayerRecord, MobileTournament } from '../lib/cricketStore';
import { fetchMobileLiveMatchesWithSnapshots, MobileLiveMatchItem } from '../lib/supabaseMobile';

export default function MobileHomeScreen() {
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [liveMatches, setLiveMatches] = useState<MobileLiveMatchItem[]>([]);

  useEffect(() => {
    fetchMobileLiveMatchesWithSnapshots().then(setLiveMatches).catch(() => {});
  }, []);

  const topOrange = cricketStore.getTop10OrangeCap()[0];
  const topPurple = cricketStore.getTop10PurpleCap()[0];
  const tournaments = cricketStore.getAllTournaments();
  const playersCount = cricketStore.getAllPlayers().length;
  const primaryLive = liveMatches[0] || null;
  const currentUser = authStore.getCurrentUser();

  const searchResults = searchQuery.trim()
    ? cricketStore.universalSearch(searchQuery)
    : { players: [], tournaments: [], teams: [] };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Top Locality & Verified Grassroots Badge */}
      <View style={styles.topRow}>
        <View style={styles.localityBadge}>
          <Ionicons name="location" size={12} color="#16A36A" />
          <Text style={styles.localityText}>Grassroots Cricket Network • India</Text>
        </View>
        <TouchableOpacity
          style={styles.profileBadge}
          onPress={() => navStore.navigate('/profile')}
        >
          <Ionicons name="person-circle" size={18} color="#F4B942" />
          <Text style={styles.profileBadgeText}>My Pass</Text>
        </TouchableOpacity>
      </View>

      {/* Universal Search Bar */}
      <View style={styles.searchSection}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color="#64748B" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search players, teams, grounds, tournaments..."
            placeholderTextColor="#94A3B8"
            value={searchQuery}
            onChangeText={(txt) => {
              setSearchQuery(txt);
              setShowSearchResults(txt.trim().length > 0);
            }}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                setSearchQuery('');
                setShowSearchResults(false);
              }}
            >
              <Ionicons name="close-circle" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Hero Welcome Banner */}
      <View style={styles.heroSection}>
        <Text style={styles.heroTitle}>Your Cricket, Your Community</Text>
        <Text style={styles.heroSubtitle}>
          Discover grassroots cricket tournaments, follow verified ball-by-ball scorecards, and track player records.
        </Text>
        <TouchableOpacity
          style={{
            marginTop: 10,
            backgroundColor: '#16A36A',
            paddingVertical: 10,
            paddingHorizontal: 14,
            borderRadius: 12,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
          onPress={() => {
            if (currentUser.role === 'scorer') navStore.navigate('/scorer');
            else navStore.navigate('/tournaments');
          }}
        >
          <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 12 }}>
            {currentUser.role === 'scorer'
              ? '🏏 Scorer: Start Live Scoring →'
              : currentUser.role === 'host'
              ? '🏆 Manage & Host Tournaments →'
              : currentUser.role === 'admin'
              ? '🛡️ Review Tournaments & Matches →'
              : currentUser.role === 'captain'
              ? '🛡️ Join Tournaments & Manage Squad →'
              : '⚡ Browse & Join Tournaments →'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* CricHeroes-Style Quick Action Grid */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 14, marginTop: 12 }}>
        {(currentUser.role === 'admin'
          ? [
              { label: 'Approvals', icon: 'checkmark-done-circle' as const, color: '#B45309', onPress: () => navStore.navigate('tournaments') },
              { label: 'Host Tourney', icon: 'add-circle' as const, color: '#16A36A', onPress: () => navStore.openRouteAction('tournaments', 'host_create_tournament') },
              { label: 'Live Scores', icon: 'radio' as const, color: '#DC2626', onPress: () => navStore.navigate('live') },
              { label: 'Users & Setup', icon: 'settings' as const, color: '#102D24', onPress: () => navStore.navigate('cms_accounts') },
            ]
          : currentUser.role === 'host'
          ? [
              { label: 'Host Tourney', icon: 'add-circle' as const, color: '#16A36A', onPress: () => navStore.openRouteAction('tournaments', 'host_create_tournament') },
              { label: 'My Tourneys', icon: 'trophy' as const, color: '#102D24', onPress: () => navStore.navigate('tournaments') },
              { label: 'Live Scores', icon: 'radio' as const, color: '#DC2626', onPress: () => navStore.navigate('live') },
              { label: 'Ground Scorers', icon: 'person-add' as const, color: '#0369A1', onPress: () => navStore.navigate('cms_accounts') },
            ]
          : currentUser.role === 'scorer'
          ? [
              { label: 'Score Match', icon: 'create' as const, color: '#16A36A', onPress: () => navStore.navigate('scorer') },
              { label: 'Live Scores', icon: 'radio' as const, color: '#DC2626', onPress: () => navStore.navigate('live') },
              { label: 'Tournaments', icon: 'trophy' as const, color: '#102D24', onPress: () => navStore.navigate('tournaments') },
              { label: 'Top 10', icon: 'podium' as const, color: '#B45309', onPress: () => navStore.navigate('rankings') },
            ]
          : [
              { label: 'Tournaments', icon: 'trophy' as const, color: '#16A36A', onPress: () => navStore.navigate('tournaments') },
              { label: 'Live Scores', icon: 'radio' as const, color: '#DC2626', onPress: () => navStore.navigate('live') },
              { label: 'Top 10', icon: 'podium' as const, color: '#B45309', onPress: () => navStore.navigate('rankings') },
              { label: 'Players', icon: 'people' as const, color: '#0369A1', onPress: () => navStore.navigate('players') },
            ]
        ).map((item) => (
          <TouchableOpacity
            key={item.label}
            onPress={item.onPress}
            style={{
              width: '48%',
              backgroundColor: '#FFFFFF',
              borderRadius: 14,
              padding: 12,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              borderWidth: 1,
              borderColor: '#E2E8F0',
            }}
          >
            <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: `${item.color}18`, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={item.icon} size={18} color={item.color} />
            </View>
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#102D24', flex: 1 }} numberOfLines={1}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Quick Action Navigation Grid (Role-safe: NO scorer console exposed) */}
      <View style={styles.quickGrid}>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => navStore.navigate('/tournaments')}
        >
          <Ionicons name="trophy" size={20} color="#102D24" />
          <Text style={styles.actionBtnText}>Tournaments</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => navStore.navigate('/live')}
        >
          <Ionicons name="radio" size={20} color="#EF4444" />
          <Text style={styles.actionBtnText}>Live Matches</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => navStore.navigate('/players')}
        >
          <Ionicons name="people" size={20} color="#16A36A" />
          <Text style={styles.actionBtnText}>Player Records</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => navStore.navigate('/rankings')}
        >
          <Ionicons name="podium" size={20} color="#B45309" />
          <Text style={styles.actionBtnText}>Top 10 Rankings</Text>
        </TouchableOpacity>
      </View>

      {/* Live Match Spotlight Card */}
      {primaryLive ? (
        <View style={styles.liveCard}>
          <View style={styles.liveHeader}>
            <View style={styles.liveTagBox}>
              <View style={styles.pulsingRedDot} />
              <Text style={styles.liveTag}>LIVE MATCH</Text>
            </View>
            <Text style={styles.liveTournament}>{primaryLive.tournamentName}</Text>
          </View>

          <View style={styles.teamsRow}>
            <View>
              <Text style={styles.teamName}>{primaryLive.teamAName} vs {primaryLive.teamBName}</Text>
              <Text style={styles.teamSub}>{primaryLive.venue}</Text>
            </View>
            <Text style={styles.scoreText}>{primaryLive.runs}/{primaryLive.wickets}</Text>
          </View>

          <View style={styles.oversRow}>
            <Text style={styles.oversText}>{primaryLive.oversFormatted} / {primaryLive.overs}.0 Overs</Text>
            <Text style={styles.equationText}>CRR: {primaryLive.crr}</Text>
          </View>

          {primaryLive.recentBalls.length > 0 && (
            <View style={styles.recentBallsRow}>
              <Text style={styles.recentLabel}>This Over: </Text>
              {primaryLive.recentBalls.map((b, i) => (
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
          )}

          <TouchableOpacity
            style={styles.viewFullLiveBtn}
            onPress={() => navStore.navigate('/live')}
          >
            <Text style={styles.viewFullLiveText}>View Full Ball-by-Ball Scorecard →</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={[styles.liveCard, { alignItems: 'center', paddingVertical: 22 }]}>
          <Ionicons name="radio-outline" size={28} color="#16A36A" />
          <Text style={[styles.teamName, { marginTop: 8, textAlign: 'center' }]}>No Live Match Right Now</Text>
          <Text style={[styles.teamSub, { textAlign: 'center', marginTop: 4, marginBottom: 14 }]}>
            Matches will appear here live as soon as a scorer starts a fixture.
          </Text>
          <TouchableOpacity
            style={[styles.viewFullLiveBtn, { width: '100%' }]}
            onPress={() => navStore.navigate('/live')}
          >
            <Text style={styles.viewFullLiveText}>Open Match Center →</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Top Performers Caps Widget */}
      <View style={styles.capsSection}>
        <Text style={styles.sectionHeaderTitle}>🏆 Top Cap Leaders</Text>
        <View style={styles.capsGrid}>
          {/* Orange Cap */}
          {topOrange && (
            <View style={[styles.capCard, styles.orangeCapCard]}>
              <View style={styles.capBadgeOrange}>
                <Ionicons name="flame" size={14} color="#FFFFFF" />
                <Text style={styles.capBadgeText}>Orange Cap</Text>
              </View>
              <Text style={styles.capPlayerName}>{topOrange.name}</Text>
              <Text style={styles.capPlayerCity}>📍 {topOrange.locality.split(',')[0]}</Text>
              <Text style={styles.capStatNum}>{topOrange.totalRuns} Runs</Text>
              <Text style={styles.capStatSub}>SR: {topOrange.strikeRate} • {topOrange.matchesPlayed} Matches</Text>
            </View>
          )}

          {/* Purple Cap */}
          {topPurple && (
            <View style={[styles.capCard, styles.purpleCapCard]}>
              <View style={styles.capBadgePurple}>
                <Ionicons name="sparkles" size={14} color="#FFFFFF" />
                <Text style={styles.capBadgeText}>Purple Cap</Text>
              </View>
              <Text style={styles.capPlayerName}>{topPurple.name}</Text>
              <Text style={styles.capPlayerCity}>📍 {topPurple.locality.split(',')[0]}</Text>
              <Text style={[styles.capStatNum, { color: '#7C3AED' }]}>
                {topPurple.wickets} Wickets
              </Text>
              <Text style={styles.capStatSub}>Econ: {topPurple.economy} • Best: {topPurple.bestBowling}</Text>
            </View>
          )}
        </View>
      </View>

      {/* Active Grassroots Tournaments */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionTitleRow}>
          <Text style={styles.sectionHeaderTitle}>Featured Grassroots Tournaments</Text>
          <TouchableOpacity onPress={() => navStore.navigate('/tournaments')}>
            <Text style={styles.seeAllText}>See All ({tournaments.length}) →</Text>
          </TouchableOpacity>
        </View>

        {tournaments.length === 0 ? (
          <View style={{ paddingVertical: 14, alignItems: 'center' }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#64748B' }}>
              No active tournaments yet. Browse or host a tournament to begin.
            </Text>
          </View>
        ) : (
          tournaments.slice(0, 2).map((t) => (
            <View key={t.id} style={styles.tournamentItem}>
              <View style={styles.tournTop}>
                <Text style={styles.tournBadge}>
                  {t.status === 'ongoing' ? '● ONGOING' : 'OPEN FOR ENTRY'}
                </Text>
                <Text style={styles.tournPrize}>{t.prize}</Text>
              </View>
              <Text style={styles.tournTitle}>{t.name}</Text>
              <Text style={styles.tournLoc}>📍 {t.locality}</Text>
              <View style={styles.tournBottom}>
                <Text style={styles.tournMeta}>{t.overs}</Text>
                <Text style={styles.tournMeta}>Entry: {t.entryFee}</Text>
              </View>
            </View>
          ))
        )}
      </View>

      {/* Community Impact Stats */}
      <View style={styles.statsCard}>
        <Text style={styles.statsCardTitle}>Verified Local Cricket Impact</Text>
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statLarge}>100%</Text>
            <Text style={styles.statLabel}>Ball-by-Ball Verified</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLarge}>{tournaments.length}</Text>
            <Text style={styles.statLabel}>Tournaments</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLarge}>{playersCount}</Text>
            <Text style={styles.statLabel}>Players</Text>
          </View>
        </View>
      </View>

      <View
        style={{
          marginHorizontal: 16,
          marginTop: 14,
          marginBottom: 8,
          paddingVertical: 12,
          paddingHorizontal: 16,
          borderRadius: 16,
          backgroundColor: '#102D24',
          borderWidth: 1,
          borderColor: '#16A36A',
          alignItems: 'center',
        }}
      >
        <Text style={{ color: '#A7F3D0', fontSize: 10, fontWeight: '700', letterSpacing: 0.8 }}>
          CRICKETMITRA OFFICIAL
        </Text>
        <Text style={{ color: '#F4B942', fontSize: 12, fontWeight: '900', marginTop: 2 }}>
          Developed &amp; Designed by Muzaffar Iqbal Ishaati
        </Text>
      </View>

      <View style={{ height: 24 }} />

      {/* Universal Search Results Modal */}
      <Modal
        visible={showSearchResults}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setShowSearchResults(false)}
      >
        <View style={styles.searchModalOverlay}>
          <View style={styles.searchModalContent}>
            <View style={styles.searchModalHeader}>
              <Text style={styles.searchModalTitle}>
                Search Results for "{searchQuery}"
              </Text>
              <TouchableOpacity onPress={() => setShowSearchResults(false)}>
                <Ionicons name="close-circle" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.searchModalScroll}>
              {/* Players Found */}
              <Text style={styles.searchCategoryTitle}>
                🏏 Players ({searchResults.players.length})
              </Text>
              {searchResults.players.length === 0 ? (
                <Text style={styles.noResultText}>No matching players found</Text>
              ) : (
                searchResults.players.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    style={styles.searchResultRow}
                    onPress={() => {
                      setShowSearchResults(false);
                      navStore.navigate('/players');
                    }}
                  >
                    <View>
                      <Text style={styles.resultName}>{p.name}</Text>
                      <Text style={styles.resultSub}>
                        {p.role} • 📍 {p.locality}
                      </Text>
                    </View>
                    <Text style={styles.resultStat}>
                      {p.totalRuns} Runs / {p.wickets} Wkts
                    </Text>
                  </TouchableOpacity>
                ))
              )}

              {/* Tournaments Found */}
              <Text style={styles.searchCategoryTitle}>
                🏆 Tournaments ({searchResults.tournaments.length})
              </Text>
              {searchResults.tournaments.length === 0 ? (
                <Text style={styles.noResultText}>No matching tournaments found</Text>
              ) : (
                searchResults.tournaments.map((t) => (
                  <TouchableOpacity
                    key={t.id}
                    style={styles.searchResultRow}
                    onPress={() => {
                      setShowSearchResults(false);
                      navStore.navigate('/tournaments');
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.resultName}>{t.name}</Text>
                      <Text style={styles.resultSub}>📍 {t.locality}</Text>
                    </View>
                    <Text style={styles.resultPrize}>{t.prize}</Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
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
    padding: 16,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  localityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#102D24',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 16,
    gap: 4,
  },
  localityText: {
    color: '#A7D4C3',
    fontSize: 11,
    fontWeight: 'bold',
  },
  profileBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#102D24',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 16,
    gap: 4,
  },
  profileBadgeText: {
    color: '#F4B942',
    fontSize: 11,
    fontWeight: 'bold',
  },
  searchSection: {
    marginBottom: 16,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
  },
  heroSection: {
    marginBottom: 16,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#102D24',
  },
  heroSubtitle: {
    fontSize: 12,
    color: '#555555',
    marginTop: 4,
    lineHeight: 18,
  },
  quickGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 18,
  },
  actionBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
    gap: 4,
  },
  actionBtnText: {
    fontWeight: 'bold',
    fontSize: 10,
    color: '#1E293B',
    textAlign: 'center',
  },
  liveCard: {
    backgroundColor: '#102D24',
    borderRadius: 20,
    padding: 16,
    marginBottom: 20,
    borderWidth: 2,
    borderColor: '#F4B942',
    elevation: 3,
  },
  liveHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  liveTagBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pulsingRedDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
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
    marginTop: 10,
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
  viewFullLiveBtn: {
    marginTop: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(244, 185, 66, 0.15)',
    borderWidth: 1,
    borderColor: '#F4B942',
    alignItems: 'center',
  },
  viewFullLiveText: {
    color: '#F4B942',
    fontWeight: 'bold',
    fontSize: 12,
  },
  capsSection: {
    marginBottom: 20,
  },
  sectionHeaderTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#102D24',
    marginBottom: 10,
  },
  capsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  capCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
  },
  orangeCapCard: {
    borderTopWidth: 4,
    borderTopColor: '#EA580C',
  },
  purpleCapCard: {
    borderTopWidth: 4,
    borderTopColor: '#7C3AED',
  },
  capBadgeOrange: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EA580C',
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 3,
    marginBottom: 8,
  },
  capBadgePurple: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#7C3AED',
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 3,
    marginBottom: 8,
  },
  capBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: 'bold',
  },
  capPlayerName: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  capPlayerCity: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 1,
  },
  capStatNum: {
    fontSize: 16,
    fontWeight: '900',
    color: '#EA580C',
    marginTop: 6,
  },
  capStatSub: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 2,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 20,
    elevation: 1,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  seeAllText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#16A36A',
  },
  tournamentItem: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  tournTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tournBadge: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#16A36A',
  },
  tournPrize: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#B45309',
  },
  tournTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1E293B',
    marginTop: 2,
  },
  tournLoc: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  tournBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  tournMeta: {
    fontSize: 10,
    color: '#94A3B8',
    fontWeight: '600',
  },
  statsCard: {
    backgroundColor: '#102D24',
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
  },
  statsCardTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#F4B942',
    textAlign: 'center',
    marginBottom: 12,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statLarge: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  statLabel: {
    fontSize: 10,
    color: '#A7D4C3',
    marginTop: 2,
    textAlign: 'center',
  },
  searchModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 16,
  },
  searchModalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    maxHeight: '80%',
    padding: 16,
  },
  searchModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 10,
    marginBottom: 10,
  },
  searchModalTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#102D24',
  },
  searchModalScroll: {
    marginTop: 6,
  },
  searchCategoryTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#16A36A',
    marginTop: 8,
    marginBottom: 6,
  },
  searchResultRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  resultName: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  resultSub: {
    fontSize: 11,
    color: '#64748B',
  },
  resultStat: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#B45309',
  },
  resultPrize: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#16A36A',
  },
  noResultText: {
    fontSize: 11,
    color: '#94A3B8',
    fontStyle: 'italic',
    paddingVertical: 4,
  },
});
