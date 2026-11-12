import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { authStore, MobileUserProfile, UserRole, SAMPLE_USERS } from '../lib/authStore';
import { offlineScoringDb } from '../lib/sqliteStore';

export default function MobileProfileScreen() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<MobileUserProfile>(
    authStore.getCurrentUser()
  );
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const unsubscribe = authStore.subscribe((user) => {
      setCurrentUser(user);
    });
    offlineScoringDb.getAllPendingCount().then(setPendingCount);
    return unsubscribe;
  }, []);

  const handleSelectRole = (role: UserRole) => {
    authStore.setRole(role);
    setShowRoleModal(false);
    Alert.alert(
      'Role Switched',
      `You are now operating as: ${SAMPLE_USERS[role].name} (${role.toUpperCase()})`
    );
  };

  const handleClearOfflineCache = async () => {
    Alert.alert(
      'Clear Offline Storage',
      'Are you sure you want to clear local SQLite scoring cache?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Cache',
          style: 'destructive',
          onPress: async () => {
            await offlineScoringDb.clearAll();
            setPendingCount(0);
            Alert.alert('Cache Cleared', 'Offline storage has been reset.');
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Digital CricketMitra ID Pass */}
      <View style={styles.digitalCard}>
        <View style={styles.cardHeader}>
          <View style={styles.cardBrand}>
            <Ionicons name="shield" size={16} color="#F4B942" />
            <Text style={styles.brandTitle}>CricketMitra Pass</Text>
          </View>
          <View style={styles.verifiedTag}>
            <Ionicons name="checkmark-circle" size={12} color="#166534" />
            <Text style={styles.verifiedTagText}>VERIFIED</Text>
          </View>
        </View>

        <View style={styles.cardBody}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarLetters}>
              {currentUser.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </Text>
          </View>

          <View style={styles.userInfo}>
            <Text style={styles.userName}>{currentUser.name}</Text>
            <Text style={styles.userRoleBadge}>{currentUser.role.toUpperCase()}</Text>
            <Text style={styles.userIdText}>ID: {currentUser.digitalId}</Text>
            <Text style={styles.userPhoneText}>📱 {currentUser.phone}</Text>
            <Text style={styles.userLocText}>📍 {currentUser.locality}</Text>
          </View>
        </View>

        {/* QR Code Graphic Representation */}
        <View style={styles.qrRow}>
          <View style={styles.qrBox}>
            <Ionicons name="qr-code-outline" size={32} color="#102D24" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.qrTitle}>Digital Player Identity</Text>
            <Text style={styles.qrSub}>
              Ground official scans this QR to record matches & prevent duplicate profiles.
            </Text>
          </View>
        </View>
      </View>

      {/* Inaam Tokens Balance Card */}
      <View style={styles.inaamCard}>
        <View style={styles.inaamLeft}>
          <Text style={styles.inaamLabel}>Inaam Token Balance</Text>
          <Text style={styles.inaamAmount}>{currentUser.inaamTokens} Tokens</Text>
          <Text style={styles.inaamSub}>Earned from verified grassroots matches</Text>
        </View>
        <Ionicons name="ribbon" size={36} color="#F4B942" />
      </View>

      {/* Role Switcher Button */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionHeader}>Switch Active Profile / Role</Text>
        <Text style={styles.sectionDesc}>
          Test CricketMitra from different perspectives (Spectator, Scorer, Captain, Host, Admin).
        </Text>

        <TouchableOpacity
          style={styles.switchRoleBtn}
          onPress={() => setShowRoleModal(true)}
        >
          <Ionicons name="people" size={18} color="#102D24" />
          <Text style={styles.switchRoleBtnText}>
            Current: {currentUser.role.toUpperCase()} (Tap to Switch)
          </Text>
          <Ionicons name="chevron-forward" size={18} color="#64748B" />
        </TouchableOpacity>
      </View>

      {/* Role-Specific Tools */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionHeader}>Role Shortcuts & Permissions</Text>

        {authStore.isAuthorizedForScorer() && (
          <TouchableOpacity
            style={styles.toolRow}
            onPress={() => router.push('/scorer')}
          >
            <View style={[styles.toolIcon, { backgroundColor: '#DCFCE7' }]}>
              <Ionicons name="create-outline" size={20} color="#166534" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.toolTitle}>Ground Scorer Console</Text>
              <Text style={styles.toolSub}>Record live ball-by-ball events with offline SQLite</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.toolRow}
          onPress={() => router.push('/players')}
        >
          <View style={[styles.toolIcon, { backgroundColor: '#E0F2FE' }]}>
            <Ionicons name="search-outline" size={20} color="#0369A1" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.toolTitle}>Player Records & Analytics</Text>
            <Text style={styles.toolSub}>Lifetime match history, grounds, runs, wickets</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.toolRow}
          onPress={() => router.push('/tournaments')}
        >
          <View style={[styles.toolIcon, { backgroundColor: '#FEF3C7' }]}>
            <Ionicons name="trophy-outline" size={20} color="#92400E" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.toolTitle}>Browse & Register Tournaments</Text>
            <Text style={styles.toolSub}>View host rules and register teams</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
        </TouchableOpacity>
      </View>

      {/* App & Storage Settings */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionHeader}>System & Offline Storage</Text>

        <View style={styles.settingItem}>
          <Text style={styles.settingLabel}>Offline SQLite Queue</Text>
          <Text style={styles.settingVal}>
            {pendingCount > 0 ? `${pendingCount} Events Pending` : 'All Synced'}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.clearStorageBtn}
          onPress={handleClearOfflineCache}
        >
          <Ionicons name="trash-outline" size={16} color="#DC2626" />
          <Text style={styles.clearStorageText}>Clear Local Offline Storage</Text>
        </TouchableOpacity>

        <View style={styles.appInfoBox}>
          <Text style={styles.appInfoTitle}>CricketMitra Mobile (Android)</Text>
          <Text style={styles.appInfoSub}>Version 1.0.0 • Package: in.cricketmitra.app</Text>
          <Text style={styles.appInfoSub}>Pure Native React Native / Android Runtime</Text>
        </View>
      </View>

      <View style={{ height: 30 }} />

      {/* Role Selection Modal */}
      <Modal
        visible={showRoleModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowRoleModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Choose Actor Profile</Text>
              <TouchableOpacity onPress={() => setShowRoleModal(false)}>
                <Ionicons name="close" size={24} color="#1E293B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll}>
              {(
                [
                  'spectator',
                  'player',
                  'captain',
                  'scorer',
                  'host',
                  'admin',
                ] as UserRole[]
              ).map((role) => {
                const sample = SAMPLE_USERS[role];
                const isSelected = currentUser.role === role;

                return (
                  <TouchableOpacity
                    key={role}
                    style={[
                      styles.roleOptionCard,
                      isSelected && styles.roleOptionCardActive,
                    ]}
                    onPress={() => handleSelectRole(role)}
                  >
                    <View style={styles.roleOptionTop}>
                      <Text style={styles.roleOptionTitle}>
                        {role.toUpperCase()} • {sample.name}
                      </Text>
                      {isSelected && (
                        <Ionicons name="checkmark-circle" size={18} color="#16A36A" />
                      )}
                    </View>
                    <Text style={styles.roleOptionSub}>
                      {sample.locality} • ID: {sample.digitalId}
                    </Text>
                  </TouchableOpacity>
                );
              })}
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
  digitalCard: {
    backgroundColor: '#102D24',
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#F4B942',
    elevation: 4,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  cardBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandTitle: {
    color: '#F4B942',
    fontWeight: '900',
    fontSize: 14,
  },
  verifiedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 4,
  },
  verifiedTagText: {
    color: '#166534',
    fontSize: 10,
    fontWeight: 'bold',
  },
  cardBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 14,
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F4B942',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarLetters: {
    fontSize: 20,
    fontWeight: '900',
    color: '#102D24',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  userRoleBadge: {
    color: '#F4B942',
    fontSize: 11,
    fontWeight: 'bold',
    marginTop: 2,
  },
  userIdText: {
    color: '#A7D4C3',
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
  userPhoneText: {
    color: '#FFFFFF',
    fontSize: 11,
    marginTop: 2,
  },
  userLocText: {
    color: '#A7D4C3',
    fontSize: 11,
    marginTop: 1,
  },
  qrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    padding: 10,
    gap: 10,
  },
  qrBox: {
    backgroundColor: '#FFFFFF',
    padding: 4,
    borderRadius: 8,
  },
  qrTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  qrSub: {
    fontSize: 10,
    color: '#A7D4C3',
    marginTop: 2,
    lineHeight: 14,
  },
  inaamCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 1,
  },
  inaamLeft: {
    flex: 1,
  },
  inaamLabel: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  inaamAmount: {
    fontSize: 20,
    fontWeight: '900',
    color: '#B45309',
    marginTop: 2,
  },
  inaamSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
    elevation: 1,
  },
  sectionHeader: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#102D24',
    marginBottom: 4,
  },
  sectionDesc: {
    fontSize: 11,
    color: '#64748B',
    marginBottom: 12,
    lineHeight: 16,
  },
  switchRoleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  switchRoleBtnText: {
    flex: 1,
    fontSize: 12,
    fontWeight: 'bold',
    color: '#102D24',
  },
  toolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 12,
  },
  toolIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  toolTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#1E293B',
  },
  toolSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  settingLabel: {
    fontSize: 12,
    color: '#475569',
  },
  settingVal: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#102D24',
  },
  clearStorageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
    gap: 6,
  },
  clearStorageText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#DC2626',
  },
  appInfoBox: {
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  appInfoTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#102D24',
  },
  appInfoSub: {
    fontSize: 10,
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
    maxHeight: '75%',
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
  modalScroll: {
    marginTop: 14,
  },
  roleOptionCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  roleOptionCardActive: {
    borderColor: '#16A36A',
    backgroundColor: '#F0FDF4',
  },
  roleOptionTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  roleOptionTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#102D24',
  },
  roleOptionSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 3,
  },
});
