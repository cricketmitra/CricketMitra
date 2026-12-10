import { Platform } from 'react-native';
import { UserRole } from './authStore';

let notificationHandlerConfigured = false;
let systemNotifsReady = false;
const deliveredIds = new Set<string>();

function getNotificationsModule(): typeof import('expo-notifications') | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('expo-notifications');
    if (mod && !notificationHandlerConfigured && typeof mod.setNotificationHandler === 'function') {
      notificationHandlerConfigured = true;
      mod.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
        }),
      });
    }
    return mod || null;
  } catch {
    return null;
  }
}

export async function initSystemNotifications(): Promise<void> {
  if (systemNotifsReady) return;
  try {
    const Notifications = getNotificationsModule();
    if (!Notifications) return;
    if (Platform.OS === 'android' && typeof Notifications.setNotificationChannelAsync === 'function') {
      await Notifications.setNotificationChannelAsync('cricketmitra-alerts', {
        name: 'CricketMitra Match & Role Alerts',
        importance: Notifications.AndroidImportance?.HIGH ?? 4,
        vibrationPattern: [0, 200, 150, 200],
        lightColor: '#16A36A',
      });
    }
    if (typeof Notifications.getPermissionsAsync === 'function') {
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== 'granted' && typeof Notifications.requestPermissionsAsync === 'function') {
        await Notifications.requestPermissionsAsync();
      }
    }
    systemNotifsReady = true;
  } catch {
    // ignore permission or native notification module errors on unsupported devices
  }
}

export async function pushToAndroidNotificationBar(id: string, title: string, body: string): Promise<void> {
  if (deliveredIds.has(id)) return;
  deliveredIds.add(id);
  try {
    const Notifications = getNotificationsModule();
    if (!Notifications || typeof Notifications.scheduleNotificationAsync !== 'function') return;
    await initSystemNotifications();
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        ...(Platform.OS === 'android' ? { channelId: 'cricketmitra-alerts' } : {}),
      },
      trigger: null,
    });
  } catch {
    // ignore if notification scheduling is unavailable
  }
}

const SUPABASE_URL = 'https://lhecaldvnvlxaffjfcnh.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxoZWNhbGR2bnZseGFmZmpmY25oIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQyMTM2OTIsImV4cCI6MjEwOTc4OTY5Mn0.7HrLpORdFABucWnFnXY99VXDTkgO9jmxPAR9nmfZhZ4';

export interface MobileAppNotification {
  id: string;
  title: string;
  body: string;
  time: string;
  category: 'match' | 'registration' | 'scorer' | 'system';
}

export async function fetchRoleRelevantNotifications(
  role: UserRole
): Promise<MobileAppNotification[]> {
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  };
  const list: MobileAppNotification[] = [];

  try {
    const [matchesRes, regsRes, auditRes] = await Promise.all([
      fetch(`${SUPABASE_URL}/rest/v1/matches?select=id,team_a_name,team_b_name,status,venue,updated_at&order=updated_at.desc&limit=5`, { headers }),
      role === 'admin' || role === 'host' || role === 'captain'
        ? fetch(`${SUPABASE_URL}/rest/v1/tournament_registrations?select=id,team_name,status,payment_status,created_at&order=created_at.desc&limit=6`, { headers })
        : Promise.resolve(null),
      role === 'admin' || role === 'host'
        ? fetch(`${SUPABASE_URL}/rest/v1/audit_logs?select=id,action,entity_id,created_at&order=created_at.desc&limit=6`, { headers })
        : Promise.resolve(null),
    ]);

    if (matchesRes?.ok) {
      const matches = await matchesRes.json();
      if (Array.isArray(matches)) {
        for (const m of matches) {
          if (m.status === 'in_progress') {
            list.push({
              id: `m-live-${m.id}`,
              title: 'Live Match In Progress',
              body: `${m.team_a_name || 'Team A'} vs ${m.team_b_name || 'Team B'} at ${m.venue || 'Ground'}`,
              time: m.updated_at || new Date().toISOString(),
              category: 'match',
            });
          } else if (role === 'scorer' || role === 'host' || role === 'captain') {
            list.push({
              id: `m-${m.id}`,
              title: `Match ${String(m.status || 'scheduled').toUpperCase()}`,
              body: `${m.team_a_name || 'Team A'} vs ${m.team_b_name || 'Team B'}`,
              time: m.updated_at || new Date().toISOString(),
              category: role === 'scorer' ? 'scorer' : 'match',
            });
          }
        }
      }
    }

    if (regsRes?.ok) {
      const regs = await regsRes.json();
      if (Array.isArray(regs)) {
        for (const r of regs) {
          if (role === 'captain') {
            list.push({
              id: `reg-c-${r.id}`,
              title: `Team Entry: ${String(r.status || 'pending').toUpperCase()}`,
              body: `${r.team_name} • Payment: ${r.payment_status || 'pending'}`,
              time: r.created_at || new Date().toISOString(),
              category: 'registration',
            });
          } else {
            list.push({
              id: `reg-o-${r.id}`,
              title: `Team Registration (${r.status || 'pending'})`,
              body: `${r.team_name} • UTR: ${r.payment_status || 'pending'}`,
              time: r.created_at || new Date().toISOString(),
              category: 'registration',
            });
          }
        }
      }
    }

    if (auditRes?.ok) {
      const logs = await auditRes.json();
      if (Array.isArray(logs)) {
        for (const l of logs) {
          list.push({
            id: `aud-${l.id}`,
            title: String(l.action || 'SYSTEM_EVENT').replace(/_/g, ' '),
            body: `Target: ${l.entity_id || 'Platform'}`,
            time: l.created_at || new Date().toISOString(),
            category: 'system',
          });
        }
      }
    }
  } catch {
    // fallback silently
  }

  return list.slice(0, 15);
}
