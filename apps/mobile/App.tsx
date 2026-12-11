import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  BackHandler,
  Image,
  Linking,
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { MobileRoute, navStore, ProfileAction } from './lib/navStore';
import { cricketStore } from './lib/cricketStore';
import { offlineScoringDb } from './lib/sqliteStore';
import { authStore, MobileUserProfile } from './lib/authStore';
import { mobileToast, MobileToastMessage } from './lib/toastStore';
import {
  fetchRoleRelevantNotifications,
  initSystemNotifications,
  pushToAndroidNotificationBar,
  MobileAppNotification,
} from './lib/notificationStore';
import {
  fetchMobileUserAvatar,
  loginMobileAccount,
  requestMobileEmailOtp,
  loginMobileWithEmailOtp,
} from './lib/supabaseMobile';
import InAppUpdaterModal from './components/InAppUpdaterModal';

import MobileHomeScreen from './app/index';
import MobileTournamentsScreen from './app/tournaments';
import MobileLiveScreen from './app/live';
import MobileRankingsScreen from './app/rankings';
import MobileProfileScreen from './app/profile';
import MobileScorerScreen from './app/scorer';
import MobilePlayersScreen from './app/players';
import MobileCmsScreen from './app/cms';
import MobileRoleDashboardScreen from './app/roleDashboard';

class MobileErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string; stack: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '', stack: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      message: error?.message || 'Unexpected error',
      stack: (error?.stack || '').split('\n').slice(0, 6).join('\n'),
    };
  }

  render() {
    if (this.state.hasError) {
      const reportText = `CricketMitra App Error (v1.2.0)\nMessage: ${this.state.message}\n${this.state.stack ? `Stack:\n${this.state.stack}` : ''}`;
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>CricketMitra</Text>
          <Text style={styles.errorMsg}>{this.state.message}</Text>
          <View style={styles.errorActionsRow}>
            <TouchableOpacity
              onPress={() => {
                navStore.navigate('index');
                this.setState({ hasError: false, message: '', stack: '' });
              }}
              style={styles.reloadBtn}
            >
              <Text style={styles.reloadTxt}>Reload App</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                Share.share({ message: reportText }).catch(() => {});
              }}
              style={styles.shareErrBtn}
            >
              <Text style={styles.reloadTxt}>Share Error</Text>
            </TouchableOpacity>
          </View>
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
  cms_dashboard: 'Dashboard Analytics',
  cms_tournaments: 'Tournaments',
  cms_teams: 'Teams',
  cms_players: 'Players',
  cms_matches: 'Matches',
  cms_registrations: 'Registrations',
  cms_accounts: 'Users & Roles',
  cms_settings: 'Settings',
  cms_branding: 'Settings',
  cms_database: 'Settings',
  cms_audit: 'Audit Trail',
  cms_rules: 'Tournament Rules',
  cms_ledger: 'Fees & Ledger',
  cms_sponsors: 'Sponsors',
  cms_auction: 'Player Auction',
  cms_ai: 'AI Match Tools',
  cms_whatsapp: 'WhatsApp Manager',
  captain_dashboard: 'Team Captain Dashboard',
  player_dashboard: 'Player Dashboard',
  edit_profile: 'Edit Profile & Password',
};

type TabItem = {
  route: MobileRoute;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
};

function getTabsForRole(role: string): TabItem[] {
  if (role === 'scorer') {
    return [
      { route: 'index', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
      { route: 'scorer', label: 'Scorer', icon: 'create-outline', activeIcon: 'create' },
      { route: 'live', label: 'Live', icon: 'radio-outline', activeIcon: 'radio' },
      { route: 'tournaments', label: 'Tourneys', icon: 'trophy-outline', activeIcon: 'trophy' },
      { route: 'profile', label: 'Profile', icon: 'person-circle-outline', activeIcon: 'person-circle' },
    ];
  }
  if (role === 'captain') {
    return [
      { route: 'index', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
      { route: 'captain_dashboard', label: 'Team', icon: 'shield-outline', activeIcon: 'shield' },
      { route: 'tournaments', label: 'Tournaments', icon: 'trophy-outline', activeIcon: 'trophy' },
      { route: 'live', label: 'Live', icon: 'radio-outline', activeIcon: 'radio' },
      { route: 'profile', label: 'Profile', icon: 'person-circle-outline', activeIcon: 'person-circle' },
    ];
  }
  if (role === 'player') {
    return [
      { route: 'index', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
      { route: 'player_dashboard', label: 'Dashboard', icon: 'person-outline', activeIcon: 'person' },
      { route: 'players', label: 'Players', icon: 'people-outline', activeIcon: 'people' },
      { route: 'live', label: 'Live', icon: 'radio-outline', activeIcon: 'radio' },
      { route: 'profile', label: 'Profile', icon: 'person-circle-outline', activeIcon: 'person-circle' },
    ];
  }
  return [
    { route: 'index', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
    { route: 'live', label: 'Live', icon: 'radio-outline', activeIcon: 'radio' },
    { route: 'tournaments', label: 'Tournaments', icon: 'trophy-outline', activeIcon: 'trophy' },
    { route: 'rankings', label: 'Top 10', icon: 'podium-outline', activeIcon: 'podium' },
    { route: 'profile', label: 'Profile', icon: 'person-circle-outline', activeIcon: 'person-circle' },
  ];
}

export default function App() {
  const [route, setRoute] = useState<MobileRoute>(navStore.getCurrent());
  const [currentUser, setCurrentUser] = useState<MobileUserProfile>(
    authStore.getCurrentUser()
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerOpenRef = useRef(false);
  useEffect(() => {
    drawerOpenRef.current = drawerOpen;
  }, [drawerOpen]);
  const [authReady, setAuthReady] = useState(false);
  const [gateMethod, setGateMethod] = useState<'password' | 'email_otp'>('password');
  const [gateLoginId, setGateLoginId] = useState('');
  const [gatePassword, setGatePassword] = useState('');
  const [gateEmail, setGateEmail] = useState('');
  const [gateOtp, setGateOtp] = useState('');
  const [gateOtpSent, setGateOtpSent] = useState(false);
  const [gateLoading, setGateLoading] = useState(false);
  const [guestBypass, setGuestBypass] = useState(false);
  const [toast, setToast] = useState<MobileToastMessage | null>(null);
  const [notifications, setNotifications] = useState<MobileAppNotification[]>([]);
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const notifModalRef = useRef(false);
  useEffect(() => {
    notifModalRef.current = notifModalOpen;
  }, [notifModalOpen]);

  useEffect(() => {
    offlineScoringDb.initDatabase().catch(() => {});
    navStore.hydrateRoute();
    authStore.hydrateFromStorage().finally(async () => {
      setAuthReady(true);
      const u = authStore.getCurrentUser();
      if (u && u.role !== 'spectator' && !u.avatarUrl) {
        const key =
          u.username || (u.digitalId ? u.digitalId.toLowerCase() : '') || u.id;
        const cloudAvatar = key ? await fetchMobileUserAvatar(key) : null;
        if (cloudAvatar) {
          authStore.setUserProfile({ ...u, avatarUrl: cloudAvatar });
        }
      }
    });
    cricketStore.syncFromSupabase();
    const syncTimer = setInterval(() => {
      if (AppState.currentState === 'active') {
        offlineScoringDb.flushSyncQueue().catch(() => {});
      }
    }, 20000);
    const notifTimer = setInterval(() => {
      if (AppState.currentState === 'active') {
        fetchRoleRelevantNotifications(authStore.getCurrentUser().role)
          .then((items) => {
            setNotifications(items);
            if (items.length > 0) {
              pushToAndroidNotificationBar(items[0].id, items[0].title, items[0].body);
            }
          })
          .catch(() => {});
      }
    }, 60000);
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        cricketStore.syncFromSupabase();
        offlineScoringDb.flushSyncQueue().catch(() => {});
      }
    });
    const unsubNav = navStore.subscribe(setRoute);
    const unsubAuth = authStore.subscribe(setCurrentUser);
    const unsubToast = mobileToast.subscribe(setToast);

    let origAlert: typeof Alert.alert | null = null;
    try {
      const desc = Object.getOwnPropertyDescriptor(Alert, 'alert');
      if (!desc || desc.writable) {
        origAlert = Alert.alert;
        const baseAlert = origAlert;
        Alert.alert = ((title: string, message?: string, buttons?: any, options?: any) => {
          const lower = `${title} ${message || ''}`.toLowerCase();
          const isErr =
            lower.includes('fail') ||
            lower.includes('error') ||
            lower.includes('invalid') ||
            lower.includes('missing') ||
            lower.includes('locked') ||
            lower.includes('deactivated') ||
            lower.includes('cannot');
          mobileToast.show(isErr ? 'error' : 'success', title, message);
          if (Array.isArray(buttons) && buttons.length > 0) {
            baseAlert(title, message, buttons, options);
          }
        }) as typeof Alert.alert;
      }
    } catch {
      // Ignore if Alert.alert is non-writable on strict Hermes builds
    }

    initSystemNotifications().catch(() => {});
    fetchRoleRelevantNotifications(authStore.getCurrentUser().role)
      .then((items) => {
        setNotifications(items);
        if (items.length > 0) {
          pushToAndroidNotificationBar(items[0].id, items[0].title, items[0].body);
        }
      })
      .catch(() => {});

    const handleDeepLink = (url: string | null) => {
      if (!url) return;
      const lower = url.toLowerCase();
      if (lower.includes('scorer')) navStore.navigate('scorer');
      else if (lower.includes('live') || lower.includes('match')) navStore.navigate('live');
      else if (lower.includes('tournament')) navStore.navigate('tournaments');
      else if (lower.includes('ranking')) navStore.navigate('rankings');
      else if (lower.includes('player')) navStore.navigate('players');
    };
    Linking.getInitialURL().then(handleDeepLink).catch(() => {});
    const linkSub = Linking.addEventListener('url', ({ url }) => handleDeepLink(url));

    let lastBackPress = 0;
    const backSub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (notifModalRef.current) {
        setNotifModalOpen(false);
        return true;
      }
      if (drawerOpenRef.current) {
        setDrawerOpen(false);
        return true;
      }
      if (navStore.goBack()) {
        return true;
      }
      const now = Date.now();
      if (now - lastBackPress < 2000) {
        return false; // exit app on double-back from Home
      }
      lastBackPress = now;
      if (Platform.OS === 'android') {
        ToastAndroid.show('Press back again to exit CricketMitra', ToastAndroid.SHORT);
      }
      return true;
    });

    return () => {
      clearInterval(syncTimer);
      clearInterval(notifTimer);
      appStateSub.remove();
      backSub.remove();
      unsubNav();
      unsubAuth();
      unsubToast();
      if (origAlert) {
        try {
          Alert.alert = origAlert;
        } catch {}
      }
      linkSub.remove();
    };
  }, []);

  const openActionFromDrawer = (action: ProfileAction) => {
    setDrawerOpen(false);
    navStore.openProfileAction(action);
  };

  const navigateFromDrawer = (target: MobileRoute) => {
    setDrawerOpen(false);
    navStore.navigate(target);
  };

  const isSubRoute = !getTabsForRole(currentUser.role).some((t) => t.route === route);

  const renderScreen = () => {
    const role = currentUser.role;
    const isAdmin = role === 'admin';
    const isHostOrAdmin = role === 'admin' || role === 'host';
    const isScorerOrAdmin = role === 'scorer' || role === 'admin';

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
        return isScorerOrAdmin ? <MobileScorerScreen /> : <MobileHomeScreen />;
      case 'players':
        return <MobilePlayersScreen />;
      case 'cms_dashboard':
        return isHostOrAdmin ? <MobileCmsScreen section="dashboard" /> : <MobileHomeScreen />;
      case 'cms_tournaments':
        return isHostOrAdmin ? <MobileCmsScreen section="tournaments" /> : <MobileHomeScreen />;
      case 'cms_teams':
        return isAdmin ? <MobileCmsScreen section="teams" /> : <MobileHomeScreen />;
      case 'cms_players':
        return isAdmin ? <MobileCmsScreen section="players" /> : <MobileHomeScreen />;
      case 'cms_matches':
        return isHostOrAdmin ? <MobileCmsScreen section="matches" /> : <MobileHomeScreen />;
      case 'cms_registrations':
        return isHostOrAdmin ? <MobileCmsScreen section="registrations" /> : <MobileHomeScreen />;
      case 'cms_accounts':
        return isHostOrAdmin ? <MobileCmsScreen section="accounts" /> : <MobileHomeScreen />;
      case 'cms_settings':
        return isHostOrAdmin ? <MobileCmsScreen section="settings" /> : <MobileCmsScreen section="edit_profile" />;
      case 'cms_branding':
        return isAdmin ? <MobileCmsScreen section="settings" initialSettingsTab="branding" /> : <MobileHomeScreen />;
      case 'cms_database':
        return isAdmin ? <MobileCmsScreen section="settings" initialSettingsTab="database" /> : <MobileHomeScreen />;
      case 'cms_audit':
        return isAdmin ? <MobileCmsScreen section="audit" /> : <MobileHomeScreen />;
      case 'cms_rules':
        return isHostOrAdmin ? <MobileCmsScreen section="rules" /> : <MobileHomeScreen />;
      case 'cms_ledger':
        return isHostOrAdmin ? <MobileCmsScreen section="ledger" /> : <MobileHomeScreen />;
      case 'cms_sponsors':
      case 'cms_auction':
      case 'cms_ai':
      case 'cms_whatsapp':
        return isHostOrAdmin ? (
          <MobileCmsScreen section={route === 'cms_sponsors' ? 'sponsors' : route === 'cms_auction' ? 'auction' : route === 'cms_ai' ? 'ai_tools' : 'whatsapp'} />
        ) : (
          <MobileHomeScreen />
        );
      case 'captain_dashboard':
        return role === 'captain' || role === 'admin'
          ? <MobileRoleDashboardScreen mode="captain" />
          : <MobileHomeScreen />;
      case 'player_dashboard':
        return role === 'player' || role === 'admin'
          ? <MobileRoleDashboardScreen mode="player" />
          : <MobileHomeScreen />;
      case 'edit_profile':
        return <MobileCmsScreen section="edit_profile" />;
      case 'index':
      default:
        return <MobileHomeScreen />;
    }
  };

  if (authReady && currentUser.role === 'spectator' && !guestBypass) {
    return (
      <SafeAreaProvider>
        <MobileErrorBoundary>
          <SafeAreaView style={styles.root}>
            <StatusBar style="light" backgroundColor="#102D24" />
            <ScrollView
              contentContainerStyle={{
                flexGrow: 1,
                justifyContent: 'center',
                padding: 24,
                backgroundColor: '#102D24',
              }}
            >
              <View style={{ alignItems: 'center', marginBottom: 24 }}>
                <Image
                  source={require('./assets/icon.png')}
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: 18,
                    marginBottom: 12,
                  }}
                  resizeMode="contain"
                />
                <Text style={{ fontSize: 26, fontWeight: '900', color: '#FFFFFF', letterSpacing: 0.5 }}>
                  Cricket<Text style={{ color: '#F4B942' }}>Mitra</Text>
                </Text>
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#86EFAC', marginTop: 2 }}>
                  Your Cricket, Your Community
                </Text>
                <Text style={{ fontSize: 12, color: '#A7F3D0', marginTop: 8, textAlign: 'center' }}>
                  Sign in with your Email ID, Mobile Number, or Login ID
                </Text>
              </View>

              <View
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: 20,
                  padding: 20,
                  gap: 12,
                }}
              >
                <View style={{ flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 12, padding: 4 }}>
                  <TouchableOpacity
                    onPress={() => setGateMethod('password')}
                    style={{
                      flex: 1,
                      paddingVertical: 8,
                      borderRadius: 9,
                      backgroundColor: gateMethod === 'password' ? '#FFFFFF' : 'transparent',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: gateMethod === 'password' ? '#102D24' : '#64748B' }}>
                      Email/Mobile & Pass
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setGateMethod('email_otp')}
                    style={{
                      flex: 1,
                      paddingVertical: 8,
                      borderRadius: 9,
                      backgroundColor: gateMethod === 'email_otp' ? '#FFFFFF' : 'transparent',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: gateMethod === 'email_otp' ? '#102D24' : '#64748B' }}>
                      Email & OTP
                    </Text>
                  </TouchableOpacity>
                </View>

                {gateMethod === 'password' ? (
                  <>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#334155' }}>
                      EMAIL ID, MOBILE NUMBER, OR LOGIN ID
                    </Text>
                    <TextInput
                      style={{
                        backgroundColor: '#F8FAFC',
                        borderWidth: 1,
                        borderColor: '#CBD5E1',
                        borderRadius: 12,
                        padding: 12,
                        color: '#0F172A',
                      }}
                      placeholder="Enter email or mobile number"
                      value={gateLoginId}
                      onChangeText={setGateLoginId}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="email-address"
                    />

                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#334155' }}>
                      PASSWORD
                    </Text>
                    <TextInput
                      style={{
                        backgroundColor: '#F8FAFC',
                        borderWidth: 1,
                        borderColor: '#CBD5E1',
                        borderRadius: 12,
                        padding: 12,
                        color: '#0F172A',
                      }}
                      placeholder="Enter your Password"
                      value={gatePassword}
                      onChangeText={setGatePassword}
                      secureTextEntry
                    />

                    <TouchableOpacity
                      disabled={gateLoading}
                      onPress={async () => {
                        setGateLoading(true);
                        const res = await loginMobileAccount(gateLoginId, gatePassword);
                        setGateLoading(false);
                        if (res.success && res.user) {
                          authStore.setUserProfile({
                            id: res.user.id,
                            username: res.user.username,
                            name: res.user.name,
                            phone: res.user.phone,
                            role: res.user.role,
                            locality: res.user.locality || 'Godda, Jharkhand',
                            baseGround: 'CricketMitra Ground',
                            digitalId: res.user.digitalId,
                            inaamTokens: 0,
                            teams: res.user.teams,
                            avatarUrl: res.user.avatarUrl,
                          });
                          setGatePassword('');
                          setGuestBypass(false);
                        } else {
                          Alert.alert('Sign In Failed', res.error || 'Invalid Login ID or Password');
                        }
                      }}
                      style={{
                        backgroundColor: '#16A36A',
                        paddingVertical: 14,
                        borderRadius: 12,
                        alignItems: 'center',
                        marginTop: 6,
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '900' }}>
                        {gateLoading ? 'Signing In...' : 'Sign In'}
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#334155' }}>
                      REGISTERED EMAIL ID
                    </Text>
                    <TextInput
                      style={{
                        backgroundColor: '#F8FAFC',
                        borderWidth: 1,
                        borderColor: '#CBD5E1',
                        borderRadius: 12,
                        padding: 12,
                        color: '#0F172A',
                      }}
                      placeholder="Enter registered email address"
                      value={gateEmail}
                      onChangeText={setGateEmail}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="email-address"
                      editable={!gateOtpSent}
                    />
                    {gateOtpSent && (
                      <>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: '#334155' }}>
                          6-DIGIT OTP
                        </Text>
                        <TextInput
                          style={{
                            backgroundColor: '#F8FAFC',
                            borderWidth: 1,
                            borderColor: '#CBD5E1',
                            borderRadius: 12,
                            padding: 12,
                            color: '#0F172A',
                          }}
                          placeholder="Enter 6-digit OTP"
                          value={gateOtp}
                          onChangeText={setGateOtp}
                          keyboardType="number-pad"
                          maxLength={6}
                        />
                        <TouchableOpacity
                          onPress={() => {
                            setGateOtpSent(false);
                            setGateOtp('');
                          }}
                        >
                          <Text style={{ color: '#16A36A', fontSize: 12, fontWeight: '700' }}>
                            Change Email ID
                          </Text>
                        </TouchableOpacity>
                      </>
                    )}
                    <TouchableOpacity
                      disabled={gateLoading}
                      onPress={async () => {
                        setGateLoading(true);
                        if (!gateOtpSent) {
                          const reqRes = await requestMobileEmailOtp(gateEmail);
                          setGateLoading(false);
                          if (reqRes.success) {
                            setGateOtpSent(true);
                            Alert.alert('OTP Sent', `A 6-digit OTP has been sent to ${gateEmail.trim()}.`);
                          } else {
                            Alert.alert('OTP Error', reqRes.error || 'Failed to send OTP.');
                          }
                        } else {
                          const res = await loginMobileWithEmailOtp(gateEmail, gateOtp);
                          setGateLoading(false);
                          if (res.success && res.user) {
                            authStore.setUserProfile({
                              id: res.user.id,
                              username: res.user.username,
                              name: res.user.name,
                              phone: res.user.phone,
                              role: res.user.role,
                              locality: res.user.locality || 'Godda, Jharkhand',
                              baseGround: 'CricketMitra Ground',
                              digitalId: res.user.digitalId,
                              inaamTokens: 0,
                              teams: res.user.teams,
                              avatarUrl: res.user.avatarUrl,
                            });
                            setGateEmail('');
                            setGateOtp('');
                            setGateOtpSent(false);
                            setGuestBypass(false);
                          } else {
                            Alert.alert('Verification Failed', res.error || 'Invalid or expired OTP.');
                          }
                        }
                      }}
                      style={{
                        backgroundColor: '#16A36A',
                        paddingVertical: 14,
                        borderRadius: 12,
                        alignItems: 'center',
                        marginTop: 6,
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '900' }}>
                        {gateLoading ? 'Please wait...' : gateOtpSent ? 'Verify OTP & Sign In' : 'Send OTP'}
                      </Text>
                    </TouchableOpacity>
                  </>
                )}

                <TouchableOpacity
                  onPress={() => {
                    setGuestBypass(true);
                    navStore.openProfileAction('register');
                  }}
                  style={{
                    backgroundColor: '#ECFDF5',
                    borderWidth: 1,
                    borderColor: '#16A36A',
                    paddingVertical: 12,
                    borderRadius: 12,
                    alignItems: 'center',
                    marginTop: 8,
                  }}
                >
                  <Text style={{ color: '#102D24', fontSize: 13, fontWeight: '900' }}>
                    New User? Register (Organizer / Captain)
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setGuestBypass(true)}
                  style={{
                    paddingVertical: 10,
                    alignItems: 'center',
                    marginTop: 4,
                  }}
                >
                  <Text style={{ color: '#64748B', fontSize: 12, fontWeight: '700' }}>
                    Continue as Guest Viewer →
                  </Text>
                </TouchableOpacity>
              </View>

              <Text
                style={{
                  color: '#F4B942',
                  fontSize: 11,
                  fontWeight: '800',
                  textAlign: 'center',
                  marginTop: 24,
                }}
              >
                Developed &amp; Designed by Muzaffar Iqbal Ishaati
              </Text>
            </ScrollView>
            <InAppUpdaterModal />

          {/* Role-Relevant Notifications Modal */}
          <Modal
            visible={notifModalOpen}
            transparent
            animationType="slide"
            onRequestClose={() => setNotifModalOpen(false)}
          >
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}>
              <View style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '75%', padding: 18 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <View>
                    <Text style={{ fontSize: 16, fontWeight: '900', color: '#102D24' }}>
                      Notifications ({String(currentUser.role) === 'host' ? 'Organizer' : currentUser.role.toUpperCase()})
                    </Text>
                    <Text style={{ fontSize: 11, color: '#64748B' }}>Updates relevant to your account role</Text>
                  </View>
                  <TouchableOpacity onPress={() => setNotifModalOpen(false)}>
                    <Ionicons name="close" size={24} color="#1E293B" />
                  </TouchableOpacity>
                </View>
                <ScrollView>
                  {notifications.length === 0 ? (
                    <Text style={{ textAlign: 'center', color: '#64748B', fontSize: 12, paddingVertical: 24 }}>
                      No new notifications right now.
                    </Text>
                  ) : (
                    notifications.map((n) => (
                      <View
                        key={n.id}
                        style={{
                          padding: 12,
                          borderRadius: 14,
                          backgroundColor: '#F8FAFC',
                          borderWidth: 1,
                          borderColor: '#E2E8F0',
                          marginBottom: 8,
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '900', color: '#102D24' }}>{n.title}</Text>
                        <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>{n.body}</Text>
                        <Text style={{ fontSize: 9, color: '#94A3B8', marginTop: 4 }}>
                          {new Date(n.time).toLocaleString('en-IN')}
                        </Text>
                      </View>
                    ))
                  )}
                </ScrollView>
              </View>
            </View>
          </Modal>

          {/* Global Floating Success/Error Toast */}
          {toast && (
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => mobileToast.dismiss()}
              style={{
                position: 'absolute',
                top: 56,
                left: 14,
                right: 14,
                zIndex: 9999,
                borderRadius: 16,
                padding: 12,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                backgroundColor: toast.type === 'error' ? '#7F1D1D' : toast.type === 'success' ? '#102D24' : '#0F172A',
                borderWidth: 1.5,
                borderColor: toast.type === 'error' ? '#EF4444' : '#16A36A',
                shadowColor: '#000',
                shadowOpacity: 0.25,
                shadowRadius: 10,
                elevation: 10,
              }}
            >
              <Ionicons
                name={toast.type === 'error' ? 'alert-circle' : 'checkmark-circle'}
                size={20}
                color={toast.type === 'error' ? '#FCA5A5' : '#4ADE80'}
              />
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>{toast.title}</Text>
                {toast.reason ? (
                  <Text style={{ color: '#E2E8F0', fontSize: 11, marginTop: 2 }}>{toast.reason}</Text>
                ) : null}
              </View>
            </TouchableOpacity>
          )}
          </SafeAreaView>
        </MobileErrorBoundary>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <MobileErrorBoundary>
        <SafeAreaView style={styles.root}>
          <StatusBar style="light" backgroundColor="#102D24" />

          {/* Header with Hamburger Menu & Website Brand Logo */}
          <View style={styles.header}>
            <TouchableOpacity
              onPress={() => setDrawerOpen(true)}
              style={{ marginRight: 10, padding: 6, backgroundColor: '#163D31', borderRadius: 10 }}
              accessibilityLabel="Open Menu"
            >
              <Ionicons name="menu" size={24} color="#F4B942" />
            </TouchableOpacity>
            <Image
              source={require('./assets/icon.png')}
              style={{ width: 32, height: 32, borderRadius: 8, marginRight: 8 }}
              resizeMode="contain"
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle} numberOfLines={1}>
                Cricket<Text style={{ color: '#F4B942' }}>Mitra</Text>
              </Text>
              <Text style={{ color: '#86EFAC', fontSize: 10, fontWeight: '700' }} numberOfLines={1}>
                {route === 'index' ? 'Your Cricket, Your Community' : ROUTE_TITLES[route]}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                fetchRoleRelevantNotifications(currentUser.role)
                  .then(setNotifications)
                  .catch(() => {});
                setNotifModalOpen(true);
              }}
              style={{
                marginRight: 8,
                padding: 6,
                borderRadius: 10,
                backgroundColor: '#163D31',
                position: 'relative',
              }}
              accessibilityLabel="Notifications"
            >
              <Ionicons name="notifications-outline" size={19} color="#F4B942" />
              {notifications.length > 0 && (
                <View
                  style={{
                    position: 'absolute',
                    top: 2,
                    right: 2,
                    backgroundColor: '#EF4444',
                    borderRadius: 99,
                    minWidth: 14,
                    height: 14,
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingHorizontal: 3,
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 8, fontWeight: '900' }}>
                    {notifications.length > 9 ? '9+' : notifications.length}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navStore.navigate('profile')}
              style={{
                backgroundColor: currentUser.role === 'spectator' ? '#16A36A' : '#F4B942',
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 10,
              }}
            >
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: '900',
                  color: currentUser.role === 'spectator' ? '#FFFFFF' : '#102D24',
                }}
              >
                {currentUser.role === 'spectator' ? 'SIGN IN' : currentUser.role === 'host' ? 'ORGANIZER' : currentUser.role.toUpperCase()}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Hamburger Role-Wise Navigation Drawer */}
          <Modal
            visible={drawerOpen}
            animationType="fade"
            transparent={true}
            onRequestClose={() => setDrawerOpen(false)}
          >
            <View style={{ flex: 1, flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.55)' }}>
              <View style={{ width: '82%', maxWidth: 340, backgroundColor: '#FFFFFF', height: '100%' }}>
                <View style={{ backgroundColor: '#102D24', paddingTop: 42, paddingBottom: 20, paddingHorizontal: 16 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                      <View
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 22,
                          backgroundColor: '#F4B942',
                          alignItems: 'center',
                          justifyContent: 'center',
                          overflow: 'hidden',
                        }}
                      >
                        {currentUser.avatarUrl ? (
                          <Image
                            source={{ uri: currentUser.avatarUrl }}
                            style={{ width: '100%', height: '100%' }}
                            resizeMode="cover"
                          />
                        ) : (
                          <Text style={{ color: '#102D24', fontSize: 16, fontWeight: '900' }}>
                            {currentUser.name
                              .split(' ')
                              .map((n) => n[0])
                              .join('')
                              .slice(0, 2)
                              .toUpperCase()}
                          </Text>
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '900' }} numberOfLines={1}>
                          {currentUser.name}
                        </Text>
                        <Text style={{ color: '#86EFAC', fontSize: 11, fontWeight: '800', marginTop: 2 }}>
                          {currentUser.role === 'spectator' ? 'GUEST VIEWER' : currentUser.role === 'host' ? 'ORGANIZER' : currentUser.role.toUpperCase()}
                        </Text>
                      </View>
                    </View>
                    <TouchableOpacity onPress={() => setDrawerOpen(false)} style={{ padding: 4 }}>
                      <Ionicons name="close" size={24} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                </View>

                <ScrollView style={{ flex: 1, backgroundColor: '#FFFFFF' }} contentContainerStyle={{ padding: 14, paddingBottom: 48 }}>
                  {currentUser.role === 'spectator' ? (
                    <TouchableOpacity
                      onPress={() => openActionFromDrawer('sign_in')}
                      style={{ backgroundColor: '#16A36A', padding: 12, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 }}
                    >
                      <Ionicons name="log-in-outline" size={20} color="#FFFFFF" />
                      <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: 13 }}>
                        Sign In (Admin / Organizer / Scorer / Captain)
                      </Text>
                    </TouchableOpacity>
                  ) : null}

                  {currentUser.role === 'admin' && (
                    <View style={{ marginBottom: 14 }}>
                      <Text style={{ fontSize: 11, fontWeight: '900', color: '#DC2626', marginBottom: 6 }}>
                        ADMIN CMS
                      </Text>
                      {[
                        { label: 'Dashboard', icon: 'grid-outline' as const, target: 'cms_dashboard' as MobileRoute },
                        { label: 'Tournaments', icon: 'trophy-outline' as const, target: 'cms_tournaments' as MobileRoute },
                        { label: 'Teams', icon: 'shield-outline' as const, target: 'cms_teams' as MobileRoute },
                        { label: 'Players', icon: 'people-outline' as const, target: 'cms_players' as MobileRoute },
                        { label: 'Matches', icon: 'calendar-outline' as const, target: 'cms_matches' as MobileRoute },
                        { label: 'Users & Roles', icon: 'key-outline' as const, target: 'cms_accounts' as MobileRoute },
                        { label: 'Audit Trail', icon: 'list-outline' as const, target: 'cms_audit' as MobileRoute },
                        { label: 'Settings', icon: 'settings-outline' as const, target: 'cms_settings' as MobileRoute },
                      ].map((item) => {
                        const isActive = route === item.target;
                        return (
                          <TouchableOpacity
                            key={item.target}
                            onPress={() => navigateFromDrawer(item.target)}
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 10,
                              paddingVertical: 10,
                              paddingHorizontal: 8,
                              borderRadius: 10,
                              backgroundColor: isActive ? '#ECFDF5' : 'transparent',
                              borderBottomWidth: 1,
                              borderBottomColor: '#F1F5F9',
                            }}
                          >
                            <Ionicons name={item.icon} size={18} color={isActive ? '#16A36A' : '#102D24'} />
                            <Text style={{ fontSize: 13, fontWeight: isActive ? '900' : '700', color: isActive ? '#102D24' : '#0F172A' }}>
                              {item.label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}

                  {currentUser.role === 'host' && (
                    <View style={{ marginBottom: 14 }}>
                      <Text style={{ fontSize: 11, fontWeight: '900', color: '#B45309', marginBottom: 6 }}>
                        TOURNAMENT ORGANIZER
                      </Text>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('cms_dashboard')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="grid-outline" size={18} color="#102D24" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Overview</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('cms_tournaments')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="trophy-outline" size={18} color="#102D24" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>My Tournaments</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('cms_registrations')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="checkmark-done-outline" size={18} color="#102D24" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Team Approvals</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => openActionFromDrawer('host_schedule_match')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="calendar-outline" size={18} color="#102D24" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Match Schedule</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('cms_accounts')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="person-add-outline" size={18} color="#102D24" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Ground Scorers</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('cms_rules')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="options-outline" size={18} color="#102D24" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Tournament Rules</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('cms_ledger')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="wallet-outline" size={18} color="#16A36A" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Fees &amp; Ledger</Text>
                      </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => navigateFromDrawer('cms_sponsors')}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                        >
                          <Ionicons name="briefcase-outline" size={18} color="#102D24" />
                          <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Sponsor Deck</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => navigateFromDrawer('cms_auction')}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                        >
                          <Ionicons name="hammer-outline" size={18} color="#B45309" />
                          <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Player Auction</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => navigateFromDrawer('cms_ai')}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                        >
                          <Ionicons name="sparkles-outline" size={18} color="#7C3AED" />
                          <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>AI Match Tools</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => navigateFromDrawer('cms_whatsapp')}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                        >
                          <Ionicons name="logo-whatsapp" size={18} color="#25D366" />
                          <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>WhatsApp Manager</Text>
                        </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('live')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="radio-outline" size={18} color="#DC2626" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Live Matches</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('cms_settings')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="settings-outline" size={18} color="#102D24" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Tools &amp; Settings</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {currentUser.role === 'scorer' && (
                    <View style={{ marginBottom: 14 }}>
                      <Text style={{ fontSize: 11, fontWeight: '900', color: '#16A36A', marginBottom: 6 }}>
                        SCORER PANEL
                      </Text>
                      <TouchableOpacity
                        onPress={() => openActionFromDrawer('scorer_dashboard')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="grid-outline" size={18} color="#102D24" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Dashboard</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('scorer')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="create-outline" size={18} color="#16A36A" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Ground Scorer Console</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('live')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="radio-outline" size={18} color="#DC2626" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Live Matches</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('edit_profile')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="settings-outline" size={18} color="#102D24" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Settings</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {currentUser.role === 'captain' && (
                    <View style={{ marginBottom: 14 }}>
                      <Text style={{ fontSize: 11, fontWeight: '900', color: '#0369A1', marginBottom: 6 }}>
                        TEAM CAPTAIN
                      </Text>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('captain_dashboard')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="grid-outline" size={18} color="#102D24" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Team Overview</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('captain_dashboard')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="people-outline" size={18} color="#16A36A" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>My Squad &amp; Player Profiles</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('captain_dashboard')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="list-outline" size={18} color="#0369A1" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Playing XI &amp; Toss</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('tournaments')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="trophy-outline" size={18} color="#D97706" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Joined Tournaments</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('live')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="radio-outline" size={18} color="#DC2626" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Team Matches</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('edit_profile')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="shield-checkmark-outline" size={18} color="#102D24" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Team Profile &amp; Settings</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {currentUser.role === 'player' && (
                    <View style={{ marginBottom: 14 }}>
                      <Text style={{ fontSize: 11, fontWeight: '900', color: '#7C3AED', marginBottom: 6 }}>
                        PLAYER PANEL
                      </Text>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('player_dashboard')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="grid-outline" size={18} color="#102D24" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Player Dashboard</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('players')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="analytics-outline" size={18} color="#0369A1" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Career Stats & History</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('live')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="radio-outline" size={18} color="#DC2626" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Live Matches</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {currentUser.role === 'spectator' && (
                    <View style={{ marginBottom: 14 }}>
                      <Text style={{ fontSize: 11, fontWeight: '900', color: '#0369A1', marginBottom: 6 }}>
                        SPECTATOR &amp; FAN
                      </Text>
                      {[
                        { label: 'Live Matches', icon: 'radio-outline' as const, route: 'live' as const },
                        { label: 'Tournaments', icon: 'trophy-outline' as const, route: 'tournaments' as const },
                        { label: 'Top 10 Rankings', icon: 'podium-outline' as const, route: 'rankings' as const },
                        { label: 'Players Directory', icon: 'people-outline' as const, route: 'players' as const },
                      ].map((item) => (
                        <TouchableOpacity
                          key={item.route}
                          onPress={() => navigateFromDrawer(item.route)}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                        >
                          <Ionicons name={item.icon} size={18} color="#0369A1" />
                          <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>{item.label}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}

                  {currentUser.role !== 'spectator' && (
                    <View style={{ marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E2E8F0', gap: 6 }}>
                      <Text style={{ fontSize: 11, fontWeight: '900', color: '#64748B', marginBottom: 4 }}>
                        ACCOUNT
                      </Text>
                      <TouchableOpacity
                        onPress={() => navigateFromDrawer('edit_profile')}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}
                      >
                        <Ionicons name="person-outline" size={18} color="#7C3AED" />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>
                          Edit Profile &amp; Password
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          authStore.logout();
                          setGuestBypass(false);
                          setDrawerOpen(false);
                        }}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, backgroundColor: '#FEE2E2', paddingHorizontal: 12, borderRadius: 10, marginTop: 6 }}
                      >
                        <Ionicons name="log-out-outline" size={18} color="#DC2626" />
                        <Text style={{ fontSize: 13, fontWeight: '800', color: '#DC2626' }}>Logout</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  <View style={{ marginTop: 18, marginBottom: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E2E8F0', alignItems: 'center' }}>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#102D24', textAlign: 'center' }}>
                      Developed &amp; Designed by Muzaffar Iqbal Ishaati
                    </Text>
                  </View>
                </ScrollView>
              </View>
              <TouchableOpacity style={{ flex: 1 }} onPress={() => setDrawerOpen(false)} />
            </View>
          </Modal>

          {/* Active Screen */}
          <View style={styles.body}>{renderScreen()}</View>

          <InAppUpdaterModal />

          {/* Role-Relevant Notifications Modal */}
          <Modal
            visible={notifModalOpen}
            transparent
            animationType="slide"
            onRequestClose={() => setNotifModalOpen(false)}
          >
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}>
              <View style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '75%', padding: 18 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <View>
                    <Text style={{ fontSize: 16, fontWeight: '900', color: '#102D24' }}>
                      Notifications ({String(currentUser.role) === 'host' ? 'Organizer' : currentUser.role.toUpperCase()})
                    </Text>
                    <Text style={{ fontSize: 11, color: '#64748B' }}>Updates relevant to your account role</Text>
                  </View>
                  <TouchableOpacity onPress={() => setNotifModalOpen(false)}>
                    <Ionicons name="close" size={24} color="#1E293B" />
                  </TouchableOpacity>
                </View>
                <ScrollView>
                  {notifications.length === 0 ? (
                    <Text style={{ textAlign: 'center', color: '#64748B', fontSize: 12, paddingVertical: 24 }}>
                      No new notifications right now.
                    </Text>
                  ) : (
                    notifications.map((n) => (
                      <View
                        key={n.id}
                        style={{
                          padding: 12,
                          borderRadius: 14,
                          backgroundColor: '#F8FAFC',
                          borderWidth: 1,
                          borderColor: '#E2E8F0',
                          marginBottom: 8,
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '900', color: '#102D24' }}>{n.title}</Text>
                        <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>{n.body}</Text>
                        <Text style={{ fontSize: 9, color: '#94A3B8', marginTop: 4 }}>
                          {new Date(n.time).toLocaleString('en-IN')}
                        </Text>
                      </View>
                    ))
                  )}
                </ScrollView>
              </View>
            </View>
          </Modal>

          {/* Global Floating Success/Error Toast */}
          {toast && (
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => mobileToast.dismiss()}
              style={{
                position: 'absolute',
                top: 56,
                left: 14,
                right: 14,
                zIndex: 9999,
                borderRadius: 16,
                padding: 12,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                backgroundColor: toast.type === 'error' ? '#7F1D1D' : toast.type === 'success' ? '#102D24' : '#0F172A',
                borderWidth: 1.5,
                borderColor: toast.type === 'error' ? '#EF4444' : '#16A36A',
                shadowColor: '#000',
                shadowOpacity: 0.25,
                shadowRadius: 10,
                elevation: 10,
              }}
            >
              <Ionicons
                name={toast.type === 'error' ? 'alert-circle' : 'checkmark-circle'}
                size={20}
                color={toast.type === 'error' ? '#FCA5A5' : '#4ADE80'}
              />
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>{toast.title}</Text>
                {toast.reason ? (
                  <Text style={{ color: '#E2E8F0', fontSize: 11, marginTop: 2 }}>{toast.reason}</Text>
                ) : null}
              </View>
            </TouchableOpacity>
          )}

          {/* Bottom Tab Bar (Role-Relevant) */}
          <View style={styles.tabBar}>
            {getTabsForRole(currentUser.role).map((tab) => {
              const active = route === tab.route;
              return (
                <TouchableOpacity
                  key={tab.route}
                  style={styles.tabItem}
                  onPress={() => navStore.navigate(tab.route)}
                >
                  <View
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 4,
                      borderRadius: 16,
                      backgroundColor: active ? '#ECFDF5' : 'transparent',
                      alignItems: 'center',
                    }}
                  >
                    <Ionicons
                      name={active ? tab.activeIcon : tab.icon}
                      size={21}
                      color={active ? '#16A36A' : '#64748B'}
                    />
                  </View>
                  <Text
                    style={[
                      styles.tabLabel,
                      { color: active ? '#16A36A' : '#64748B', fontWeight: active ? '900' : '700' },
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
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
  },
  body: {
    flex: 1,
    backgroundColor: '#F4F7F5',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    height: 66,
    paddingBottom: 6,
    paddingTop: 6,
    elevation: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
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
  errorActionsRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  reloadBtn: {
    backgroundColor: '#16A36A',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  shareErrBtn: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#475569',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  reloadTxt: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
});
