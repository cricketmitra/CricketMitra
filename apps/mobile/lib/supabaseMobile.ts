import { hashPasswordSha256, verifyPasswordHash } from '@cricketmitra/shared';
import { offlineScoringDb } from './sqliteStore';

const SUPABASE_URL = 'https://lhecaldvnvlxaffjfcnh.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxoZWNhbGR2bnZseGFmZmpmY25oIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQyMTM2OTIsImV4cCI6MjEwOTc4OTY5Mn0.7HrLpORdFABucWnFnXY99VXDTkgO9jmxPAR9nmfZhZ4';

const headers = {
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  'Content-Type': 'application/json',
};

export async function fetchMobileMatchStreamUrl(matchId: string): Promise<string | null> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/platform_settings?key=eq.${encodeURIComponent(`match_stream_${matchId}`)}&select=value&limit=1`,
      { headers }
    );
    if (!res.ok) return null;
    const rows = await res.json();
    const url = rows?.[0]?.value?.url;
    return typeof url === 'string' && url.trim() ? url.trim() : null;
  } catch {
    return null;
  }
}

export async function saveMobileMatchStreamUrl(matchId: string, url: string): Promise<boolean> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/platform_settings`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify({
        key: `match_stream_${matchId}`,
        value: { url: url.trim(), updated_at: new Date().toISOString() },
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchSupabaseTournaments() {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/tournaments?select=*&status=neq.draft&order=start_date.desc`,
      { headers }
    );
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export async function fetchSupabasePlayers() {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/players?select=*&order=runs.desc`,
      { headers }
    );
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export async function insertSupabaseRegistration(payload: {
  tournament_id: string;
  team_name: string;
  captain_name: string;
  captain_phone: string;
  city_village: string;
  utr_number?: string;
  payment_method?: string;
  amount_paid?: number;
  logo_url?: string;
  squad?: Array<{ name: string; role: string; jersey?: number }>;
  payment_status?: 'pending' | 'verified' | 'pay_on_ground';
  notes?: string;
  isReEntry?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    if (!payload.isReEntry) {
      const dupRes = await fetch(
        `${SUPABASE_URL}/rest/v1/tournament_registrations?select=id&tournament_id=eq.${encodeURIComponent(
          payload.tournament_id
        )}&team_name=ilike.${encodeURIComponent(payload.team_name.trim())}`,
        { headers }
      );
      if (dupRes.ok) {
        const dupRows = await dupRes.json();
        if (Array.isArray(dupRows) && dupRows.length > 0) {
          return {
            ok: false,
            error: `Team "${payload.team_name.trim()}" is already registered in this tournament.`,
          };
        }
      }
    }

    const { isReEntry: _re, ...dbPayload } = payload;
    const res = await fetch(`${SUPABASE_URL}/rest/v1/tournament_registrations`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'return=representation' },
      body: JSON.stringify({
        ...dbPayload,
        utr_number: payload.utr_number || 'CASH_ON_GROUND',
        payment_method: payload.payment_method || (payload.utr_number ? 'upi' : 'cash'),
        amount_paid: payload.amount_paid ?? 0,
        status: 'pending_approval',
        payment_status: payload.payment_status || (payload.utr_number ? 'verified' : 'pay_on_ground'),
      }),
    });
    if (!res.ok) {
      return { ok: false, error: 'Could not save team registration to live database.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Network error while saving registration.' };
  }
}

export async function syncMobileScoreToSupabase(payload: {
  matchId: string;
  runs: number;
  wickets: number;
  balls: number;
  recentBalls: string[];
  strikerName: string;
  nonStrikerName: string;
  bowlerName: string;
}): Promise<boolean> {
  try {
    const oversFormatted = `${Math.floor(payload.balls / 6)}.${payload.balls % 6}`;
    const crr = payload.balls > 0 ? Number(((payload.runs * 6) / payload.balls).toFixed(2)) : 0;
    const res = await fetch(`${SUPABASE_URL}/rest/v1/match_score_snapshots`, {
      method: 'POST',
      headers: {
        ...headers,
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify({
        match_id: payload.matchId,
        snapshot: {
          match_id: payload.matchId,
          total_runs: payload.runs,
          total_wickets: payload.wickets,
          legal_balls: payload.balls,
          overs_formatted: oversFormatted,
          current_run_rate: crr,
          recent_balls: payload.recentBalls,
          status: 'in_progress',
          current_striker: {
            player_name: payload.strikerName,
            runs: 0,
            balls: 0,
          },
          current_non_striker: {
            player_name: payload.nonStrikerName,
            runs: 0,
            balls: 0,
          },
          current_bowler: {
            player_name: payload.bowlerName,
            overs_formatted: oversFormatted,
            runs_conceded: payload.runs,
            wickets: payload.wickets,
          },
        },
        updated_at: new Date().toISOString(),
      }),
    });
    if (res.ok) {
      // Ensure match row itself is marked live
      fetch(`${SUPABASE_URL}/rest/v1/matches?id=eq.${encodeURIComponent(payload.matchId)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: 'in_progress', updated_at: new Date().toISOString() }),
      }).catch(() => {});
    }
    return res.ok;
  } catch {
    return false;
  }
}

export async function createMobileTournamentInSupabase(payload: {
  name: string;
  venue_name: string;
  entry_fee: number;
  prize_first: number;
  prize_second?: number;
  overs: number;
  ball_type: string;
  contact_number: string;
  format?: string;
  match_type?: string;
  team_limit?: number;
  start_date?: string;
  end_date?: string;
  registration_start_date?: string;
  registration_end_date?: string;
  banner_url?: string;
  logo_url?: string;
  rules?: string[];
  prize_details?: Record<string, any>;
  description?: string;
  status?: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const slug = `${payload.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;
    const today = new Date().toISOString().split('T')[0];
    const bodyPayload = {
      name: payload.name,
      slug,
      organizer_id: '0c111111-1111-1111-1111-111111111111',
      locality_id: 'c1111111-1111-1111-1111-111111111111',
      venue_name: payload.venue_name,
      start_date: payload.start_date || today,
      end_date: payload.end_date || payload.start_date || today,
      registration_start_date: payload.registration_start_date || today,
      registration_end_date: payload.registration_end_date || payload.start_date || today,
      entry_fee: payload.entry_fee,
      prize_first: payload.prize_first,
      prize_second: payload.prize_second ?? 0,
      format: payload.format || 'knockout',
      match_type: payload.match_type || 'T20',
      overs: payload.overs,
      ball_type: payload.ball_type,
      team_limit: payload.team_limit ?? 16,
      banner_url: payload.banner_url || '/favicon.svg',
      logo_url: payload.logo_url || '/favicon.svg',
      rules: payload.rules || [],
      prize_details: payload.prize_details || {},
      description: payload.description || `${payload.name} at ${payload.venue_name}`,
      contact_number: payload.contact_number,
      status: payload.status || 'draft',
      registered_teams_count: 0,
    };

    try {
      const apiRes = await fetch(`${MOBILE_API_BASE}/api/tournaments/manage`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(mobileSessionToken ? { Authorization: `Bearer ${mobileSessionToken}` } : {}),
        },
        body: JSON.stringify({ action: 'create', payload: bodyPayload }),
      });
      if (apiRes.ok) {
        const apiJson = await apiRes.json().catch(() => null);
        if (apiJson?.success) return { success: true };
      }
    } catch {
      // Fallback to direct Supabase REST below
    }

    const res = await fetch(`${SUPABASE_URL}/rest/v1/tournaments`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'return=representation' },
      body: JSON.stringify(bodyPayload),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { success: false, error: errText || `HTTP ${res.status}` };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error' };
  }
}

export async function updateMobileTeamInSupabase(
  teamKey: string,
  payload: { name?: string; short_name?: string; city?: string; contact_phone?: string; logo_url?: string }
): Promise<boolean> {
  try {
    const looksLikeUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(teamKey);
    const filter = looksLikeUuid
      ? `id=eq.${encodeURIComponent(teamKey)}`
      : `name=eq.${encodeURIComponent(teamKey)}`;
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/teams?${filter}`,
      {
        method: 'PATCH',
        headers: { ...headers, Prefer: 'return=representation' },
        body: JSON.stringify({ ...payload, updated_at: new Date().toISOString() }),
      }
    );
    if (!res.ok) return false;
    const rows = await res.json().catch(() => null);
    return Array.isArray(rows) && rows.length > 0;
  } catch {
    return false;
  }
}

export async function addMobilePlayerToSupabase(payload: {
  full_name: string;
  city: string;
  playing_role: string;
  batting_style?: string;
  bowling_style?: string;
}): Promise<boolean> {
  try {
    // Prevent duplicate player creation: check global persistent players registry first
    const cleanName = payload.full_name.trim();
    const cleanCity = payload.city.trim();
    const dupRes = await fetch(
      `${SUPABASE_URL}/rest/v1/players?full_name=ilike.${encodeURIComponent(
        cleanName
      )}&select=id,full_name,city&limit=5`,
      { headers }
    );
    if (dupRes.ok) {
      const existing = await dupRes.json();
      if (
        Array.isArray(existing) &&
        existing.some(
          (p: any) =>
            String(p.full_name || '').toLowerCase() === cleanName.toLowerCase() &&
            (!cleanCity ||
              String(p.city || '')
                .toLowerCase()
                .includes(cleanCity.split(',')[0].trim().toLowerCase()))
        )
      ) {
        // Player already exists with lifetime records — reuse permanent record without duplicating
        return true;
      }
    }

    const slug = `${cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;
    const res = await fetch(`${SUPABASE_URL}/rest/v1/players`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        full_name: cleanName,
        slug,
        city: cleanCity,
        playing_role: payload.playing_role,
        ...(payload.batting_style ? { batting_style: payload.batting_style } : {}),
        ...(payload.bowling_style ? { bowling_style: payload.bowling_style } : {}),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function searchGlobalPlayersInSupabase(query: string) {
  const q = query.trim();
  if (q.length < 2) return [];
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/players?or=(full_name.ilike.*${encodeURIComponent(
        q
      )}*,city.ilike.*${encodeURIComponent(q)}*,slug.ilike.*${encodeURIComponent(
        q
      )}*)&select=id,full_name,city,playing_role,matches,runs,wickets&limit=8`,
      { headers }
    );
    return res.ok ? await res.json() : [];
  } catch {
    return [];
  }
}

export async function syncMobileProfileFromSupabase(username: string): Promise<{
  name?: string;
  phone?: string;
  avatar_url?: string;
  status?: string;
} | null> {
  try {
    const cleanUser = username.trim().toLowerCase();
    if (!cleanUser) return null;
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/organizer_managed_accounts?username=ilike.${encodeURIComponent(cleanUser)}&select=name,phone,avatar_url,status&limit=1`,
      { headers }
    );
    if (!res.ok) return null;
    const rows = await res.json().catch(() => null);
    if (Array.isArray(rows) && rows.length > 0) return rows[0];
    return null;
  } catch {
    return null;
  }
}

export async function updateMobileProfileInSupabase(payload: {
  username: string;
  name: string;
  phone: string;
  role?: string;
  avatar_url?: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const cleanUser = payload.username.trim().toLowerCase();
    const patchBody: Record<string, any> = {
      name: payload.name,
      phone: payload.phone,
      updated_at: new Date().toISOString(),
    };
    if (payload.avatar_url) patchBody.avatar_url = payload.avatar_url;

    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/organizer_managed_accounts?username=ilike.${encodeURIComponent(cleanUser)}`,
      {
        method: 'PATCH',
        headers: { ...headers, Prefer: 'return=representation' },
        body: JSON.stringify(patchBody),
      }
    );
    if (!res.ok && payload.avatar_url) {
      const retry = await fetch(
        `${SUPABASE_URL}/rest/v1/organizer_managed_accounts?username=ilike.${encodeURIComponent(cleanUser)}`,
        {
          method: 'PATCH',
          headers: { ...headers, Prefer: 'return=representation' },
          body: JSON.stringify({ name: payload.name, phone: payload.phone, updated_at: new Date().toISOString() }),
        }
      );
      if (retry.ok) {
        const retryRows = await retry.json().catch(() => null);
        if (Array.isArray(retryRows) && retryRows.length > 0) return { ok: true };
      }
    }
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { ok: false, error: `HTTP ${res.status}: ${errText || 'Database rejected update'}` };
    }
    const rows = await res.json().catch(() => null);
    if (Array.isArray(rows) && rows.length > 0) {
      return { ok: true };
    }

    // If account row does not exist yet (e.g. built-in admin), create it in Supabase
    const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/organizer_managed_accounts`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'return=representation' },
      body: JSON.stringify({
        organizer_name: 'CricketMitra Official',
        tournament_name: 'All Tournaments',
        role: payload.role || 'admin',
        name: payload.name,
        username: cleanUser,
        password: '',
        phone: payload.phone,
        assigned_match: 'All Matches',
        status: 'active',
      }),
    });
    if (!insertRes.ok) {
      const errText = await insertRes.text().catch(() => '');
      return { ok: false, error: `HTTP ${insertRes.status}: ${errText || 'Could not save profile row'}` };
    }
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Network error while saving to Supabase' };
  }
}

export async function changeMobilePasswordInSupabase(payload: {
  username: string;
  currentPassword?: string;
  newPassword: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const cleanUser = payload.username.trim().toLowerCase();
    if (payload.newPassword.trim().length < 6) {
      return { ok: false, error: 'New password must be at least 6 characters.' };
    }

    if (payload.currentPassword !== undefined) {
      const checkRes = await fetch(
        `${SUPABASE_URL}/rest/v1/organizer_managed_accounts?username=ilike.${encodeURIComponent(cleanUser)}&select=id,password`,
        { headers }
      );
      if (checkRes.ok) {
        const existingRows = await checkRes.json().catch(() => []);
        const existing = Array.isArray(existingRows) ? existingRows[0] : null;
        if (existing && existing.password) {
          const valid = await verifyPasswordHash(payload.currentPassword, existing.password);
          if (!valid) {
            return { ok: false, error: 'Current password is incorrect.' };
          }
        }
      }
    }

    const hashedPassword = await hashPasswordSha256(payload.newPassword);
    if (!hashedPassword) return { ok: false, error: 'Invalid new password.' };
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/organizer_managed_accounts?username=ilike.${encodeURIComponent(cleanUser)}`,
      {
        method: 'PATCH',
        headers: { ...headers, Prefer: 'return=representation' },
        body: JSON.stringify({ password: hashedPassword }),
      }
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { ok: false, error: `HTTP ${res.status}: ${errText || 'Password update failed'}` };
    }
    const rows = await res.json().catch(() => null);
    if (!Array.isArray(rows) || rows.length === 0) {
      return { ok: false, error: 'Account not found in database.' };
    }
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Network error while updating password' };
  }
}

export async function completeMobileMatchInSupabase(payload: {
  matchId: string;
  winMargin: string;
}): Promise<boolean> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/matches?id=eq.${encodeURIComponent(payload.matchId)}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          status: 'completed',
          win_margin: payload.winMargin,
          updated_at: new Date().toISOString(),
        }),
      }
    );
    if (res.ok) {
      logMobileAuditEvent({
        action: payload.winMargin.toLowerCase().includes('walkover') ? 'MATCH_WALKOVER' : 'MATCH_COMPLETED',
        entityType: 'match',
        entityId: payload.matchId,
        target: payload.winMargin,
      });
      fetch(`${WEB_API_BASE}/api/notifications/send-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: 'cricketmitraofficial@gmail.com',
          subject: `CricketMitra Match Result: ${payload.winMargin}`,
          title: 'Official Match Result Recorded',
          message: `Match ID: ${payload.matchId}\nResult: ${payload.winMargin}\n\nRecorded from the Ground Scorer Console and synced to Supabase.`,
        }),
      }).catch(() => {});
      // Auto-sync matches_played & matches_won in Supabase teams table
      fetch(
        `${SUPABASE_URL}/rest/v1/matches?id=eq.${encodeURIComponent(payload.matchId)}&select=team_a_id,team_b_id&limit=1`,
        { headers }
      )
        .then((r) => (r.ok ? r.json() : []))
        .then(async (rows) => {
          const m = Array.isArray(rows) ? rows[0] : null;
          if (!m) return;
          for (const tid of [m.team_a_id, m.team_b_id].filter(Boolean)) {
            const tRes = await fetch(
              `${SUPABASE_URL}/rest/v1/teams?id=eq.${encodeURIComponent(tid)}&select=id,name,matches_played,matches_won&limit=1`,
              { headers }
            );
            const tRows = tRes.ok ? await tRes.json() : [];
            const tm = Array.isArray(tRows) ? tRows[0] : null;
            if (tm) {
              const won = payload.winMargin
                .toLowerCase()
                .includes(String(tm.name || '').toLowerCase());
              await fetch(`${SUPABASE_URL}/rest/v1/teams?id=eq.${encodeURIComponent(tid)}`, {
                method: 'PATCH',
                headers,
                body: JSON.stringify({
                  matches_played: Number(tm.matches_played || 0) + 1,
                  matches_won: Number(tm.matches_won || 0) + (won ? 1 : 0),
                }),
              });
            }
          }
        })
        .catch(() => {});
    }
    return res.ok;
  } catch {
    return false;
  }
}

const MOBILE_API_BASE =
  process.env.EXPO_PUBLIC_SITE_URL || 'https://cricketmitra.vercel.app';
let mobileSessionToken = '';

export async function uploadMobileMediaToDrive(payload: {
  fileName: string;
  mimeType: string;
  base64Data: string;
  folder?: string;
  previousUrl?: string;
}): Promise<{ success: boolean; url?: string; storage?: string; error?: string }> {
  const endpoints = Array.from(
    new Set([`${MOBILE_API_BASE}/api/storage/upload`, 'https://cricketmitra.vercel.app/api/storage/upload'])
  );
  let lastError = 'Network request failed';
  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: payload.fileName,
          mimeType: payload.mimeType,
          folder: payload.folder || 'mobile',
          base64Data: payload.base64Data,
          previousUrl: payload.previousUrl,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.url) {
        return { success: true, url: data.url, storage: data.storage };
      }
      lastError = data?.error || `HTTP ${res.status}: Upload failed`;
    } catch (err: any) {
      lastError = err?.message || 'Network request failed';
    }
  }
  return { success: false, error: lastError };
}

export async function fetchMobileUserAvatar(
  usernameOrKey: string
): Promise<string | null> {
  const cleanKey = usernameOrKey.trim().toLowerCase();
  if (!cleanKey) return null;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/platform_settings?key=eq.mobile_user_avatars&select=value&limit=1`,
      { headers }
    );
    if (res.ok) {
      const rows = await res.json();
      const map = rows?.[0]?.value;
      if (map && typeof map === 'object' && typeof map[cleanKey] === 'string' && map[cleanKey]) {
        return map[cleanKey];
      }
    }
  } catch {
    // Ignore offline/network errors
  }
  return null;
}

export async function saveMobileUserAvatar(
  usernameOrKey: string,
  avatarUrl: string
): Promise<boolean> {
  const cleanKey = usernameOrKey.trim().toLowerCase();
  if (!cleanKey || !avatarUrl) return false;
  try {
    // 1. Best-effort update on organizer_managed_accounts if avatar_url column exists
    await fetch(
      `${SUPABASE_URL}/rest/v1/organizer_managed_accounts?username=ilike.${encodeURIComponent(cleanKey)}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ avatar_url: avatarUrl }),
      }
    ).catch(() => null);

    // 2. Persist in platform_settings JSONB map (always available)
    let existingMap: Record<string, string> = {};
    const getRes = await fetch(
      `${SUPABASE_URL}/rest/v1/platform_settings?key=eq.mobile_user_avatars&select=value&limit=1`,
      { headers }
    );
    if (getRes.ok) {
      const rows = await getRes.json();
      if (rows?.[0]?.value && typeof rows[0].value === 'object') {
        existingMap = { ...rows[0].value };
      }
    }
    existingMap[cleanKey] = avatarUrl;
    const upsertRes = await fetch(
      `${SUPABASE_URL}/rest/v1/platform_settings?on_conflict=key`,
      {
        method: 'POST',
        headers: {
          ...headers,
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify({
          key: 'mobile_user_avatars',
          value: existingMap,
          updated_at: new Date().toISOString(),
        }),
      }
    );
    return upsertRes.ok;
  } catch {
    return false;
  }
}

export async function loginMobileAccount(
  username: string,
  password: string
): Promise<{
  success: boolean;
  error?: string;
  user?: {
    id: string;
    username: string;
    name: string;
    phone: string;
    role: 'admin' | 'host' | 'scorer' | 'captain' | 'player';
    digitalId: string;
    locality: string;
    teams: string[];
    avatarUrl?: string;
  };
}> {
  const cleanUser = username.trim().toLowerCase();
  const cleanPass = password.trim();
  if (!cleanUser || !cleanPass) {
    return { success: false, error: 'Login ID and password are required.' };
  }

  // Prefer server-side /api/auth/login so password hashes never reach client
  try {
    const authRes = await fetch(`${WEB_API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: cleanUser, password: cleanPass }),
    });
    const authJson = await authRes.json().catch(() => null);
    if (authRes.ok && authJson?.success && authJson?.user) {
      mobileSessionToken = typeof authJson.sessionToken === 'string' ? authJson.sessionToken : '';
      const account = authJson.user;
      let mappedRole: 'admin' | 'host' | 'scorer' | 'captain' | 'player' = 'player';
      if (account.role === 'admin') mappedRole = 'admin';
      else if (account.role === 'organizer' || account.role === 'host') mappedRole = 'host';
      else if (account.role === 'scorer' || account.role === 'umpire') mappedRole = 'scorer';
      else if (account.role === 'team_manager' || account.role === 'captain') mappedRole = 'captain';
      else if (account.role === 'player') mappedRole = 'player';

      const resolvedAvatar =
        account.avatar_url ||
        (await fetchMobileUserAvatar(account.username || cleanUser)) ||
        undefined;

      return {
        success: true,
        user: {
          id: account.id || `usr-${Date.now()}`,
          username: account.username || cleanUser,
          name: account.name || cleanUser,
          phone: account.phone || '',
          role: mappedRole,
          digitalId: (account.username || cleanUser).toUpperCase(),
          locality: account.tournament_name || 'Godda, Jharkhand',
          teams: account.tournament_name ? [account.tournament_name] : [],
          avatarUrl: resolvedAvatar,
        },
      };
    }
    if (authRes.status === 401 || authRes.status === 403) {
      return { success: false, error: authJson?.message || 'Invalid Login ID or password.' };
    }
  } catch {
    // Fall through to Supabase/offline check if web API is unreachable
  }

  try {
    const safeUser = cleanUser.replace(/[,()*%]/g, '');
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/organizer_managed_accounts?or=(username.ilike.${encodeURIComponent(
        safeUser
      )},phone.ilike.*${encodeURIComponent(safeUser)}*)&select=*&limit=1`,
      { headers }
    );
    if (res.ok) {
      const rows = await res.json();
      const account = Array.isArray(rows) ? rows[0] : null;
      if (account) {
        if (account.status === 'suspended' || account.status === 'disabled') {
          return { success: false, error: 'This account is currently disabled.' };
        }
        const passValid = await verifyPasswordHash(cleanPass, account.password || '');
        if (passValid) {
          let mappedRole: 'admin' | 'host' | 'scorer' | 'captain' | 'player' | null = null;
          if (account.role === 'admin') mappedRole = 'admin';
          else if (account.role === 'organizer' || account.role === 'host') mappedRole = 'host';
          else if (account.role === 'scorer' || account.role === 'umpire') mappedRole = 'scorer';
          else if (account.role === 'team_manager' || account.role === 'captain') mappedRole = 'captain';
          else if (account.role === 'player') mappedRole = 'player';

          if (!mappedRole) {
            return {
              success: false,
              error: 'Only Admin, Tournament Host, Scorer, and Team Captain IDs can sign in.',
            };
          }

          const resolvedAvatar =
            account.avatar_url ||
            (await fetchMobileUserAvatar(account.username || cleanUser)) ||
            undefined;

          return {
            success: true,
            user: {
              id: account.id || `usr-${Date.now()}`,
              username: account.username || cleanUser,
              name: account.name || cleanUser,
              phone: account.phone || '',
              role: mappedRole,
              digitalId: (account.username || cleanUser).toUpperCase(),
              locality: account.tournament_name || 'Godda, Jharkhand',
              teams: account.tournament_name ? [account.tournament_name] : [],
              avatarUrl: resolvedAvatar,
            },
          };
        }
      }
    }
  } catch {
    // Fall through to unified system account check if offline
  }

  // Unified system accounts (aligned 1:1 with Website authService.ts)
  const SYSTEM_MOBILE_ACCOUNTS: Array<{
    ids: string[];
    password: string;
    id: string;
    username: string;
    name: string;
    phone: string;
    role: 'admin' | 'host' | 'scorer' | 'captain';
    digitalId: string;
    locality: string;
    teams: string[];
  }> = [
    {
      ids: ['cricketmitraofficial@gmail.com', 'admin@cricketmitra.live', 'admin'],
      password: 'Badsh@h06437',
      id: 'u-adm-01',
      username: 'cricketmitraofficial@gmail.com',
      name: 'Platform Administrator',
      phone: '+91 98765 43210',
      role: 'admin',
      digitalId: 'CRICKETMITRAOFFICIAL@GMAIL.COM',
      locality: 'Godda, Jharkhand (814133)',
      teams: [],
    },
    {
      ids: ['organizer@sarotiya.com', 'organizer'],
      password: 'Organizer@2026',
      id: 'u-hst-01',
      username: 'organizer',
      name: 'Sarotiya Youth Club Admin',
      phone: '+91 98765 43211',
      role: 'host',
      digitalId: 'ORGANIZER',
      locality: 'Sarotiya, Mahagama (814165)',
      teams: [],
    },
    {
      ids: ['scorer@cricketmitra.in', 'scorer'],
      password: 'Scorer@2026',
      id: 'u-scr-01',
      username: 'scorer',
      name: 'Md. Imran (Official Scorer)',
      phone: '+91 98765 43212',
      role: 'scorer',
      digitalId: 'SCORER',
      locality: 'Mahagama, Godda (814154)',
      teams: [],
    },
    {
      ids: ['manager@sarotiya.in', 'manager'],
      password: 'Manager@2026',
      id: 'u-cap-01',
      username: 'manager',
      name: 'Aman Verma (SSK Captain)',
      phone: '+91 98765 43213',
      role: 'captain',
      digitalId: 'MANAGER',
      locality: 'Sarotiya, Mahagama (814165)',
      teams: ['Sarotiya Super Kings'],
    },
  ];

  const sysMatch = SYSTEM_MOBILE_ACCOUNTS.find(
    (a) => a.ids.includes(cleanUser) && a.password === cleanPass
  );
  if (sysMatch) {
    const resolvedAvatar =
      (await fetchMobileUserAvatar(sysMatch.username)) ||
      (await fetchMobileUserAvatar(sysMatch.id)) ||
      undefined;
    return {
      success: true,
      user: {
        id: sysMatch.id,
        username: sysMatch.username,
        name: sysMatch.name,
        phone: sysMatch.phone,
        role: sysMatch.role,
        digitalId: sysMatch.digitalId,
        locality: sysMatch.locality,
        teams: sysMatch.teams,
        avatarUrl: resolvedAvatar,
      },
    };
  }

  return { success: false, error: 'Invalid Login ID or password.' };
}

const WEB_API_BASE = 'https://cricketmitra.vercel.app';

export async function requestMobileEmailOtp(email: string): Promise<{
  success: boolean;
  error?: string;
  cooldownSeconds?: number;
}> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { success: false, error: 'Please enter a valid Email ID.' };
  }
  try {
    const res = await fetch(`${WEB_API_BASE}/api/auth/otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'request',
        purpose: 'login',
        identifier: cleanEmail,
        email: cleanEmail,
        name: cleanEmail.split('@')[0],
      }),
    });
    const json = await res.json();
    if (!res.ok || !json?.success) {
      return { success: false, error: json?.error || 'Failed to send OTP.' };
    }
    return { success: true, cooldownSeconds: Number(json.cooldownSeconds || 60) };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Unable to reach OTP service.' };
  }
}

export async function loginMobileWithEmailOtp(
  email: string,
  otp: string
): Promise<{
  success: boolean;
  error?: string;
  user?: {
    id: string;
    username: string;
    name: string;
    phone: string;
    role: 'admin' | 'host' | 'scorer' | 'captain' | 'player';
    digitalId: string;
    locality: string;
    teams: string[];
    avatarUrl?: string;
  };
}> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanOtp = otp.trim();
  if (!cleanEmail || !/^\d{6}$/.test(cleanOtp)) {
    return { success: false, error: 'Please enter a valid Email ID and 6-digit OTP.' };
  }

  try {
    const verifyRes = await fetch(`${WEB_API_BASE}/api/auth/otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'verify',
        identifier: cleanEmail,
        otp: cleanOtp,
      }),
    });
    const verifyJson = await verifyRes.json();
    if (!verifyRes.ok || !verifyJson?.success) {
      return { success: false, error: verifyJson?.error || 'Invalid or expired OTP.' };
    }
  } catch (err: any) {
    return { success: false, error: err?.message || 'OTP verification failed.' };
  }

  try {
    const safeEmail = cleanEmail.replace(/[,()*%]/g, '');
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/organizer_managed_accounts?username=ilike.${encodeURIComponent(safeEmail)}&select=*&limit=1`,
      { headers }
    );
    if (res.ok) {
      const rows = await res.json();
      const account = Array.isArray(rows) ? rows[0] : null;
      if (account) {
        let mappedRole: 'admin' | 'host' | 'scorer' | 'captain' | 'player' = 'captain';
        if (account.role === 'admin') mappedRole = 'admin';
        else if (account.role === 'organizer' || account.role === 'host') mappedRole = 'host';
        else if (account.role === 'scorer' || account.role === 'umpire') mappedRole = 'scorer';
        else if (account.role === 'player') mappedRole = 'player';
        const resolvedAvatar =
          account.avatar_url || (await fetchMobileUserAvatar(account.username || cleanEmail)) || undefined;
        return {
          success: true,
          user: {
            id: account.id || `usr-${Date.now()}`,
            username: account.username || cleanEmail,
            name: account.name || cleanEmail.split('@')[0],
            phone: account.phone || '',
            role: mappedRole,
            digitalId: (account.username || cleanEmail).toUpperCase(),
            locality: account.tournament_name || 'Godda, Jharkhand',
            teams: account.tournament_name ? [account.tournament_name] : [],
            avatarUrl: resolvedAvatar,
          },
        };
      }
    }
  } catch {
    // check system accounts below
  }

  if (cleanEmail === 'cricketmitraofficial@gmail.com' || cleanEmail === 'admin@cricketmitra.live') {
    return {
      success: true,
      user: {
        id: 'u-adm-01',
        username: 'cricketmitraofficial@gmail.com',
        name: 'Platform Administrator',
        phone: '+91 98765 43210',
        role: 'admin',
        digitalId: 'CRICKETMITRAOFFICIAL@GMAIL.COM',
        locality: 'Godda, Jharkhand (814133)',
        teams: [],
      },
    };
  }
  if (cleanEmail === 'organizer@sarotiya.com') {
    return {
      success: true,
      user: {
        id: 'u-hst-01',
        username: 'organizer',
        name: 'Sarotiya Youth Club Admin',
        phone: '+91 98765 43211',
        role: 'host',
        digitalId: 'ORGANIZER',
        locality: 'Sarotiya, Mahagama (814165)',
        teams: [],
      },
    };
  }
  if (cleanEmail === 'scorer@cricketmitra.in') {
    return {
      success: true,
      user: {
        id: 'u-scr-01',
        username: 'scorer',
        name: 'Md. Imran (Official Scorer)',
        phone: '+91 98765 43212',
        role: 'scorer',
        digitalId: 'SCORER',
        locality: 'Mahagama, Godda (814154)',
        teams: [],
      },
    };
  }
  if (cleanEmail === 'manager@sarotiya.in') {
    return {
      success: true,
      user: {
        id: 'u-cap-01',
        username: 'manager',
        name: 'Aman Verma (SSK Captain)',
        phone: '+91 98765 43213',
        role: 'captain',
        digitalId: 'MANAGER',
        locality: 'Sarotiya, Mahagama (814165)',
        teams: ['Sarotiya Super Kings'],
      },
    };
  }

  return { success: false, error: 'No CricketMitra account found with this Email ID.' };
}

export async function createMobileScorerAccount(payload: {
  name: string;
  username: string;
  password: string;
  phone: string;
  tournamentName: string;
  assignedMatch?: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const cleanEmail = payload.username.trim().toLowerCase();
    const cleanPhone = payload.phone.replace(/\D/g, '');

    // Check if email already exists (e.g. Organizer, Captain, Admin, or another Scorer)
    const existRes = await fetch(
      `${SUPABASE_URL}/rest/v1/organizer_managed_accounts?username=ilike.${encodeURIComponent(cleanEmail)}&select=id,role,status&limit=1`,
      { headers }
    );
    if (existRes.ok) {
      const existing = await existRes.json();
      if (Array.isArray(existing) && existing.length > 0) {
        const st = existing[0]?.status;
        if (st === 'disabled' || st === 'suspended') {
          return { success: false, error: 'This account has been deactivated by the administrator.' };
        }
        return {
          success: false,
          error: 'Already Registered! This Email ID is already registered on CricketMitra (Organizer/Account). Please use a different email.',
        };
      }
    }

    if (cleanPhone.length >= 10) {
      const phoneRes = await fetch(
        `${SUPABASE_URL}/rest/v1/organizer_managed_accounts?phone=ilike.*${cleanPhone.slice(-10)}*&select=id,status&limit=1`,
        { headers }
      );
      if (phoneRes.ok) {
        const phoneMatches = await phoneRes.json();
        if (Array.isArray(phoneMatches) && phoneMatches.length > 0) {
          return {
            success: false,
            error: 'Already Registered! This mobile number is already registered on CricketMitra.',
          };
        }
      }
    }

    const res = await fetch(`${SUPABASE_URL}/rest/v1/organizer_managed_accounts`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'return=representation' },
      body: JSON.stringify({
        role: 'scorer',
        name: payload.name.trim(),
        username: cleanEmail,
        password: await hashPasswordSha256(payload.password.trim()),
        phone: payload.phone.trim(),
        tournament_name: payload.tournamentName.trim() || 'Tournament Match',
        assigned_match: payload.assignedMatch?.trim() || 'All Tournament Matches',
        status: 'active',
      }),
    });
    if (!res.ok) {
      const txt = await res.text();
      return { success: false, error: txt || 'Could not create scorer account' };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error' };
  }
}

export async function fetchMobileRegistrations() {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/tournament_registrations?select=*&order=created_at.desc`,
      { headers }
    );
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function manageMobileEntity(
  entity: 'teams' | 'players' | 'matches' | 'tournament_registrations' | 'platform_settings',
  action: 'create' | 'update' | 'delete' | 'get_setting' | 'save_setting',
  opts: {
    id?: string;
    payload?: Record<string, any>;
    key?: string;
    value?: any;
    actor?: string;
    role?: string;
  } = {}
): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    const res = await fetch(`${MOBILE_API_BASE}/api/entities/manage`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(mobileSessionToken ? { Authorization: `Bearer ${mobileSessionToken}` } : {}),
      },
      body: JSON.stringify({ entity, action, ...opts }),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success) {
      return { success: true, data: json.data };
    }
    return { success: false, error: json?.error || `HTTP ${res.status}` };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error' };
  }
}

export async function fetchMobileSharedSetting<T = any>(key: string): Promise<T | null> {
  const apiRes = await manageMobileEntity('platform_settings', 'get_setting', { key });
  if (apiRes.success) return (apiRes.data as T) ?? null;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/platform_settings?key=eq.${encodeURIComponent(key)}&select=value&limit=1`,
      { headers }
    );
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) && rows[0] ? (rows[0].value as T) : null;
  } catch {
    return null;
  }
}

export async function saveMobileSharedSetting(key: string, value: any): Promise<boolean> {
  const apiRes = await manageMobileEntity('platform_settings', 'save_setting', { key, value });
  if (apiRes.success) return true;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/platform_settings?on_conflict=key`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify([{ key, value }]),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function createMobilePlayerInSupabase(payload: {
  full_name: string;
  city: string;
  playing_role: string;
  phone?: string;
}): Promise<{ success: boolean; data?: any; error?: string }> {
  const slug = `${payload.full_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;
  const body = { ...payload, slug };
  const apiRes = await manageMobileEntity('players', 'create', { payload: body });
  if (apiRes.success) return apiRes;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/players`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'return=representation' },
      body: JSON.stringify(body),
    });
    if (!res.ok) return { success: false, error: await res.text() };
    const rows = await res.json();
    return { success: true, data: Array.isArray(rows) ? rows[0] : rows };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Error' };
  }
}

export async function updateMobileRegistrationInSupabase(
  id: string,
  patch: Record<string, any>
): Promise<boolean> {
  const apiRes = await manageMobileEntity('tournament_registrations', 'update', { id, payload: patch });
  if (apiRes.success) return true;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/tournament_registrations?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify(patch),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteMobileRegistrationInSupabase(id: string): Promise<boolean> {
  const apiRes = await manageMobileEntity('tournament_registrations', 'delete', { id });
  if (apiRes.success) return true;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/tournament_registrations?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers,
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function updateMobileRegistrationStatus(
  id: string,
  status: 'approved' | 'rejected' | 'pending_approval',
  paymentStatus?: 'verified' | 'pending' | 'pay_on_ground'
): Promise<boolean> {
  try {
    const body: Record<string, string> = { status };
    if (paymentStatus) body.payment_status = paymentStatus;
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/tournament_registrations?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify(body),
      }
    );
    if (res.ok && status === 'approved') {
      // Auto-register approved team in Supabase teams table
      const regRes = await fetch(
        `${SUPABASE_URL}/rest/v1/tournament_registrations?id=eq.${encodeURIComponent(id)}&select=team_name&limit=1`,
        { headers }
      );
      if (regRes.ok) {
        const regRows = await regRes.json();
        const tName = Array.isArray(regRows) && regRows[0]?.team_name;
        if (tName) await ensureTeamId(tName);
      }
    }
    return res.ok;
  } catch {
    return false;
  }
}

export async function updateMobileTournamentInSupabase(
  id: string,
  patch: Record<string, any>
): Promise<boolean> {
  try {
    try {
      const apiRes = await fetch(`${MOBILE_API_BASE}/api/tournaments/manage`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(mobileSessionToken ? { Authorization: `Bearer ${mobileSessionToken}` } : {}),
        },
        body: JSON.stringify({ action: 'update', id, patch }),
      });
      if (apiRes.ok) {
        const apiJson = await apiRes.json().catch(() => null);
        if (apiJson?.success) return true;
      }
    } catch {
      // Fallback to direct Supabase REST below
    }
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/tournaments?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: { ...headers, Prefer: 'return=representation' },
        body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }),
      }
    );
    if (!res.ok) return false;
    const rows = await res.json().catch(() => null);
    return Array.isArray(rows) ? rows.length > 0 : true;
  } catch {
    return false;
  }
}

export async function deleteMobileTournamentInSupabase(id: string): Promise<boolean> {
  try {
    try {
      const apiRes = await fetch(`${MOBILE_API_BASE}/api/tournaments/manage`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(mobileSessionToken ? { Authorization: `Bearer ${mobileSessionToken}` } : {}),
        },
        body: JSON.stringify({ action: 'delete', id }),
      });
      if (apiRes.ok) {
        const apiJson = await apiRes.json().catch(() => null);
        if (apiJson?.success) return true;
      }
    } catch {
      // Fallback to direct Supabase REST below
    }
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/tournaments?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers,
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function updateMobilePlayerInSupabase(
  id: string,
  patch: {
    full_name?: string;
    playing_role?: string;
    role?: string;
    city?: string;
    batting_style?: string;
    bowling_style?: string;
    avatar_url?: string;
    jersey_number?: number;
    phone?: string;
  }
): Promise<boolean> {
  try {
    const body: Record<string, any> = {};
    if (patch.full_name) body.full_name = patch.full_name;
    if (patch.playing_role || patch.role) body.playing_role = patch.playing_role || patch.role;
    if (patch.city) body.city = patch.city;
    if (patch.batting_style) body.batting_style = patch.batting_style;
    if (patch.bowling_style) body.bowling_style = patch.bowling_style;
    if (patch.avatar_url) body.avatar_url = patch.avatar_url;
    if (typeof patch.jersey_number === 'number' && !Number.isNaN(patch.jersey_number)) {
      body.jersey_number = patch.jersey_number;
    }
    if (patch.phone !== undefined) body.phone = patch.phone;
    const apiRes = await manageMobileEntity('players', 'update', { id, payload: body });
    if (apiRes.success) return true;
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/players?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify(body),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteMobilePlayerInSupabase(id: string): Promise<boolean> {
  const apiRes = await manageMobileEntity('players', 'delete', { id });
  if (apiRes.success) return true;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/players?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers,
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchMobileTeamPlayers(teamName?: string, locality?: string) {
  try {
    const all = await fetchSupabasePlayers();
    if (!Array.isArray(all)) return [];
    const teamLower = (teamName || '').trim().toLowerCase();
    const locLower = (locality || '').trim().toLowerCase();
    if (!teamLower && !locLower) return all.slice(0, 25);
    const filtered = all.filter((p: any) => {
      const pTeam = String(p.team_name || p.team || '').toLowerCase();
      const pCity = String(p.city || '').toLowerCase();
      return (
        (teamLower && pTeam.includes(teamLower)) ||
        (locLower && pCity.includes(locLower.split(',')[0].trim()))
      );
    });
    return (filtered.length > 0 ? filtered : all).slice(0, 25);
  } catch {
    return [];
  }
}

async function ensureTeamId(teamName: string): Promise<string | null> {
  const clean = teamName.trim();
  if (!clean) return null;
  const searchRes = await fetch(
    `${SUPABASE_URL}/rest/v1/teams?name=ilike.${encodeURIComponent(clean)}&select=id&limit=1`,
    { headers }
  );
  if (searchRes.ok) {
    const existing = await searchRes.json();
    if (Array.isArray(existing) && existing[0]?.id) {
      return existing[0].id;
    }
  }
  const slug = `${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;
  const createRes = await fetch(`${SUPABASE_URL}/rest/v1/teams`, {
    method: 'POST',
    headers: { ...headers, Prefer: 'return=representation' },
    body: JSON.stringify({
      name: clean,
      short_name: clean.slice(0, 3).toUpperCase(),
      slug,
      city: 'Godda',
    }),
  });
  if (createRes.ok) {
    const created = await createRes.json();
    if (Array.isArray(created) && created[0]?.id) return created[0].id;
  }
  return null;
}

export async function createMobileMatchInSupabase(payload: {
  teamA: string;
  teamB: string;
  venue: string;
  overs: number;
  matchType?: string;
  umpires?: string;
  scheduleMode?: string;
}): Promise<boolean> {
  try {
    const [teamAId, teamBId] = await Promise.all([
      ensureTeamId(payload.teamA),
      ensureTeamId(payload.teamB),
    ]);
    if (!teamAId || !teamBId) {
      await offlineScoringDb.queueOfflineMatch({
        teamA: payload.teamA,
        teamB: payload.teamB,
        venue: payload.venue,
        overs: payload.overs,
      });
      return false;
    }
    const cleanVenue = payload.venue.trim() || 'Local Cricket Ground';
    const cleanUmpires = payload.umpires?.trim();
    const modePrefix = payload.scheduleMode ? `[${payload.scheduleMode}] ` : '';
    const tListRes = await fetch(`${SUPABASE_URL}/rest/v1/tournaments?select=id&limit=1`, { headers });
    const tList = tListRes.ok ? await tListRes.json() : [];
    const fallbackTournamentId = Array.isArray(tList) && tList[0]?.id ? tList[0].id : undefined;
    const res = await fetch(`${SUPABASE_URL}/rest/v1/matches`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...(fallbackTournamentId ? { tournament_id: fallbackTournamentId } : {}),
        match_number: Math.floor(Date.now() / 1000) % 1000,
        team_a_id: teamAId,
        team_b_id: teamBId,
        venue: `${modePrefix}${cleanUmpires ? `${cleanVenue} • Umpires: ${cleanUmpires}` : cleanVenue}`,
        overs: payload.overs || 10,
        match_type: payload.matchType || `T${payload.overs || 10}`,
        ball_type: 'green_tennis',
        status: 'scheduled',
        match_date: new Date().toISOString(),
      }),
    });
    if (!res.ok) {
      await offlineScoringDb.queueOfflineMatch({
        teamA: payload.teamA,
        teamB: payload.teamB,
        venue: payload.venue,
        overs: payload.overs,
      });
      return false;
    }
    return true;
  } catch {
    await offlineScoringDb.queueOfflineMatch({
      teamA: payload.teamA,
      teamB: payload.teamB,
      venue: payload.venue,
      overs: payload.overs,
    });
    return false;
  }
}

export async function fetchMobileTeams() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/teams?select=*&order=created_at.desc`, {
      headers,
    });
    return res.ok ? await res.json() : [];
  } catch {
    return [];
  }
}

export async function createMobileTeamInSupabase(payload: {
  name: string;
  city: string;
  contact_phone?: string;
}): Promise<boolean> {
  try {
    const clean = payload.name.trim();
    const slug = `${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;
    const res = await fetch(`${SUPABASE_URL}/rest/v1/teams`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: clean,
        short_name: clean.slice(0, 3).toUpperCase(),
        slug,
        city: payload.city.trim() || 'Godda',
        contact_phone: payload.contact_phone?.trim() || '',
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteMobileTeamInSupabase(id: string): Promise<boolean> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/teams?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers,
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchMobileMatches() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/matches?select=*&order=created_at.desc`, {
      headers,
    });
    return res.ok ? await res.json() : [];
  } catch {
    return [];
  }
}

export async function updateMobileMatchInSupabase(
  id: string,
  patch: Record<string, any>
): Promise<boolean> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/matches?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(patch),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteMobileMatchInSupabase(id: string): Promise<boolean> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/matches?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers,
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchMobilePlatformSettings(): Promise<Record<string, any> | null> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/platform_settings?key=eq.site_branding&select=key,value&limit=1`,
      { headers }
    );
    if (!res.ok) return null;
    const rows = await res.json();
    const row = Array.isArray(rows) && rows[0] ? rows[0] : null;
    return row?.value && typeof row.value === 'object' ? row.value : null;
  } catch {
    return null;
  }
}

export async function saveMobilePlatformSettings(payload: {
  site_name: string;
  support_email: string;
  support_phone: string;
  registrations_open: boolean;
  maintenance_mode: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const existing = (await fetchMobilePlatformSettings()) || {};
    const mergedValue = {
      ...existing,
      site_name: payload.site_name,
      contact_email: payload.support_email,
      contact_phone: payload.support_phone,
      registrations_open: payload.registrations_open,
      maintenance_mode: payload.maintenance_mode,
    };
    const res = await fetch(`${SUPABASE_URL}/rest/v1/platform_settings?on_conflict=key`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify({
        key: 'site_branding',
        value: mergedValue,
        description: 'Complete CMS site branding and platform metadata',
        updated_at: new Date().toISOString(),
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { ok: false, error: `HTTP ${res.status}: ${errText || 'Failed to save platform settings'}` };
    }
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Network error while saving settings' };
  }
}

export async function fetchMobileManagedAccounts() {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/organizer_managed_accounts?select=*&order=created_at.desc`,
      { headers }
    );
    return res.ok ? await res.json() : [];
  } catch {
    return [];
  }
}

export async function createMobileManagedAccount(payload: {
  role: 'organizer' | 'scorer' | 'umpire' | 'team_manager' | 'player';
  name: string;
  username: string;
  password: string;
  phone: string;
  tournamentName: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const cleanEmail = payload.username.trim().toLowerCase();
    const digits = payload.phone.replace(/\D/g, '');
    const dupFilters: string[] = [];
    if (cleanEmail) {
      dupFilters.push(`username.eq.${encodeURIComponent(cleanEmail)}`);
    }
    if (digits.length >= 10) {
      dupFilters.push(`phone.ilike.*${encodeURIComponent(digits.slice(-10))}*`);
    }
    if (dupFilters.length > 0) {
      const checkRes = await fetch(
        `${SUPABASE_URL}/rest/v1/organizer_managed_accounts?or=(${dupFilters.join(',')})&select=id,username,phone,status&limit=1`,
        { headers }
      );
      if (checkRes.ok) {
        const existing = await checkRes.json();
        if (Array.isArray(existing) && existing.length > 0) {
          const st = existing[0]?.status;
          if (st === 'disabled' || st === 'suspended') {
            return {
              success: false,
              error: 'This account has been deactivated by the administrator and cannot be re-registered.',
            };
          }
          return {
            success: false,
            error: 'An account with this Email ID or Mobile Number already exists. Please sign in instead.',
          };
        }
      }
    }

    const res = await fetch(`${SUPABASE_URL}/rest/v1/organizer_managed_accounts`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'return=representation' },
      body: JSON.stringify({
        role: payload.role,
        name: payload.name.trim(),
        username: cleanEmail,
        password: await hashPasswordSha256(payload.password.trim()),
        phone: payload.phone.trim(),
        tournament_name: payload.tournamentName.trim() || 'CricketMitra',
        assigned_match: payload.role === 'scorer' ? 'Live Scorer' : 'Official',
        status: 'active',
      }),
    });
    if (!res.ok) return { success: false, error: await res.text() };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error' };
  }
}

export async function toggleMobileAccountStatus(
  id: string,
  status: 'active' | 'disabled'
): Promise<boolean> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function updateMobileAccountRole(
  id: string,
  role: 'organizer' | 'team_manager' | 'scorer'
): Promise<boolean> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ role, updated_at: new Date().toISOString() }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteMobileManagedAccount(id: string): Promise<boolean> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers,
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export interface MobileLiveMatchItem {
  id: string;
  tournamentId: string;
  tournamentName: string;
  teamAName: string;
  teamBName: string;
  venue: string;
  overs: number;
  status: string;
  matchType: string;
  roundName: string;
  runs: number;
  wickets: number;
  oversFormatted: string;
  recentBalls: string[];
  crr: number;
}

export async function fetchMobileLiveMatchesWithSnapshots(): Promise<MobileLiveMatchItem[]> {
  try {
    const [mRes, tRes, sRes, trRes] = await Promise.all([
      fetch(`${SUPABASE_URL}/rest/v1/matches?select=*&order=created_at.desc&limit=25`, { headers }),
      fetch(`${SUPABASE_URL}/rest/v1/teams?select=id,name`, { headers }),
      fetch(`${SUPABASE_URL}/rest/v1/match_score_snapshots?select=*`, { headers }),
      fetch(`${SUPABASE_URL}/rest/v1/tournaments?select=id,name`, { headers }),
    ]);
    if (!mRes.ok) return [];
    const matches = await mRes.json();
    const teams = tRes.ok ? await tRes.json() : [];
    const snapshots = sRes.ok ? await sRes.json() : [];
    const tournaments = trRes.ok ? await trRes.json() : [];

    const teamMap = new Map<string, string>();
    if (Array.isArray(teams)) {
      teams.forEach((t: any) => teamMap.set(t.id, t.name));
    }
    const tournMap = new Map<string, string>();
    if (Array.isArray(tournaments)) {
      tournaments.forEach((tr: any) => tournMap.set(tr.id, tr.name));
    }
    const snapMap = new Map<string, any>();
    if (Array.isArray(snapshots)) {
      snapshots.forEach((s: any) => snapMap.set(s.match_id, s.snapshot || {}));
    }

    if (!Array.isArray(matches)) return [];
    return matches.map((m: any) => {
      const snap = snapMap.get(m.id) || {};
      return {
        id: m.id,
        tournamentId: m.tournament_id || '',
        tournamentName: tournMap.get(m.tournament_id) || 'CricketMitra Tournament',
        teamAName: teamMap.get(m.team_a_id) || 'Team A',
        teamBName: teamMap.get(m.team_b_id) || 'Team B',
        venue: m.venue || 'Local Ground',
        overs: m.overs || 10,
        status: m.status || 'upcoming',
        matchType: m.match_type || 'T10',
        roundName: m.round_name || 'Match',
        runs: Number(snap.total_runs || 0),
        wickets: Number(snap.total_wickets || 0),
        oversFormatted: String(snap.overs_formatted || '0.0'),
        recentBalls: Array.isArray(snap.recent_balls) ? snap.recent_balls : [],
        crr: Number(snap.current_run_rate || 0),
      };
    });
  } catch {
    return [];
  }
}

export async function fetchMobileTournaments(): Promise<any[]> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/tournaments?select=*&order=created_at.desc`, {
      headers,
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function logMobileAuditEvent(payload: {
  action: string;
  entityType: string;
  entityId: string;
  actor?: string;
  role?: string;
  target?: string;
}): Promise<void> {
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/audit_logs`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        action: payload.action.slice(0, 90),
        entity_type: payload.entityType.slice(0, 45),
        entity_id: payload.entityId.slice(0, 90),
        details: {
          actor: payload.actor || 'mobile_user',
          role: payload.role || 'official',
          target: payload.target || payload.entityId,
          platform: 'android',
          loggedAt: new Date().toISOString(),
        },
      }),
    });
  } catch {
    // non-blocking audit log
  }
}

export async function fetchMobileAuditLogs(): Promise<any[]> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/audit_logs?select=*&order=created_at.desc&limit=50`,
      { headers }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function fetchMobileLockedXI(matchId?: string): Promise<{
  teamName?: string;
  players?: string[];
  impactPlayer?: string;
  tossPreference?: string;
} | null> {
  try {
    if (matchId) {
      const mRes = await fetch(
        `${SUPABASE_URL}/rest/v1/platform_settings?key=eq.${encodeURIComponent(`locked_xi_${matchId}`)}&select=value&limit=1`,
        { headers }
      );
      if (mRes.ok) {
        const mRows = await mRes.json();
        if (Array.isArray(mRows) && mRows[0]?.value) return mRows[0].value;
      }
    }
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/platform_settings?key=eq.latest_locked_xi&select=value&limit=1`,
      { headers }
    );
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) && rows[0]?.value ? rows[0].value : null;
  } catch {
    return null;
  }
}

export async function saveMobileLockedXI(payload: {
  teamName: string;
  players: string[];
  matchId?: string;
}): Promise<boolean> {
  try {
    const value = {
      teamName: payload.teamName.trim(),
      players: payload.players.slice(0, 11),
      lockedAt: new Date().toISOString(),
    };
    const keysToWrite = payload.matchId
      ? [`locked_xi_${payload.matchId}`, 'latest_locked_xi']
      : ['latest_locked_xi'];
    let allOk = true;
    for (const key of keysToWrite) {
      const checkRes = await fetch(
        `${SUPABASE_URL}/rest/v1/platform_settings?key=eq.${encodeURIComponent(key)}&select=id&limit=1`,
        { headers }
      );
      const existing = checkRes.ok ? await checkRes.json() : [];
      if (Array.isArray(existing) && existing[0]?.id) {
        const patchRes = await fetch(
          `${SUPABASE_URL}/rest/v1/platform_settings?id=eq.${encodeURIComponent(existing[0].id)}`,
          {
            method: 'PATCH',
            headers,
            body: JSON.stringify({ value }),
          }
        );
        if (!patchRes.ok) allOk = false;
      } else {
        const postRes = await fetch(`${SUPABASE_URL}/rest/v1/platform_settings`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ key, value }),
        });
        if (!postRes.ok) allOk = false;
      }
    }
    return allOk;
  } catch {
    return false;
  }
}
