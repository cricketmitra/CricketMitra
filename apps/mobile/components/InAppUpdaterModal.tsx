import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  NativeEventEmitter,
  NativeModules,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const VERSION_CHECK_URL =
  'https://cricketmitra.vercel.app/api/app/latest';
const SUPABASE_URL =
  'https://lhecaldvnvlxaffjfcnh.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxoZWNhbGR2bnZseGFmZmpmY25oIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQyMTM2OTIsImV4cCI6MjEwOTc4OTY5Mn0.7HrLpORdFABucWnFnXY99VXDTkgO9jmxPAR9nmfZhZ4';

let manualCheckListener: (() => void) | null = null;

export function triggerManualAppUpdateCheck() {
  if (manualCheckListener) {
    manualCheckListener();
  } else {
    Alert.alert('App Update', 'Checking for updates is only available on Android APK builds.');
  }
}

interface RemoteVersionInfo {
  versionCode: number;
  versionName: string;
  apkUrl: string;
  changelog: string[];
}

export async function fetchLatestAppInfo(): Promise<RemoteVersionInfo> {
  try {
    const res = await fetch(`${VERSION_CHECK_URL}?t=${Date.now()}`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const remote = await res.json() as RemoteVersionInfo;
      if (remote?.apkUrl && Number(remote.versionCode) > 0) return remote;
    }
  } catch {}

  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/platform_settings?key=eq.mobile_app_latest&select=value&limit=1`,
    {
      cache: 'no-store',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        Accept: 'application/json',
      },
    }
  );
  if (!res.ok) throw new Error('Update server unavailable');

  const rows = await res.json();
  const val = Array.isArray(rows) && rows[0]?.value ? rows[0].value : null;
  if (!val || !val.apkUrl) throw new Error('Release metadata unavailable');

  return {
    versionCode: Number(val.versionCode),
    versionName: String(val.versionName),
    apkUrl: val.fileId
      ? `https://drive.usercontent.google.com/download?id=${encodeURIComponent(val.fileId)}&export=download&confirm=t`
      : String(val.apkUrl),
    changelog: Array.isArray(val.changelog) ? val.changelog : [],
  };
}

export default function InAppUpdaterModal() {
  const [updateInfo, setUpdateInfo] = useState<RemoteVersionInfo | null>(null);
  const [visible, setVisible] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [mbInfo, setMbInfo] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const updater = NativeModules.AppUpdater;
    if (!updater) return;

    // Auto-delete any previously downloaded APK after update installation
    updater.cleanupOldApk().catch(() => {});

    let mounted = true;
    const checkUpdate = async (manual = false) => {
      try {
        const [current, remote] = await Promise.all([
          updater.getCurrentVersion(),
          fetchLatestAppInfo(),
        ]);
        if (!mounted) return;
        const currentCode = Number(current?.versionCode);
        const remoteCode = Number(remote?.versionCode);

        // Prompt if installed versionCode is strictly older than remote versionCode
        if (
          Number.isFinite(currentCode) &&
          currentCode > 0 &&
          Number.isFinite(remoteCode) &&
          remoteCode > currentCode &&
          mounted
        ) {
          setUpdateInfo(remote);
          setVisible(true);
        } else if (manual) {
          Alert.alert(
            'Up to Date',
            `You are already using the latest CricketMitra version (v${current?.versionName || remote?.versionName}).`
          );
        }
      } catch {
        if (manual) Alert.alert('Update Check', 'Could not check for updates. Please check your internet.');
      }
    };

    manualCheckListener = () => {
      checkUpdate(true);
    };
    checkUpdate(false);
    return () => {
      mounted = false;
      manualCheckListener = null;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android' || !NativeModules.AppUpdater) return;
    const emitter = new NativeEventEmitter(NativeModules.AppUpdater);
    const sub = emitter.addListener(
      'AppUpdateProgress',
      (evt: { progress: number; downloadedMb: number; totalMb: number }) => {
        setProgress(evt.progress);
        setMbInfo(`${evt.downloadedMb.toFixed(1)} / ${evt.totalMb.toFixed(1)} MB`);
      }
    );
    return () => sub.remove();
  }, []);

  const handleUpdateNow = async () => {
    if (!updateInfo || !NativeModules.AppUpdater) return;
    setDownloading(true);
    setProgress(0);
    setErrorMsg('');
    try {
      await NativeModules.AppUpdater.downloadAndInstallApk(updateInfo.apkUrl);
      setDownloading(false);
    } catch (err: any) {
      setDownloading(false);
      setErrorMsg(err?.message || 'Download failed. Please try again.');
    }
  };

  if (!visible || !updateInfo) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => !downloading && setVisible(false)}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.badge}>
              <Ionicons name="sparkles" size={14} color="#102D24" />
              <Text style={styles.badgeText}>NEW UPDATE • v{updateInfo.versionName}</Text>
            </View>
            <Text style={styles.title}>CricketMitra Update Available</Text>
          </View>

          <Text style={styles.sectionTitle}>What&apos;s New (Changelog):</Text>
          <ScrollView style={styles.changelogBox}>
            {updateInfo.changelog.map((item, idx) => (
              <View key={idx} style={styles.changelogRow}>
                <Ionicons name="checkmark-circle" size={15} color="#16A36A" />
                <Text style={styles.changelogText}>{item}</Text>
              </View>
            ))}
          </ScrollView>

          {downloading && (
            <View style={styles.progressWrap}>
              <View style={styles.progressHeader}>
                <Text style={styles.progressLabel}>Downloading APK...</Text>
                <Text style={styles.progressPct}>
                  {progress}% {mbInfo ? `(${mbInfo})` : ''}
                </Text>
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${progress}%` }]} />
              </View>
            </View>
          )}

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          <View style={styles.actions}>
            {!downloading && (
              <TouchableOpacity style={styles.laterBtn} onPress={() => setVisible(false)}>
                <Text style={styles.laterText}>Later</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.updateBtn, downloading && { opacity: 0.7 }]}
              disabled={downloading}
              onPress={handleUpdateNow}
            >
              <Ionicons name="download-outline" size={16} color="#102D24" />
              <Text style={styles.updateText}>
                {downloading ? `Downloading ${progress}%...` : 'Update & Install Now'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    borderWidth: 2,
    borderColor: '#16A36A',
  },
  header: {
    marginBottom: 12,
  },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F4B942',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    marginBottom: 8,
  },
  badgeText: {
    color: '#102D24',
    fontSize: 11,
    fontWeight: '900',
  },
  title: {
    fontSize: 18,
    fontWeight: '900',
    color: '#102D24',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
    marginBottom: 6,
  },
  changelogBox: {
    maxHeight: 160,
    backgroundColor: '#F4F7F5',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  changelogRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 6,
  },
  changelogText: {
    flex: 1,
    fontSize: 12,
    color: '#1E293B',
    lineHeight: 17,
  },
  progressWrap: {
    marginBottom: 14,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#102D24',
  },
  progressPct: {
    fontSize: 12,
    fontWeight: '900',
    color: '#16A36A',
  },
  progressTrack: {
    height: 10,
    backgroundColor: '#E2E8F0',
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#16A36A',
    borderRadius: 99,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 10,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  laterBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
  },
  laterText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '700',
  },
  updateBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F4B942',
    paddingVertical: 12,
    borderRadius: 12,
  },
  updateText: {
    color: '#102D24',
    fontSize: 13,
    fontWeight: '900',
  },
});
