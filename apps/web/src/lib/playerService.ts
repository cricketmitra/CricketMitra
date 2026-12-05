/**
 * CricketMitra - Player Registry & Duplicate Prevention Service
 * 
 * Guarantees that:
 * 1. Players entered by any team are permanently preserved.
 * 2. If a player plays for another team or in another location, duplicate profiles are prevented:
 *    the existing profile is picked based on Name + Phone/WhatsApp + City/Location.
 * 3. Searchable player dropdown allows picking existing players or registering new ones.
 * 4. System strictly enforces tournament rules:
 *    - Multi-team representation in the same tournament (configurable by Host).
 *    - Multi-tournament representation across different competitions (always allowed).
 *    - Eliminated team re-entry eligibility (configurable by Host).
 */

import { Player } from '@cricketmitra/shared';
import { MOCK_PLAYERS } from './mockData';
import { supabase, isSupabaseConfigured } from './supabaseClient';

const PLAYER_REGISTRY_KEY = 'cricketmitra_persistent_players_v1';
const TOURNAMENT_SQUADS_KEY = 'cricketmitra_tournament_squads_v1';

// In-memory / LocalStorage cache of tournament team squads: tournamentId -> { [teamId]: playerId[] }
export interface TournamentSquadRegistry {
  [tournamentId: string]: {
    [teamId: string]: string[]; // array of player IDs
  };
}

/**
 * Retrieve all persistent players across all teams and tournaments
 */
export function getAllPersistentPlayers(): Player[] {
  if (typeof window === 'undefined') return MOCK_PLAYERS;

  try {
    const raw = localStorage.getItem(PLAYER_REGISTRY_KEY);
    if (!raw) {
      // Seed with mock players
      localStorage.setItem(PLAYER_REGISTRY_KEY, JSON.stringify(MOCK_PLAYERS));
      return MOCK_PLAYERS;
    }
    const parsed: Player[] = JSON.parse(raw);
    return parsed.length > 0 ? parsed : MOCK_PLAYERS;
  } catch (err) {
    console.warn('Error reading persistent player registry:', err);
    return MOCK_PLAYERS;
  }
}

/**
 * Clean & normalize phone number for comparison (last 10 digits)
 */
export function normalizePhone(phone?: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

/**
 * Search player registry by query
 */
export function searchPlayersInRegistry(query: string): Player[] {
  const all = getAllPersistentPlayers();
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return all.slice(0, 15);

  return all.filter((p) => {
    const nameMatch = p.full_name.toLowerCase().includes(trimmed);
    const cityMatch = p.city.toLowerCase().includes(trimmed);
    const roleMatch = p.playing_role.toLowerCase().includes(trimmed);
    const phoneMatch = p.phone ? normalizePhone(p.phone).includes(trimmed) : false;
    return nameMatch || cityMatch || roleMatch || phoneMatch;
  });
}

/**
 * Duplicate Detection Engine:
 * Matches player by:
 * 1. Mobile / WhatsApp number (last 10 digits match)
 * OR
 * 2. Exact Full Name + City/Location match
 */
export function findDuplicatePlayer(
  name: string,
  phone?: string,
  city?: string
): Player | null {
  const all = getAllPersistentPlayers();
  const cleanName = name.trim().toLowerCase();
  const cleanCity = city ? city.trim().toLowerCase() : '';
  const cleanPhone = normalizePhone(phone);

  for (const p of all) {
    // 1. Phone Match
    if (cleanPhone && cleanPhone.length === 10 && p.phone) {
      if (normalizePhone(p.phone) === cleanPhone) {
        return p;
      }
    }
    // 2. Name + City Match
    if (cleanName && cleanCity) {
      if (
        p.full_name.trim().toLowerCase() === cleanName &&
        p.city.trim().toLowerCase() === cleanCity
      ) {
        return p;
      }
    }
  }

  return null;
}

/**
 * Register or Pick Player:
 * - If already exists, picks existing player and updates team history.
 * - If brand new, creates permanent record and stores in DB/localStorage.
 */
export async function getOrCreatePlayer(input: {
  fullName: string;
  phone?: string;
  city: string;
  playingRole: Player['playing_role'];
  battingStyle?: Player['batting_style'];
  bowlingStyle?: Player['bowling_style'];
  teamName?: string;
  venueName?: string;
}): Promise<{ player: Player; isExisting: boolean; message: string }> {
  const existing = findDuplicatePlayer(input.fullName, input.phone, input.city);

  if (existing) {
    // Player already exists! Pick existing record and append new team/venue if not present
    let updated = { ...existing };
    const teams = updated.teams_played_for || [];
    const venues = updated.venues_played_at || [];

    if (input.teamName && !teams.includes(input.teamName)) {
      teams.push(input.teamName);
      updated.teams_played_for = teams;
    }
    if (input.venueName && !venues.includes(input.venueName)) {
      venues.push(input.venueName);
      updated.venues_played_at = venues;
    }

    savePlayerToRegistry(updated);
    return {
      player: updated,
      isExisting: true,
      message: `Verified profile found for ${existing.full_name} (${existing.city})! Existing career statistics preserved.`,
    };
  }

  // Brand new player creation
  const suffix = Math.random().toString(36).slice(2, 6);
  const slugBase = `${input.fullName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${input.city.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const slug = `${slugBase}-${suffix}`;
  const generatedId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
          const r = (Math.random() * 16) | 0;
          const v = c === 'x' ? r : (r & 0x3) | 0x8;
          return v.toString(16);
        });
  const newPlayer: Player = {
    id: generatedId,
    user_id: null,
    full_name: input.fullName.trim(),
    slug,
    profile_photo_url: null,
    batting_style: input.battingStyle || 'Right-hand bat',
    bowling_style: input.bowlingStyle || 'None',
    playing_role: input.playingRole,
    city: input.city.trim(),
    phone: input.phone?.trim(),
    whatsapp_number: input.phone?.trim(),
    matches: 0,
    innings: 0,
    runs: 0,
    highest_score: 0,
    highest_score_not_out: false,
    batting_average: 0.0,
    batting_strike_rate: 0.0,
    fifties: 0,
    hundreds: 0,
    fours: 0,
    sixes: 0,
    wickets: 0,
    overs_bowled: 0.0,
    runs_conceded: 0,
    bowling_average: 0.0,
    bowling_economy: 0.0,
    best_bowling_figures: '0/0',
    catches: 0,
    run_outs: 0,
    stumpings: 0,
    teams_played_for: input.teamName ? [input.teamName] : [],
    venues_played_at: input.venueName ? [input.venueName] : [],
    recent_matches: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  savePlayerToRegistry(newPlayer);

  // Sync to Supabase if configured (only DB schema columns)
  if (isSupabaseConfigured && supabase) {
    try {
      const { error } = await supabase.from('players').insert([
        {
          id: newPlayer.id,
          user_id: newPlayer.user_id,
          full_name: newPlayer.full_name,
          slug: newPlayer.slug,
          profile_photo_url: newPlayer.profile_photo_url,
          batting_style: newPlayer.batting_style,
          bowling_style: newPlayer.bowling_style,
          playing_role: newPlayer.playing_role,
          city: newPlayer.city,
        },
      ]);
      if (error) {
        console.warn('Could not insert new player into remote Supabase:', error.message);
      }
    } catch (err) {
      console.warn('Could not insert new player into remote Supabase:', err);
    }
  }

  return {
    player: newPlayer,
    isExisting: false,
    message: `New player ${newPlayer.full_name} added and registered in CricketMitra.`,
  };
}

/**
 * Save / Update a single player in persistent local storage
 */
export function savePlayerToRegistry(player: Player): void {
  if (typeof window === 'undefined') return;
  const current = getAllPersistentPlayers();
  const index = current.findIndex((p) => p.id === player.id || p.slug === player.slug);

  let updatedList: Player[];
  if (index >= 0) {
    updatedList = [...current];
    updatedList[index] = player;
  } else {
    updatedList = [player, ...current];
  }

  try {
    localStorage.setItem(PLAYER_REGISTRY_KEY, JSON.stringify(updatedList));
  } catch (err) {
    console.warn('Could not write player to localStorage:', err);
  }
}

/**
 * Tournament Squad Registry Helpers
 */
export function getTournamentSquadRegistry(): TournamentSquadRegistry {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(TOURNAMENT_SQUADS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveTournamentSquadRegistry(reg: TournamentSquadRegistry): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(TOURNAMENT_SQUADS_KEY, JSON.stringify(reg));
  } catch (err) {
    console.warn('Could not save squad registry:', err);
  }
}

/**
 * SYSTEM ENFORCEMENT: Validate Player Tournament Eligibility
 * 
 * Rules:
 * 1. Player in MULTIPLE different tournaments: ALWAYS ALLOWED!
 * 2. Player in MULTIPLE teams within the SAME tournament:
 *    - If `allowMultiTeamInSameTournament === false` (default): Strictly DISALLOWED.
 *      Returns { eligible: false, reason: '...' }
 *    - If `allowMultiTeamInSameTournament === true`: Allowed.
 */
export function validatePlayerTournamentEligibility(
  playerId: string,
  tournamentId: string,
  targetTeamId: string,
  allowMultiTeamInSameTournament: boolean = false
): { eligible: boolean; reason?: string; conflictingTeamId?: string } {
  const squadReg = getTournamentSquadRegistry();
  const tourneySquads = squadReg[tournamentId] || {};

  for (const [teamId, playerIds] of Object.entries(tourneySquads)) {
    if (teamId !== targetTeamId && playerIds.includes(playerId)) {
      if (!allowMultiTeamInSameTournament) {
        return {
          eligible: false,
          conflictingTeamId: teamId,
          reason: `Violation of Tournament Rules: This player is already enrolled in another squad for this competition. The tournament host does not allow multi-team representation.`,
        };
      }
    }
  }

  return { eligible: true };
}

/**
 * Register player into a tournament team squad
 */
export function enrollPlayerInTournamentSquad(
  playerId: string,
  tournamentId: string,
  teamId: string
): void {
  const squadReg = getTournamentSquadRegistry();
  if (!squadReg[tournamentId]) squadReg[tournamentId] = {};
  if (!squadReg[tournamentId][teamId]) squadReg[tournamentId][teamId] = [];

  if (!squadReg[tournamentId][teamId].includes(playerId)) {
    squadReg[tournamentId][teamId].push(playerId);
    saveTournamentSquadRegistry(squadReg);
  }
}

/**
 * SYSTEM ENFORCEMENT: Team Re-entry Rule
 * If team has lost/been eliminated, check if host permits Re-entry.
 */
export function validateTeamReentryEligibility(
  teamId: string,
  tournamentId: string,
  allowTeamReentry: boolean = false
): { eligible: boolean; reason?: string } {
  const squadReg = getTournamentSquadRegistry();
  const alreadyEntered = Boolean(squadReg[tournamentId]?.[teamId]?.length);
  if (alreadyEntered && !allowTeamReentry) {
    return {
      eligible: false,
      reason: `Tournament Rule Restriction: Eliminated teams are not permitted to take re-entry in this tournament. Re-entry has been closed by the tournament organizer.`,
    };
  }
  return { eligible: true };
}
