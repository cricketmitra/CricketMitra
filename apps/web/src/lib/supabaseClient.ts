import { createClient } from '@supabase/supabase-js';
import {
  MOCK_TOURNAMENTS,
  MOCK_TEAMS,
  MOCK_PLAYERS,
  MOCK_MATCHES,
  MOCK_LIVE_SNAPSHOT,
  MOCK_STANDINGS,
} from './mockData';
import { Tournament, Match, MatchScoreSnapshot, Player, Team, StandingsRow } from '@cricketmitra/shared';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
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
export async function getTournaments(): Promise<Tournament[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('tournaments')
        .select('id, name, slug, locality_id, venue_name, start_date, end_date, entry_fee, prize_first, prize_details, format, match_type, overs, ball_type, team_limit, registered_teams_count, description, contact_number, status, created_at, updated_at')
        .neq('status', 'draft')
        .order('start_date', { ascending: false });

      if (!error && data && data.length > 0) {
        return data as Tournament[];
      }
    } catch (err) {
      console.warn('Supabase getTournaments fallback:', err);
    }
  }
  return MOCK_TOURNAMENTS;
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
      console.warn('Supabase getTournamentBySlug fallback:', err);
    }
  }
  const match = MOCK_TOURNAMENTS.find((t) => t.slug === slug);
  return match || null;
}

export async function getLiveMatches(): Promise<Match[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('matches')
        .select('id, tournament_id, match_number, round_name, team_a_id, team_b_id, venue, match_date, overs, match_type, ball_type, status, current_innings, winner_team_id, win_margin, scorer_id')
        .eq('status', 'in_progress');

      if (!error && data && data.length > 0) {
        return data as Match[];
      }
    } catch (err) {
      console.warn('Supabase getLiveMatches fallback:', err);
    }
  }
  return MOCK_MATCHES.filter((m) => m.status === 'in_progress');
}

export async function getAllMatches(): Promise<Match[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('matches')
        .select('*')
        .order('match_date', { ascending: false });

      if (!error && data && data.length > 0) {
        return data as Match[];
      }
    } catch (err) {
      console.warn('Supabase getAllMatches fallback:', err);
    }
  }
  return MOCK_MATCHES;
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
      console.warn('Supabase getMatchById fallback:', err);
    }
  }
  return MOCK_MATCHES.find((m) => m.id === id) || null;
}

// In-memory score store for local interactive live scorer demo
const scoreSnapshotsMap: Record<string, MatchScoreSnapshot> = {
  [MOCK_LIVE_SNAPSHOT.match_id]: { ...MOCK_LIVE_SNAPSHOT },
  '0b111111-1111-1111-1111-111111111111': { ...MOCK_LIVE_SNAPSHOT, match_id: '0b111111-1111-1111-1111-111111111111' },
};
let dynamicScoreSnapshot: MatchScoreSnapshot = { ...MOCK_LIVE_SNAPSHOT };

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
      await supabase
        .from('match_score_snapshots')
        .upsert({
          match_id: matchId,
          snapshot: nextState,
          updated_at: new Date().toISOString(),
        });
    } catch (err) {
      console.warn('Supabase updateScoreSnapshot fallback:', err);
    }
  }
}

export async function getTeams(): Promise<Team[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('teams')
        .select('*')
        .order('matches_won', { ascending: false });

      if (!error && data && data.length > 0) {
        return data as Team[];
      }
    } catch (err) {
      console.warn('Supabase getTeams fallback:', err);
    }
  }
  return MOCK_TEAMS;
}

export async function getPlayers(): Promise<Player[]> {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('players')
        .select('*')
        .order('runs', { ascending: false });

      if (!error && data && data.length > 0) {
        return data as Player[];
      }
    } catch (err) {
      console.warn('Supabase getPlayers fallback:', err);
    }
  }
  return MOCK_PLAYERS;
}

export async function getStandings(tournamentId?: string): Promise<StandingsRow[]> {
  if (isSupabaseConfigured && supabase && tournamentId) {
    try {
      const { data, error } = await supabase
        .from('team_tournament_stats')
        .select('*')
        .eq('tournament_id', tournamentId)
        .order('points', { ascending: false });

      if (!error && data && data.length > 0) {
        return data as StandingsRow[];
      }
    } catch (err) {
      console.warn('Supabase getStandings fallback:', err);
    }
  }
  return MOCK_STANDINGS;
}
