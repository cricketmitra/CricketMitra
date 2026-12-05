import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MobileRoute, navStore } from './lib/navStore';
import { cricketStore } from './lib/cricketStore';
import { offlineScoringDb } from './lib/sqliteStore';
import { authStore } from './lib/authStore';
import InAppUpdaterModal from './components/InAppUpdaterModal';

import MobileHomeScreen from './app/index';
import MobileTournamentsScreen from './app/tournaments';
import MobileLiveScreen from './app/live';
import MobileRankingsScreen from './app/rankings';
import MobileProfileScreen from './app/profile';
import MobileScorerScreen from './app/scorer';
import MobilePlayersScreen from './app/players';

class MobileErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>CricketMitra</Text>
          <Text style={styles.errorMsg}>{this.state.message}</Text>
          <TouchableOpacity
            onPress={() => {
              navStore.navigate('index');
              this.setState({ hasError: false, message: '' });
            }}
            style={styles.reloadBtn}
          >
            <Text style={styles.reloadTxt}>Reload App</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

const ROUTE_TITLES: Record<MobileRoute, string> = {
  index: 'CricketMitra',
  tournaments: 'Tournaments',
  live: 'Live Scorecards',
  rankings: 'Grassroots Leaderboards',
  profile: 'CricketMitra Pass & ID',
  scorer: 'Ground Scorer Console',
  players: 'Player Career Analytics',
};

const TABS: Array<{
  route: MobileRoute;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}> = [
  { route: 'index', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  { route: 'tournaments', label: 'Tournaments', icon: 'trophy-outline', activeIcon: 'trophy' },
  { route: 'live', label: 'Live', icon: 'radio-outline', activeIcon: 'radio' },
  { route: 'rankings', label: 'Top 10', icon: 'podium-outline', activeIcon: 'podium' },
  { route: 'profile', label: 'Profile', icon: 'person-circle-outline', activeIcon: 'person-circle' },
];

export default function App() {
  const [route, setRoute] = useState<MobileRoute>(navStore.getCurrent());

  useEffect(() => {
    authStore.hydrateFromStorage();
    cricketStore.syncFromSupabase();
    const syncTimer = setInterval(() => {
      offlineScoringDb.flushSyncQueue().catch(() => {});
    }, 20000);
    const unsub = navStore.subscribe(setRoute);
    return () => {
      clearInterval(syncTimer);
      unsub();
    };
  }, []);

  const isSubRoute = route === 'scorer' || route === 'players';

  const renderScreen = () => {
    switch (route) {
      case 'tournaments':
        return <MobileTournamentsScreen />;
      case 'live':
        return <MobileLiveScreen />;
      case 'rankings':
        return <MobileRankingsScreen />;
      case 'profile':
        return <MobileProfileScreen />;
      case 'scorer':
        return <MobileScorerScreen />;
      case 'players':
        return <MobilePlayersScreen />;
      case 'index':
      default:
        return <MobileHomeScreen />;
    }
  };

  return (
    <SafeAreaProvider>
      <MobileErrorBoundary>
        <SafeAreaView style={styles.root}>
          <StatusBar style="light" backgroundColor="#102D24" />

          {/* Header */}
          <View style={styles.header}>
            {isSubRoute && (
              <TouchableOpacity
                onPress={() => navStore.navigate('index')}
                style={styles.backBtn}
              >
                <Ionicons name="arrow-back" size={20} color="#F4B942" />
              </TouchableOpacity>
            )}
            <Text style={styles.headerTitle}>{ROUTE_TITLES[route]}</Text>
          </View>

          {/* Active Screen */}
          <View style={styles.body}>{renderScreen()}</View>

          <InAppUpdaterModal />

          {/* Bottom Tab Bar */}
          <View style={styles.tabBar}>
            {TABS.map((tab) => {
              const active = route === tab.route;
              return (
                <TouchableOpacity
                  key={tab.route}
                  style={styles.tabItem}
                  onPress={() => navStore.navigate(tab.route)}
                >
                  <Ionicons
                    name={active ? tab.activeIcon : tab.icon}
                    size={22}
                    color={active ? '#F4B942' : '#A7D4C3'}
                  />
                  <Text
                    style={[
                      styles.tabLabel,
                      { color: active ? '#F4B942' : '#A7D4C3' },
                    ]}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </SafeAreaView>
      </MobileErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#102D24',
  },
  header: {
    backgroundColor: '#102D24',
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#16A36A',
  },
  backBtn: {
    marginRight: 10,
    padding: 4,
  },
  headerTitle: {
    color: '#F4B942',
    fontSize: 18,
    fontWeight: '900',
  },
  body: {
    flex: 1,
    backgroundColor: '#F4F7F5',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#102D24',
    borderTopWidth: 1,
    borderTopColor: '#16A36A',
    height: 62,
    paddingBottom: 6,
    paddingTop: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  errorContainer: {
    flex: 1,
    backgroundColor: '#102D24',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorTitle: {
    color: '#F4B942',
    fontSize: 22,
    fontWeight: '900',
    marginBottom: 8,
  },
  errorMsg: {
    color: '#E2E8F0',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 20,
  },
  reloadBtn: {
    backgroundColor: '#16A36A',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  reloadTxt: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
});
