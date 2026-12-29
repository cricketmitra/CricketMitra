import { createClient } from '@supabase/supabase-js';
import { Tournament, Match, MatchScoreSnapshot, Player, Team, StandingsRow } from '@cricketmitra/shared';
import { computeUpdatedStandingRow } from '../shared/scoring/cricketEngine';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    /^https?:\/\//i.test(supabaseUrl) &&
    supabaseAnonKey &&
    !supabaseUrl.includes('placeholder') &&
    !supabaseUrl.includes('example')
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false },
      global: {
        headers: { 'x-application-name': 'cricketmitra-web' },
      },
    })
  : null;

/**
 * High-performance cached data access layer.
 * Strictly requests only necessary columns to minimize Supabase free-tier bandwidth.
 * Built with full try-catch guards to guarantee resilient builds even during network timeouts.
 */
// Explicit public projections: never use select('*') on tables that have
// private columns (players.phone/user_id, teams.contact_phone, etc.).
const PUBLIC_TOURNAMENT_COLUMNS =
  'id, name, slug, logo_url, banner_url, locality_id, venue_name, start_date, end_date, registration_start_date, registration_end_date, entry_fee, prize_first, prize_second, prize_third, prize_details, format, match_type, overs, ball_type, rules, team_limit, registered_teams_count, description, contact_number, status, created_at, updated_at';

const PUBLIC_MATCH_COLUMNS =
  'id, tournament_id, match_number, round_name, team_a_id, team_b_id, venue, match_date, overs, match_type, ball_type, toss_winner_team_id, toss_decision, status, current_innings, winner_team_id, win_margin, player_of_the_match_id, scorer_id, scorer_name, youtube_stream_url, youtube_live_url, created_at, updated_at';

const PUBLIC_TEAM_COLUMNS =
  'id, name, short_name, slug, logo_url, city, district, captain_id, manager_id, matches_played, matches_won, matches_lost, matches_tied, created_at, updated_at';

const PUBLIC_PLAYER_COLUMNS =
  'id, tournament_id, full_name, slug, profile_photo_url, batting_style, bowling_style, playing_role, city, jersey_number, matches, innings, runs, highest_score, highest_score_not_out, batting_average, batting_strike_rate, fifties, hundreds, fours, sixes, wickets, overs_bowled, runs_conceded, bowling_average, bowling_economy, best_bowling_figures, catches, run_outs, stumpings, created_at, updated_at';

export async function getTournaments(options?: { includeDrafts?: boolean }): Promise<Tournament[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      let query = supabase
        .from('tournaments')
        .select(PUBLIC_TOURNAMENT_COLUMNS)
        .is('archived_at', null);

      if (!options?.includeDrafts) {
        query = query.neq('status', 'draft');
      }

      const { data, error } = await query.order('created_at', { ascending: false });

      if (!error && data) {
        // RLS on tournament_registrations intentionally denies anon reads, so
        // use the persisted counter instead of attempting a private-table query.
        return (data as unknown as Tournament[]).map((t) => ({
          ...t,
          registered_teams_count: Number(t.registered_teams_count || 0),
        }));
      }
    } catch (err) {
      console.warn('Supabase getTournaments error:', err);
    }
    return [];
  }
  return [];
}

export async function getTournamentBySlug(slug: string): Promise<Tournament | null> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('tournaments')
        .select(PUBLIC_TOURNAMENT_COLUMNS)
        .is('archived_at', null)
        .eq('slug', slug)
        .single();

      if (!error && data) {
        return data as Tournament;
      }
    } catch (err) {
      console.warn('Supabase getTournamentBySlug error:', err);
    }
    return null;
  }
  return null;
}

function extractMotmFromMargin(margin: string): string {
  const m = String(margin || '').match(/motm\s*:\s*([^•|\n]+)/i);
  return m && m[1] ? m[1].trim() : '';
}

function normalizeMatchRow(
  row: any,
  teamNameById?: Map<string, string>,
  playerNameById?: Map<string, string>
): Match {
  const m = { ...(row || {}) };
  const aId = String(m.team_a_id || '');
  const bId = String(m.team_b_id || '');
  if (teamNameById) {
    if (aId && teamNameById.has(aId)) m.team_a_name = teamNameById.get(aId);
    if (bId && teamNameById.has(bId)) m.team_b_name = teamNameById.get(bId);
  }
  const potmId = String(m.player_of_the_match_id || '');
  if (potmId && playerNameById?.has(potmId)) {
    m.player_of_the_match_name = playerNameById.get(potmId);
  } else if (!m.player_of_the_match_name) {
    const parsed = extractMotmFromMargin(String(m.win_margin || ''));
    if (parsed) m.player_of_the_match_name = parsed;
  }
  const round = String(m.round_name || '').trim();
  if ((!m.team_a_name || !m.team_b_name) && round.toLowerCase().includes(' vs ')) {
    const parts = round.split(/\s+vs\s+/i);
    if (!m.team_a_name && parts[0]) m.team_a_name = parts[0].trim();
    if (!m.team_b_name && parts[1]) m.team_b_name = parts[1].trim();
  }
  return m as Match;
}

async function resolveTeamNamesOnMatches(rows: any[]): Promise<Match[]> {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const teamNameById = new Map<string, string>();
  const playerNameById = new Map<string, string>();
  if (isSupabaseConfigured && supabase) {
    const ids = Array.from(
      new Set(
        rows
          .flatMap((r) => [String(r?.team_a_id || ''), String(r?.team_b_id || '')])
          .filter((id) => id.length > 0)
      )
    );
    const potmIds = Array.from(
      new Set(
        rows
          .map((r) => String(r?.player_of_the_match_id || ''))
          .filter((id) => id.length > 0)
      )
    );
    try {
      const [teamRes, playerRes] = await Promise.all([
        ids.length > 0 ? supabase.from('teams').select('id, name').in('id', ids) : Promise.resolve({ data: [] }),
        potmIds.length > 0 ? supabase.from('players').select('id, full_name').in('id', potmIds) : Promise.resolve({ data: [] }),
      ]);
      if (Array.isArray((teamRes as any)?.data)) {
        for (const t of (teamRes as any).data) {
          if (t?.id && t?.name) teamNameById.set(String(t.id), String(t.name));
        }
      }
      if (Array.isArray((playerRes as any)?.data)) {
        for (const p of (playerRes as any).data) {
          if (p?.id && p?.full_name) playerNameById.set(String(p.id), String(p.full_name));
        }
      }
    } catch (err) {
      console.warn('resolveTeamNamesOnMatches error:', err);
    }
  }
  return rows.map((r) => normalizeMatchRow(r, teamNameById, playerNameById));
}

export async function getLiveMatches(): Promise<Match[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('matches')
        .select('id, tournament_id, match_number, round_name, team_a_id, team_b_id, venue, match_date, overs, match_type, ball_type, toss_winner_team_id, toss_decision, status, result_type, current_innings, winner_team_id, win_margin, scorer_id, youtube_live_url, youtube_stream_url')
        .is('archived_at', null)
        .in('status', ['in_progress', 'innings_break', 'super_over', 'toss']);

      if (!error && data) {
        return resolveTeamNamesOnMatches(data as any[]);
      }
    } catch (err) {
      console.warn('Supabase getLiveMatches error:', err);
    }
    return [];
  }
  return [];
}

export async function getAllMatches(): Promise<Match[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('matches')
        .select(PUBLIC_MATCH_COLUMNS)
        .is('archived_at', null)
        .order('match_date', { ascending: false });

      if (!error && data) {
        return resolveTeamNamesOnMatches(data as any[]);
      }
    } catch (err) {
      console.warn('Supabase getAllMatches error:', err);
    }
    return [];
  }
  return [];
}

export async function getMatchById(id: string): Promise<Match | null> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('matches')
        .select(PUBLIC_MATCH_COLUMNS)
        .is('archived_at', null)
        .eq('id', id)
        .single();

      if (!error && data) {
        const resolved = await resolveTeamNamesOnMatches([data]);
        return resolved[0] || normalizeMatchRow(data);
      }
    } catch (err) {
      console.warn('Supabase getMatchById error:', err);
    }
    return null;
  }
  return null;
}

function createEmptyScoreSnapshot(matchId: string): MatchScoreSnapshot {
  return {
    match_id: matchId,
    current_innings: 1,
    batting_team_id: '',
    batting_team_name: 'Team A',
    bowling_team_id: '',
    bowling_team_name: 'Team B',
    total_runs: 0,
    total_wickets: 0,
    legal_balls: 0,
    overs_formatted: '0.0',
    max_overs: 20,
    current_run_rate: 0,
    current_striker: {
      player_id: '',
      player_name: 'Striker',
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      strike_rate: 0,
    },
    current_non_striker: {
      player_id: '',
      player_name: 'Non-Striker',
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      strike_rate: 0,
    },
    current_bowler: {
      player_id: '',
      player_name: 'Bowler',
      overs_formatted: '0.0',
      legal_balls: 0,
      maidens: 0,
      runs_conceded: 0,
      wickets: 0,
      economy: 0,
    },
    partnership: { runs: 0, balls: 0 },
    recent_balls: [],
    status: 'scheduled',
    last_updated: new Date().toISOString(),
  };
}

// In-memory cache only. Persistent score state is always written through
// the authenticated /api/scoring endpoint and read from Supabase.
const scoreSnapshotsMap: Record<string, MatchScoreSnapshot> = {};
let dynamicScoreSnapshot: MatchScoreSnapshot = createEmptyScoreSnapshot('');

async function postJson(url: string, body: unknown): Promise<{ ok: boolean; data?: any; error?: string }> {
  if (typeof window === 'undefined') return { ok: false, error: 'Browser context required' };
  try {
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || json?.success === false) {
      return { ok: false, error: json?.error || `Request failed (${res.status})` };
    }
    return { ok: true, data: json };
  } catch {
    return { ok: false, error: 'Network request failed' };
  }
}

export async function setMatchSnapshot(matchId: string, snapshot: MatchScoreSnapshot): Promise<boolean> {
  const ok = await updateScoreSnapshot(matchId, snapshot);
  if (ok) {
    scoreSnapshotsMap[matchId] = snapshot;
    dynamicScoreSnapshot = snapshot;
  }
  return ok;
}

export async function getScoreSnapshot(matchId: string): Promise<MatchScoreSnapshot> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('match_score_snapshots')
        .select('snapshot')
        .eq('match_id', matchId)
        .single();

      if (!error && data?.snapshot) {
        return data.snapshot as MatchScoreSnapshot;
      }
    } catch (err) {
      console.warn('Supabase getScoreSnapshot error:', err);
    }
  }

  if (scoreSnapshotsMap[matchId]) {
    return scoreSnapshotsMap[matchId];
  }
  return createEmptyScoreSnapshot(matchId);
}

export async function updateScoreSnapshot(matchId: string, nextState: MatchScoreSnapshot): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const res = await postJson('/api/scoring', {
    action: 'save_snapshot',
    matchId,
    snapshot: { ...nextState, match_id: matchId },
  });
  if (!res.ok) {
    console.warn('Score snapshot save failed:', res.error);
    return false;
  }
  scoreSnapshotsMap[matchId] = nextState;
  dynamicScoreSnapshot = nextState;
  return true;
}

export async function updateMatchStreamUrl(
  matchId: string,
  youtubeStreamUrl: string | null
): Promise<boolean> {
  const res = await postJson('/api/scoring', {
    action: 'save_stream',
    matchId,
    url: youtubeStreamUrl || '',
  });
  return res.ok;
}

export async function completeMatchAndStandingsInDb(params: {
  matchId: string;
  tournamentId?: string;
  winnerTeamId: string;
  loserTeamId: string;
  winMargin: string;
  winnerRuns: number;
  winnerOversDecimal: number;
  loserRuns: number;
  loserOversDecimal: number;
  playerUpdates?: Array<{
    playerName: string;
    runs?: number;
    balls?: number;
    wickets?: number;
  }>;
}): Promise<boolean> {
  const res = await postJson('/api/scoring', {
    action: 'complete_match',
    ...params,
  });
  return res.ok;
}

async function resolveOrCreateTeamId(teamName: string): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase || !teamName.trim()) return null;
  const clean = teamName.trim();
  const { data: found } = await supabase
    .from('teams')
    .select('id')
    .is('archived_at', null)
    .ilike('name', clean)
    .limit(1)
    .single();
  if (found?.id) return found.id;
  const created = await createTeamInDb({
    name: clean,
    short_name:
      clean
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 4) || 'TM',
    city: 'Local Ground',
  });
  return created?.id || null;
}

export async function createFixturesInDb(
  tournamentId: string,
  items: Array<{
    matchNumber: number;
    roundName: string;
    teamAName: string;
    teamBName: string;
    venue: string;
    matchDate: string;
    overs: number;
    ballType: string;
  }>
): Promise<string[]> {
  if (!isSupabaseConfigured) return [];
  const insertedIds: string[] = [];
  for (const item of items) {
    try {
      const [teamAId, teamBId] = await Promise.all([
        resolveOrCreateTeamId(item.teamAName),
        resolveOrCreateTeamId(item.teamBName),
      ]);
      if (!teamAId || !teamBId) {
        insertedIds.push('');
        continue;
      }
      const res = await postJson('/api/entities/manage', {
        entity: 'matches',
        action: 'create',
        payload: {
          tournament_id: tournamentId,
          match_number: item.matchNumber,
          round_name: item.roundName,
          team_a_id: teamAId,
          team_b_id: teamBId,
          venue: item.venue || 'Main Ground',
          match_date: item.matchDate || new Date().toISOString(),
          overs: item.overs || 12,
          status: 'scheduled',
        },
      });
      insertedIds.push(res.ok ? String(res.data?.data?.id || '') : '');
    } catch {
      insertedIds.push('');
    }
  }
  return insertedIds;
}

export async function createTournamentInDb(input: {
  name: string;
  format?: string;
  ball_type?: string;
  venue_name: string;
  entry_fee?: number;
  prize_first?: number;
  start_date?: string;
  end_date?: string;
  status?: string;
  contact_number?: string;
}): Promise<Tournament | null> {
  const slug = `${input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const res = await postJson('/api/tournaments/manage', {
    action: 'create',
    payload: {
      name: input.name,
      slug,
      venue_name: input.venue_name,
      start_date: input.start_date || today,
      end_date: input.end_date || today,
      registration_start_date: today,
      registration_end_date: input.start_date || today,
      entry_fee: input.entry_fee ?? 0,
      prize_first: input.prize_first ?? 0,
      format: input.format || 'knockout',
      overs: 20,
      ball_type: input.ball_type || 'green_tennis',
      team_limit: 16,
      description: `${input.name} at ${input.venue_name}`,
      contact_number: input.contact_number || '',
    },
  });
  if (!res.ok) {
    console.warn('createTournamentInDb error:', res.error);
    return null;
  }
  return (res.data?.data || null) as Tournament | null;
}

export async function updateTournamentStatusInDb(
  id: string,
  status: string,
  prizeDetailsPatch?: Record<string, any>
): Promise<boolean> {
  const res = await postJson('/api/tournaments/manage', {
    action: 'status',
    id,
    status,
    prize_details_patch: prizeDetailsPatch,
  });
  return res.ok;
}

export async function updateTournamentInDb(
  id: string,
  patch: Record<string, any>
): Promise<{ success: boolean; error?: string; data?: Tournament }> {
  const res = await postJson('/api/tournaments/manage', {
    action: 'update',
    id,
    patch,
  });
  if (!res.ok) return { success: false, error: res.error || 'Failed to update tournament' };
  return { success: true, data: res.data?.data as Tournament };
}

export async function deleteTournamentInDb(id: string): Promise<boolean> {
  const res = await postJson('/api/tournaments/manage', { action: 'delete', id });
  return res.ok;
}

export async function createTeamInDb(input: {
  name: string;
  short_name: string;
  city: string;
  captain_name?: string;
  logo_url?: string;
}): Promise<Team | null> {
  const slug = `${input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;
  const res = await postJson('/api/entities/manage', {
    entity: 'teams',
    action: 'create',
    payload: {
      name: input.name,
      short_name: input.short_name,
      slug,
      city: input.city,
      district: 'Godda',
      logo_url: input.logo_url || null,
    },
  });
  if (!res.ok) {
    console.warn('createTeamInDb error:', res.error);
    return null;
  }
  return (res.data?.data || null) as Team | null;
}

export async function deleteTeamInDb(id: string): Promise<boolean> {
  const res = await postJson('/api/entities/manage', { entity: 'teams', action: 'delete', id });
  return res.ok;
}

export async function createPlayerInDb(input: {
  full_name: string;
  city: string;
  playing_role?: string;
}): Promise<Player | null> {
  const slug = `${input.full_name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;
  const res = await postJson('/api/entities/manage', {
    entity: 'players',
    action: 'create',
    payload: {
      full_name: input.full_name,
      slug,
      city: input.city,
      playing_role: input.playing_role || 'Batsman',
    },
  });
  if (!res.ok) {
    console.warn('createPlayerInDb error:', res.error);
    return null;
  }
  return (res.data?.data || null) as Player | null;
}

export async function deletePlayerInDb(id: string): Promise<boolean> {
  const res = await postJson('/api/entities/manage', { entity: 'players', action: 'delete', id });
  return res.ok;
}

export async function deleteMatchInDb(id: string): Promise<boolean> {
  const res = await postJson('/api/entities/manage', { entity: 'matches', action: 'delete', id });
  return res.ok;
}

export async function updateTeamInDb(
  id: string,
  input: { name?: string; short_name?: string; city?: string; captain_name?: string }
): Promise<boolean> {
  const res = await postJson('/api/entities/manage', {
    entity: 'teams',
    action: 'update',
    id,
    payload: input,
  });
  return res.ok;
}

export async function updateUserProfileInDb(input: {
  id: string;
  username?: string;
  role?: string;
  name: string;
  phone?: string;
  locality?: string;
  avatar_url?: string;
}): Promise<boolean> {
  try {
    const body: Record<string, unknown> = {};
    if (input.name && input.name.trim()) body.name = input.name.trim();
    if (input.phone !== undefined) body.phone = input.phone || '';
    if (input.avatar_url !== undefined) body.avatarUrl = input.avatar_url || '';
    if (Object.keys(body).length === 0) return false;
    const res = await fetch('/api/accounts/profile', {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => null);
    return res.ok && json?.success !== false;
  } catch {
    return false;
  }
}

export async function changeUserPasswordInDb(input: {
  username: string;
  currentPassword: string;
  newPassword: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (input.newPassword.trim().length < 8) {
    return { ok: false, error: 'New password must be at least 8 characters.' };
  }
  const res = await postJson('/api/accounts/profile', {
    action: 'change_password',
    currentPassword: input.currentPassword,
    newPassword: input.newPassword,
  });
  return res.ok ? { ok: true } : { ok: false, error: res.error || 'Could not update password.' };
}

export async function getTeams(): Promise<Team[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      const [{ data, error }, { data: completedMatches }] = await Promise.all([
        supabase
          .from('teams')
          .select(PUBLIC_TEAM_COLUMNS)
          .is('archived_at', null)
          .order('matches_won', { ascending: false }),
        supabase
          .from('matches')
          .select('team_a_id, team_b_id, winner_team_id, win_margin, result_type')
          .is('archived_at', null)
          .eq('status', 'completed'),
      ]);

      if (!error && data) {
        const statsByTeam = new Map<string, { played: number; won: number; lost: number; tied: number }>();
        const ensure = (id: string) => {
          if (!statsByTeam.has(id)) statsByTeam.set(id, { played: 0, won: 0, lost: 0, tied: 0 });
          return statsByTeam.get(id)!;
        };
        if (Array.isArray(completedMatches)) {
          for (const m of completedMatches as any[]) {
            const aId = String(m?.team_a_id || '');
            const bId = String(m?.team_b_id || '');
            const wId = String(m?.winner_team_id || '');
            const marginLower = String(m?.win_margin || '').toLowerCase();
            const rt = String(m?.result_type || '').toLowerCase();
            const isNoResult =
              rt === 'no_result' ||
              marginLower.includes('no result') ||
              marginLower.includes('abandoned') ||
              marginLower.includes('cancelled');
            if (isNoResult) continue;
            const isTie = rt === 'tie' || marginLower.includes('tied');
            if (aId) {
              const s = ensure(aId);
              s.played += 1;
              if (isTie) s.tied += 1;
              else if (wId && wId === aId) s.won += 1;
              else if (wId && wId === bId) s.lost += 1;
            }
            if (bId) {
              const s = ensure(bId);
              s.played += 1;
              if (isTie) s.tied += 1;
              else if (wId && wId === bId) s.won += 1;
              else if (wId && wId === aId) s.lost += 1;
            }
          }
        }
        return (data as unknown as Team[])
          .map((t) => {
            const live = statsByTeam.get(String(t.id));
            if (!live) return t;
            return {
              ...t,
              matches_played: live.played,
              matches_won: live.won,
              matches_lost: live.lost,
              matches_tied: live.tied,
            };
          })
          .sort((a, b) => Number(b.matches_won || 0) - Number(a.matches_won || 0) || Number(b.matches_played || 0) - Number(a.matches_played || 0));
      }
    } catch (err) {
      console.warn('Supabase getTeams error:', err);
    }
    return [];
  }
  return [];
}

export async function getPlayers(tournamentId?: string): Promise<Player[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      let query = supabase
        .from('players')
        .select(PUBLIC_PLAYER_COLUMNS)
        .is('archived_at', null)
        .eq('status', 'active')
        .is('merged_into_player_id', null);

      if (tournamentId) {
        query = query.eq('tournament_id', tournamentId);
      }

      const { data, error } = await query.order('runs', { ascending: false });

      if (!error && data) {
        return data as unknown as Player[];
      }
    } catch (err) {
      console.warn('Supabase getPlayers error:', err);
    }
    return [];
  }
  return [];
}

export async function getStandings(tournamentId?: string): Promise<StandingsRow[]> {
  if (isSupabaseConfigured && supabase && tournamentId) {
    try {
      const { data, error } = await supabase
        .from('team_tournament_stats')
        .select('*')
        .eq('tournament_id', tournamentId)
        .order('points', { ascending: false });

      if (!error && data) {
        const rows = data as StandingsRow[];
        const missingIds = Array.from(
          new Set(
            rows
              .filter((r) => !String((r as any).team_name || '').trim() && r.team_id)
              .map((r) => String(r.team_id))
          )
        );
        const nameMap = new Map<string, string>();
        if (missingIds.length > 0) {
          const { data: teamRows } = await supabase.from('teams').select('id, name').in('id', missingIds);
          if (Array.isArray(teamRows)) {
            for (const t of teamRows) {
              if (t?.id && t?.name) nameMap.set(String(t.id), String(t.name));
            }
          }
        }
        return rows
          .map((r) => ({
            ...r,
            team_name: String((r as any).team_name || '').trim() || nameMap.get(String(r.team_id)) || 'Team',
          }))
          .sort(
            (a, b) =>
              Number(b.points || 0) - Number(a.points || 0) ||
              Number(b.net_run_rate || 0) - Number(a.net_run_rate || 0) ||
              Number(b.won || 0) - Number(a.won || 0)
          );
      }
    } catch (err) {
      console.warn('Supabase getStandings error:', err);
    }
    return [];
  }
  return [];
}

export async function getConfirmedTournamentAwards(tournamentId?: string): Promise<{
  manOfTheSeries?: { playerId: string; playerName: string; summary?: string };
  motmByMatchId: Record<string, { playerId: string; playerName: string; summary?: string }>;
}> {
  const empty = { motmByMatchId: {} as Record<string, { playerId: string; playerName: string; summary?: string }> };
  if (!isSupabaseConfigured || !supabase || !tournamentId) return empty;
  try {
    const { data, error } = await supabase
      .from('awards')
      .select('category, player_id, match_id, summary, status')
      .eq('tournament_id', tournamentId)
      .eq('status', 'confirmed');
    if (error || !Array.isArray(data) || data.length === 0) return empty;
    const playerIds = Array.from(
      new Set(data.map((a: any) => String(a?.player_id || '')).filter(Boolean))
    );
    const nameMap = new Map<string, string>();
    if (playerIds.length > 0) {
      const { data: pRows } = await supabase
        .from('players')
        .select('id, full_name')
        .in('id', playerIds);
      if (Array.isArray(pRows)) {
        for (const p of pRows as any[]) {
          if (p?.id && p?.full_name) nameMap.set(String(p.id), String(p.full_name));
        }
      }
    }
    let manOfTheSeries: { playerId: string; playerName: string; summary?: string } | undefined;
    const motmByMatchId: Record<string, { playerId: string; playerName: string; summary?: string }> = {};
    for (const a of data as any[]) {
      const pid = String(a?.player_id || '');
      const pname = nameMap.get(pid) || '';
      if (!pname) continue;
      if (a.category === 'player_of_series' || a.category === 'player_of_the_series' || a.category === 'man_of_the_series') {
        manOfTheSeries = {
          playerId: pid,
          playerName: pname,
          summary: a.summary ? String(a.summary) : undefined,
        };
      } else if (a.category === 'player_of_the_match' && a.match_id) {
        motmByMatchId[String(a.match_id)] = {
          playerId: pid,
          playerName: pname,
          summary: a.summary ? String(a.summary) : undefined,
        };
      }
    }
    return { manOfTheSeries, motmByMatchId };
  } catch {
    return empty;
  }
}

export interface SiteBranding {
  site_name: string;
  tagline_hi: string;
  tagline_en: string;
  logo_url: string;
  favicon_url: string;
  theme_color: string;
  contact_email: string;
  contact_phone: string;
  contact_address: string;
  hero_announcement: string;
  social_youtube: string;
  social_facebook: string;
  social_instagram: string;
  social_whatsapp: string;
}

export const DEFAULT_SITE_BRANDING: SiteBranding = {
  site_name: 'CricketMitra',
  tagline_hi: 'क्रिकेट का अपना साथी',
  tagline_en: 'Your Cricket, Your Community.',
  logo_url: '/favicon.svg',
  favicon_url: '/favicon.ico',
  theme_color: '#102D24',
  contact_email: (process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'cricketmitraofficial@gmail.com').trim(),
  contact_phone: '+91 98765 43210',
  contact_address: 'Official Headquarters / Ground Secretariat',
  hero_announcement: 'Live scores & grassroots cricket tournaments across all regions',
  social_youtube: 'https://youtube.com/@cricketmitra',
  social_facebook: 'https://facebook.com/cricketmitra',
  social_instagram: 'https://instagram.com/cricketmitra',
  social_whatsapp: 'https://chat.whatsapp.com/cricketmitra',
};

export async function getSiteBranding(): Promise<SiteBranding> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('platform_settings')
        .select('value')
        .eq('key', 'site_branding')
        .maybeSingle();

      if (!error && data?.value) {
        return { ...DEFAULT_SITE_BRANDING, ...(data.value as Partial<SiteBranding>) };
      }
    } catch (err) {
      console.warn('Supabase getSiteBranding fallback:', err);
    }
  }
  return DEFAULT_SITE_BRANDING;
}

export async function updateSiteBranding(branding: Partial<SiteBranding>): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const current = await getSiteBranding();
  const updated = { ...current, ...branding };
  const res = await postJson('/api/entities/manage', {
    entity: 'platform_settings',
    action: 'save_setting',
    key: 'site_branding',
    value: updated,
  });
  return res.ok;
}

export async function saveWebUserAvatar(usernameOrKey: string, avatarUrl: string): Promise<boolean> {
  if (!usernameOrKey.trim() || !avatarUrl) return false;
  return updateUserProfileInDb({
    id: '',
    username: usernameOrKey,
    name: '',
    avatar_url: avatarUrl,
  });
}

export async function fetchWebUserAvatar(usernameOrKey: string): Promise<string | null> {
  if (!usernameOrKey.trim() || typeof window === 'undefined') return null;
  try {
    const res = await fetch('/api/accounts/profile', { credentials: 'same-origin', cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    if (!data?.success || !data?.user?.avatarUrl) return null;
    if (
      String(data.user.username || '').toLowerCase() !== usernameOrKey.trim().toLowerCase() &&
      String(data.user.name || '').toLowerCase() !== usernameOrKey.trim().toLowerCase()
    ) {
      return null;
    }
    return String(data.user.avatarUrl);
  } catch {
    return null;
  }
}

export interface TournamentRegistrationItem {
  id: string;
  tournament_id: string;
  team_name: string;
  captain_name: string;
  captain_phone: string;
  city_village: string;
  logo_url?: string;
  utr_number?: string;
  payment_method?: string;
  amount_paid?: number;
  status: 'pending_approval' | 'approved' | 'rejected';
  payment_status: 'pending' | 'verified' | 'pay_on_ground';
  notes?: string;
  squad?: Array<{ name: string; role: string; phone?: string; locality?: string }>;
  created_at: string;
  tournament_name?: string;
}

export async function getTournamentRegistrations(): Promise<TournamentRegistrationItem[]> {
  // Direct anonymous reads of registrations are blocked by RLS (PII: phones,
  // payment UTRs). Public pages use the server-only approved projection; the
  // authenticated Android/web management views use the authenticated API.
  if (typeof window === 'undefined') return [];
  try {
    const res = await fetch('/api/public/tournament-registrations', { cache: 'no-store' });
    if (!res.ok) return [];
    const data = await res.json().catch(() => null);
    return Array.isArray(data?.data) ? (data.data as TournamentRegistrationItem[]) : [];
  } catch {
    return [];
  }
}

export async function updateRegistrationStatus(
  id: string,
  status: 'pending_approval' | 'approved' | 'rejected',
  payment_status?: 'pending' | 'verified' | 'pay_on_ground'
): Promise<boolean> {
  const res = await postJson('/api/entities/manage', {
    entity: 'tournament_registrations',
    action: 'update',
    id,
    payload: {
      status,
      ...(payment_status ? { payment_status } : {}),
    },
  });
  return res.ok;
}
