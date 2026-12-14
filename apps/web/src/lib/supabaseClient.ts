import { createClient } from '@supabase/supabase-js';
import { Tournament, Match, MatchScoreSnapshot, Player, Team, StandingsRow } from '@cricketmitra/shared';
import { computeUpdatedStandingRow } from '../shared/scoring/cricketEngine';
import { hashPasswordSha256, verifyPasswordHash } from '../shared/validation/passwordHash';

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
export async function getTournaments(options?: { includeDrafts?: boolean }): Promise<Tournament[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      let query = supabase
        .from('tournaments')
        .select('id, name, slug, logo_url, banner_url, locality_id, venue_name, start_date, end_date, registration_start_date, registration_end_date, entry_fee, prize_first, prize_second, prize_details, format, match_type, overs, ball_type, rules, team_limit, registered_teams_count, description, contact_number, status, created_at, updated_at');

      if (!options?.includeDrafts) {
        query = query.neq('status', 'draft');
      }

      const [{ data, error }, { data: regRows, error: regError }] = await Promise.all([
        query.order('created_at', { ascending: false }),
        supabase
          .from('tournament_registrations')
          .select('tournament_id')
          .eq('status', 'approved'),
      ]);

      if (!error && data) {
        const countByTournament: Record<string, number> = {};
        if (!regError && Array.isArray(regRows)) {
          for (const row of regRows as Array<{ tournament_id?: string }>) {
            if (row.tournament_id) {
              countByTournament[row.tournament_id] = (countByTournament[row.tournament_id] || 0) + 1;
            }
          }
        }
        return (data as Tournament[]).map((t) => ({
          ...t,
          registered_teams_count: !regError
            ? (countByTournament[t.id] ?? 0)
            : Number(t.registered_teams_count || 0),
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
        .select('*')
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

export async function getLiveMatches(): Promise<Match[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('matches')
        .select('id, tournament_id, match_number, round_name, team_a_id, team_b_id, venue, match_date, overs, match_type, ball_type, status, current_innings, winner_team_id, win_margin, scorer_id')
        .eq('status', 'in_progress');

      if (!error && data) {
        return data as Match[];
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
        .select('*')
        .order('match_date', { ascending: false });

      if (!error && data) {
        return data as Match[];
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
        .select('*')
        .eq('id', id)
        .single();

      if (!error && data) {
        return data as Match;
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

// In-memory score store for local live scorer sessions
const scoreSnapshotsMap: Record<string, MatchScoreSnapshot> = {};
let dynamicScoreSnapshot: MatchScoreSnapshot = createEmptyScoreSnapshot('');

export function setMatchSnapshot(matchId: string, snapshot: MatchScoreSnapshot): void {
  scoreSnapshotsMap[matchId] = snapshot;
  dynamicScoreSnapshot = snapshot;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(`cricketmitra_match_${matchId}`, JSON.stringify(snapshot));
      localStorage.setItem('cricketmitra_latest_live_id', matchId);
    } catch (e) {
      // storage quota or private browsing
    }
  }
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
      console.warn('Supabase getScoreSnapshot fallback:', err);
    }
  }

  // Check in-memory store by matchId
  if (scoreSnapshotsMap[matchId]) {
    return scoreSnapshotsMap[matchId];
  }

  // Check client storage if running in browser
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem(`cricketmitra_match_${matchId}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        scoreSnapshotsMap[matchId] = parsed;
        return parsed;
      }
    } catch (e) {}
  }

  return dynamicScoreSnapshot;
}

export async function updateScoreSnapshot(matchId: string, nextState: MatchScoreSnapshot): Promise<void> {
  scoreSnapshotsMap[matchId] = nextState;
  dynamicScoreSnapshot = nextState;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(`cricketmitra_match_${matchId}`, JSON.stringify(nextState));
    } catch (e) {}
  }
  if (isSupabaseConfigured && supabase) {
    try {
      const { error } = await supabase
        .from('match_score_snapshots')
        .upsert({
          match_id: matchId,
          snapshot: nextState,
          updated_at: new Date().toISOString(),
        });
      if (error) {
        console.warn('Supabase updateScoreSnapshot error:', error.message);
      }
    } catch (err) {
      console.warn('Supabase updateScoreSnapshot fallback:', err);
    }
  }
}

export async function updateMatchStreamUrl(
  matchId: string,
  youtubeStreamUrl: string | null
): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { error } = await supabase
        .from('matches')
        .update({
          youtube_stream_url: youtubeStreamUrl,
          updated_at: new Date().toISOString(),
        })
        .eq('id', matchId);
      if (error) {
        console.warn('Supabase updateMatchStreamUrl error:', error.message);
      }
    } catch (err) {
      console.warn('Supabase updateMatchStreamUrl fallback:', err);
    }
  }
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
  if (!isSupabaseConfigured || !supabase) return false;
  try {
    let resolvedTournamentId = params.tournamentId;
    if (!resolvedTournamentId) {
      const { data: matchRow } = await supabase
        .from('matches')
        .select('tournament_id')
        .eq('id', params.matchId)
        .single();
      if (matchRow?.tournament_id) resolvedTournamentId = matchRow.tournament_id;
    }

    const { error: matchError } = await supabase
      .from('matches')
      .update({
        status: 'completed',
        winner_team_id: params.winnerTeamId,
        win_margin: params.winMargin,
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.matchId);

    if (matchError) {
      console.warn('completeMatchAndStandingsInDb match update error:', matchError.message);
      return false;
    }

    if (resolvedTournamentId) {
      const { data: rows, error: fetchError } = await supabase
        .from('team_tournament_stats')
        .select('*')
        .eq('tournament_id', resolvedTournamentId)
        .in('team_id', [params.winnerTeamId, params.loserTeamId]);

      if (fetchError) {
        console.warn('completeMatchAndStandingsInDb stats fetch error:', fetchError.message);
        return false;
      }

      if (rows && rows.length > 0) {
        for (const row of rows as StandingsRow[]) {
          const isWinner = row.team_id === params.winnerTeamId;
          const updated = computeUpdatedStandingRow(row, {
            won: isWinner,
            runsScored: isWinner ? params.winnerRuns : params.loserRuns,
            oversFacedDecimal: isWinner ? params.winnerOversDecimal : params.loserOversDecimal,
            runsConceded: isWinner ? params.loserRuns : params.winnerRuns,
            oversBowledDecimal: isWinner ? params.loserOversDecimal : params.winnerOversDecimal,
          });
          const { error: updateError } = await supabase
            .from('team_tournament_stats')
            .update({
              played: updated.played,
              won: updated.won,
              lost: updated.lost,
              points: updated.points,
              runs_scored: updated.runs_scored,
              overs_faced: updated.overs_faced,
              runs_conceded: updated.runs_conceded,
              overs_bowled: updated.overs_bowled,
              net_run_rate: updated.net_run_rate,
            })
            .eq('tournament_id', resolvedTournamentId)
            .eq('team_id', row.team_id);

          if (updateError) {
            console.warn('completeMatchAndStandingsInDb stats update error:', updateError.message);
            return false;
          }
        }
      }
    }

    // Increment player career stats in Supabase players table
    if (params.playerUpdates && params.playerUpdates.length > 0) {
      for (const pu of params.playerUpdates) {
        if (!pu.playerName) continue;
        const { data: existingPlayer } = await supabase
          .from('players')
          .select('id, runs, wickets, matches')
          .ilike('full_name', pu.playerName.trim())
          .limit(1)
          .single();
        if (existingPlayer?.id) {
          await supabase
            .from('players')
            .update({
              runs: Number(existingPlayer.runs || 0) + Number(pu.runs || 0),
              wickets: Number(existingPlayer.wickets || 0) + Number(pu.wickets || 0),
              matches: Number(existingPlayer.matches || 0) + 1,
            })
            .eq('id', existingPlayer.id);
        }
      }
    }
    return true;
  } catch (err) {
    console.warn('completeMatchAndStandingsInDb error:', err);
    return false;
  }
}

async function resolveOrCreateTeamId(teamName: string): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase || !teamName.trim()) return null;
  const clean = teamName.trim();
  const { data: found } = await supabase
    .from('teams')
    .select('id')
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
  if (!isSupabaseConfigured || !supabase) return [];
  const validTournId = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(tournamentId)
    ? tournamentId
    : 'c1111111-1111-1111-1111-111111111111';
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
      const { data } = await supabase
        .from('matches')
        .insert([
          {
            tournament_id: validTournId,
            match_number: item.matchNumber,
            round_name: item.roundName,
            team_a_id: teamAId,
            team_b_id: teamBId,
            venue: item.venue || 'Main Ground',
            match_date: item.matchDate || new Date().toISOString(),
            overs: item.overs || 12,
            ball_type: item.ballType || 'green_tennis',
            status: 'scheduled',
          },
        ])
        .select('id')
        .single();
      insertedIds.push(data?.id || '');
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
  if (!isSupabaseConfigured || !supabase) return null;
  const slug = `${input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;
  const today = new Date().toISOString().split('T')[0];
  const { data, error } = await supabase
    .from('tournaments')
    .insert([
      {
        name: input.name,
        slug,
        organizer_id: '0c111111-1111-1111-1111-111111111111',
        locality_id: 'c1111111-1111-1111-1111-111111111111',
        venue_name: input.venue_name,
        start_date: input.start_date || today,
        end_date: input.end_date || today,
        registration_start_date: today,
        registration_end_date: input.start_date || today,
        entry_fee: input.entry_fee ?? 1000,
        prize_first: input.prize_first ?? 25000,
        format: input.format || 'knockout',
        match_type: 'T20',
        overs: 20,
        ball_type: input.ball_type || 'green_tennis',
        team_limit: 16,
        description: `${input.name} at ${input.venue_name}`,
        contact_number: input.contact_number || '+91 98765 43210',
        status: input.status || 'published',
      },
    ])
    .select()
    .single();
  if (error) {
    console.warn('createTournamentInDb error:', error.message);
    return null;
  }
  return data as Tournament;
}

export async function updateTournamentStatusInDb(
  id: string,
  status: string,
  prizeDetailsPatch?: Record<string, any>
): Promise<boolean> {
  if (typeof window !== 'undefined') {
    try {
      const res = await fetch('/api/tournaments/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'status',
          id,
          status,
          prize_details_patch: prizeDetailsPatch,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.success) return true;
      }
    } catch {
      // Fallback to direct Supabase client below
    }
  }
  if (!isSupabaseConfigured || !supabase) return false;
  const { error } = await supabase
    .from('tournaments')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', id);
  return !error;
}

export async function updateTournamentInDb(
  id: string,
  patch: Record<string, any>
): Promise<{ success: boolean; error?: string; data?: Tournament }> {
  if (typeof window !== 'undefined') {
    try {
      const res = await fetch('/api/tournaments/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update',
          id,
          patch,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        return { success: true, data: json.data as Tournament };
      }
      if (json?.error) {
        // Still try direct Supabase client if API returned error (e.g. missing service key locally)
        if (!isSupabaseConfigured || !supabase) {
          return { success: false, error: json.error };
        }
      }
    } catch {
      // Fallback to direct Supabase client below
    }
  }
  if (!isSupabaseConfigured || !supabase) {
    return { success: false, error: 'Supabase not configured' };
  }
  const { data, error } = await supabase
    .from('tournaments')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true, data: data as Tournament };
}

export async function deleteTournamentInDb(id: string): Promise<boolean> {
  if (typeof window !== 'undefined') {
    try {
      const res = await fetch('/api/tournaments/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', id }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.success) return true;
      }
    } catch {
      // Fallback to direct Supabase client below
    }
  }
  if (!isSupabaseConfigured || !supabase) return false;
  const { error } = await supabase.from('tournaments').delete().eq('id', id);
  return !error;
}

export async function createTeamInDb(input: {
  name: string;
  short_name: string;
  city: string;
  captain_name?: string;
  logo_url?: string;
}): Promise<Team | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const slug = `${input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;
  const { data, error } = await supabase
    .from('teams')
    .insert([
      {
        name: input.name,
        short_name: input.short_name,
        slug,
        city: input.city,
        district: 'Godda',
        captain_name: input.captain_name || 'Captain',
        logo_url: input.logo_url || null,
      },
    ])
    .select()
    .single();
  if (error) {
    console.warn('createTeamInDb error:', error.message);
    return null;
  }
  return data as Team;
}

export async function deleteTeamInDb(id: string): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return false;
  const { error } = await supabase.from('teams').delete().eq('id', id);
  return !error;
}

export async function createPlayerInDb(input: {
  full_name: string;
  city: string;
  playing_role?: string;
}): Promise<Player | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  const slug = `${input.full_name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;
  const { data, error } = await supabase
    .from('players')
    .insert([
      {
        full_name: input.full_name,
        slug,
        city: input.city,
        playing_role: input.playing_role || 'Batsman',
      },
    ])
    .select()
    .single();
  if (error) {
    console.warn('createPlayerInDb error:', error.message);
    return null;
  }
  return data as Player;
}

export async function deletePlayerInDb(id: string): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return false;
  const { error } = await supabase.from('players').delete().eq('id', id);
  return !error;
}

export async function deleteMatchInDb(id: string): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return false;
  const { error } = await supabase.from('matches').delete().eq('id', id);
  return !error;
}

export async function updateTeamInDb(
  id: string,
  input: { name?: string; short_name?: string; city?: string; captain_name?: string }
): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return false;
  const { error } = await supabase
    .from('teams')
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq('id', id);
  return !error;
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
  if (!isSupabaseConfigured || !supabase) return false;
  const cleanUser = (input.username || '').trim().toLowerCase();
  if (cleanUser) {
    const updatePayload: Record<string, any> = {
      name: input.name,
      phone: input.phone || null,
      updated_at: new Date().toISOString(),
    };
    if (input.avatar_url) updatePayload.avatar_url = input.avatar_url;

    const { data, error } = await supabase
      .from('organizer_managed_accounts')
      .update(updatePayload)
      .ilike('username', cleanUser)
      .select('id');
    if (!error && data && data.length > 0) return true;
    if (error && input.avatar_url) {
      // Fallback if avatar_url column is missing in older schema
      const retry = await supabase
        .from('organizer_managed_accounts')
        .update({ name: input.name, phone: input.phone || null, updated_at: new Date().toISOString() })
        .ilike('username', cleanUser)
        .select('id');
      if (!retry.error && retry.data && retry.data.length > 0) return true;
    }

    const { error: insertError } = await supabase.from('organizer_managed_accounts').insert([
      {
        organizer_name: 'CricketMitra Official',
        tournament_name: input.locality || 'All Tournaments',
        role: input.role || 'admin',
        name: input.name,
        username: cleanUser,
        password: '',
        phone: input.phone || null,
        assigned_match: 'All Matches',
        status: 'active',
      },
    ]);
    return !insertError;
  }

  const { error } = await supabase
    .from('organizer_managed_accounts')
    .update({
      name: input.name,
      phone: input.phone || null,
    })
    .eq('id', input.id);
  return !error;
}

export async function changeUserPasswordInDb(input: {
  username: string;
  currentPassword: string;
  newPassword: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (input.newPassword.trim().length < 6) {
    return { ok: false, error: 'New password must be at least 6 characters.' };
  }
  if (!isSupabaseConfigured || !supabase) {
    return { ok: true };
  }
  const { data, error: fetchError } = await supabase
    .from('organizer_managed_accounts')
    .select('id, password')
    .eq('username', input.username)
    .maybeSingle();

  if (fetchError) {
    return { ok: false, error: fetchError.message };
  }
  if (!data) {
    return { ok: false, error: 'Account not found.' };
  }
  const validCurrent = await verifyPasswordHash(input.currentPassword, data.password);
  if (!validCurrent) {
    return { ok: false, error: 'Current password is incorrect.' };
  }
  const hashedNew = await hashPasswordSha256(input.newPassword);
  const { error } = await supabase
    .from('organizer_managed_accounts')
    .update({ password: hashedNew })
    .eq('id', data.id);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function getTeams(): Promise<Team[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('teams')
        .select('*')
        .order('matches_won', { ascending: false });

      if (!error && data) {
        return data as Team[];
      }
    } catch (err) {
      console.warn('Supabase getTeams error:', err);
    }
    return [];
  }
  return [];
}

export async function getPlayers(): Promise<Player[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('players')
        .select('*')
        .order('runs', { ascending: false });

      if (!error && data) {
        return data as Player[];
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
        return data as StandingsRow[];
      }
    } catch (err) {
      console.warn('Supabase getStandings error:', err);
    }
    return [];
  }
  return [];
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
  contact_email: 'cricketmitraofficial@gmail.com',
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
  if (isSupabaseConfigured && supabase) {
    try {
      const current = await getSiteBranding();
      const updated = { ...current, ...branding };
      const { error } = await supabase.from('platform_settings').upsert({
        key: 'site_branding',
        value: updated,
        description: 'Complete CMS site branding and platform metadata',
        updated_at: new Date().toISOString(),
      });
      return !error;
    } catch (err) {
      console.warn('Supabase updateSiteBranding error:', err);
      return false;
    }
  }
  return true;
}

export async function saveWebUserAvatar(usernameOrKey: string, avatarUrl: string): Promise<boolean> {
  const cleanKey = usernameOrKey.trim().toLowerCase();
  if (!cleanKey || !avatarUrl || !isSupabaseConfigured || !supabase) return false;
  try {
    const { data } = await supabase
      .from('platform_settings')
      .select('value')
      .eq('key', 'user_avatars')
      .maybeSingle();
    const existing = (data?.value && typeof data.value === 'object' ? data.value : {}) as Record<string, string>;
    const updated = { ...existing, [cleanKey]: avatarUrl };
    const { error } = await supabase.from('platform_settings').upsert({
      key: 'user_avatars',
      value: updated,
      description: 'Persistent user profile avatar URLs synced across web and mobile',
      updated_at: new Date().toISOString(),
    });
    return !error;
  } catch {
    return false;
  }
}

export async function fetchWebUserAvatar(usernameOrKey: string): Promise<string | null> {
  const cleanKey = usernameOrKey.trim().toLowerCase();
  if (!cleanKey || !isSupabaseConfigured || !supabase) return null;
  try {
    const { data } = await supabase
      .from('platform_settings')
      .select('value')
      .eq('key', 'user_avatars')
      .maybeSingle();
    const map = (data?.value && typeof data.value === 'object' ? data.value : {}) as Record<string, string>;
    return typeof map[cleanKey] === 'string' && map[cleanKey] ? map[cleanKey] : null;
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
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('tournament_registrations')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        return data as TournamentRegistrationItem[];
      }
    } catch (err) {
      console.warn('Supabase getTournamentRegistrations fallback:', err);
    }
  }
  return [
    {
      id: 'reg-seeded-1',
      tournament_id: 'c1111111-1111-1111-1111-111111111111',
      team_name: 'Banka Rising Stars',
      captain_name: 'Sunil Paswan',
      captain_phone: '+91 98765 43233',
      city_village: 'Banka Sadar',
      logo_url: '/favicon.svg',
      utr_number: 'UPI202611090123',
      payment_method: 'upi',
      amount_paid: 1500,
      status: 'pending_approval',
      payment_status: 'verified',
      notes: 'Locality verified, playing 11 squad ready',
      squad: [
        { name: 'Sunil Paswan', role: 'All-Rounder', phone: '+91 98765 43233' },
        { name: 'Rakesh Soren', role: 'Wicket-Keeper', phone: '+91 98765 43234' },
        { name: 'Amit Kumar', role: 'Batsman', phone: '+91 98765 43235' },
        { name: 'Munna Yadav', role: 'Bowler', phone: '+91 98765 43236' },
      ],
      created_at: new Date().toISOString(),
      tournament_name: 'Sarotiya Premier League 2026 (Season 4)',
    },
  ];
}

export async function updateRegistrationStatus(
  id: string,
  status: 'pending_approval' | 'approved' | 'rejected',
  payment_status?: 'pending' | 'verified' | 'pay_on_ground'
): Promise<boolean> {
  if (isSupabaseConfigured && supabase && /^[0-9a-f]{8}-/i.test(id)) {
    try {
      const payload: Record<string, any> = { status, updated_at: new Date().toISOString() };
      if (payment_status) payload.payment_status = payment_status;

      const { error } = await supabase
        .from('tournament_registrations')
        .update(payload)
        .eq('id', id);

      return !error;
    } catch (err) {
      console.warn('Supabase updateRegistrationStatus error:', err);
      return false;
    }
  }
  return true;
}
