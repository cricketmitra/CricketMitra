const SUPABASE_URL = 'https://lhecaldvnvlxaffjfcnh.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxoZWNhbGR2bnZseGFmZmpmY25oIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQyMTM2OTIsImV4cCI6MjEwOTc4OTY5Mn0.7HrLpORdFABucWnFnXY99VXDTkgO9jmxPAR9nmfZhZ4';

const headers = {
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  'Content-Type': 'application/json',
};

export async function fetchSupabaseTournaments() {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/tournaments?select=*&neq=status.draft&order=start_date.desc`,
    { headers }
  );
  if (!res.ok) return null;
  return res.json();
}

export async function fetchSupabasePlayers() {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/players?select=*&order=runs.desc`,
    { headers }
  );
  if (!res.ok) return null;
  return res.json();
}

export async function insertSupabaseRegistration(payload: {
  tournament_id: string;
  team_name: string;
  captain_name: string;
  captain_phone: string;
  city_village: string;
}) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/tournament_registrations`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'return=representation' },
      body: JSON.stringify({
        ...payload,
        status: 'pending_approval',
        payment_status: 'pay_on_ground',
      }),
    });
    return res.ok;
  } catch {
    return false;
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
        },
        updated_at: new Date().toISOString(),
      }),
    });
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
  overs: number;
  ball_type: string;
  contact_number: string;
}): Promise<boolean> {
  try {
    const slug = `${payload.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;
    const today = new Date().toISOString().split('T')[0];
    const res = await fetch(`${SUPABASE_URL}/rest/v1/tournaments`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: payload.name,
        slug,
        organizer_id: '0c111111-1111-1111-1111-111111111111',
        locality_id: 'c1111111-1111-1111-1111-111111111111',
        venue_name: payload.venue_name,
        start_date: today,
        end_date: today,
        registration_start_date: today,
        registration_end_date: today,
        entry_fee: payload.entry_fee,
        prize_first: payload.prize_first,
        format: 'knockout',
        match_type: 'T20',
        overs: payload.overs,
        ball_type: payload.ball_type,
        team_limit: 16,
        description: `${payload.name} at ${payload.venue_name}`,
        contact_number: payload.contact_number,
        status: 'published',
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function updateMobileTeamInSupabase(
  teamName: string,
  payload: { name?: string; short_name?: string; city?: string; captain_name?: string }
): Promise<boolean> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/teams?name=eq.${encodeURIComponent(teamName)}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ ...payload, updated_at: new Date().toISOString() }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function addMobilePlayerToSupabase(payload: {
  full_name: string;
  city: string;
  playing_role: string;
}): Promise<boolean> {
  try {
    const slug = `${payload.full_name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;
    const res = await fetch(`${SUPABASE_URL}/rest/v1/players`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        full_name: payload.full_name,
        slug,
        city: payload.city,
        playing_role: payload.playing_role,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function updateMobileProfileInSupabase(payload: {
  username: string;
  name: string;
  phone: string;
}): Promise<boolean> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/organizer_managed_accounts?username=eq.${encodeURIComponent(payload.username)}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ name: payload.name, phone: payload.phone }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function changeMobilePasswordInSupabase(payload: {
  username: string;
  newPassword: string;
}): Promise<boolean> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/organizer_managed_accounts?username=eq.${encodeURIComponent(payload.username)}`,
      {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ password: payload.newPassword }),
      }
    );
    return res.ok;
  } catch {
    return false;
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
    return res.ok;
  } catch {
    return false;
  }
}

const MOBILE_API_BASE =
  process.env.EXPO_PUBLIC_SITE_URL || 'https://cricketmitra.live';

export async function uploadMobileMediaToDrive(payload: {
  fileName: string;
  mimeType: string;
  base64Data: string;
  folder?: string;
}): Promise<{ success: boolean; url?: string; storage?: string; error?: string }> {
  try {
    const res = await fetch(`${MOBILE_API_BASE}/api/storage/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: payload.fileName,
        mimeType: payload.mimeType,
        folder: payload.folder || 'mobile',
        base64Data: payload.base64Data,
      }),
    });
    const data = await res.json();
    if (res.ok && data?.success && data?.url) {
      return { success: true, url: data.url, storage: data.storage };
    }
    return { success: false, error: data?.error || 'Upload failed' };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error' };
  }
}
