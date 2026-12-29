/**
 * CricketMitra - End-to-End Workflow Engine
 *
 * Pure, deterministic helpers used by the Next.js APIs, public site and tests:
 * - tournament / match lifecycle transition guards
 * - physical toss outcome derivation (no random / virtual toss)
 * - fixture generation (league, group stage, knockout, next round)
 * - awards shortlist (Man of the Match / Man of the Series categories)
 */

import { generateKnockoutFixtures } from './tournamentUtils';

/* -------------------------------------------------------------------------- */
/* Status lifecycle                                                           */
/* -------------------------------------------------------------------------- */

export const TOURNAMENT_TRANSITIONS: Record<string, ReadonlyArray<string>> = {
  draft: ['published', 'registration_open', 'hidden', 'cancelled'],
  published: [
    'draft',
    'registration_open',
    'registration_closed',
    'ongoing',
    'postponed',
    'suspended',
    'hidden',
    'cancelled',
  ],
  registration_open: [
    'published',
    'registration_closed',
    'ongoing',
    'postponed',
    'suspended',
    'cancelled',
  ],
  registration_closed: [
    'published',
    'registration_open',
    'ongoing',
    'postponed',
    'suspended',
    'cancelled',
  ],
  ongoing: ['completed', 'postponed', 'suspended', 'cancelled'],
  completed: [],
  postponed: [
    'published',
    'registration_open',
    'registration_closed',
    'ongoing',
    'cancelled',
  ],
  suspended: [
    'published',
    'registration_open',
    'registration_closed',
    'ongoing',
    'cancelled',
  ],
  cancelled: ['draft', 'published'],
  hidden: ['published', 'registration_open', 'cancelled'],
};

/**
 * Organizer transitions are a subset of admin transitions. Admins can always
 * move a tournament into a valid status (including restoring from hidden).
 */
export function canTransitionTournamentStatus(
  fromRaw: string | null | undefined,
  toRaw: string | null | undefined,
  role: string | null | undefined = 'admin'
): boolean {
  const from = String(fromRaw || 'draft').trim().toLowerCase();
  const to = String(toRaw || '').trim().toLowerCase();
  if (!to) return false;
  if (from === to) return true;
  const allowed = TOURNAMENT_TRANSITIONS[from];
  if (!allowed || !allowed.includes(to)) return false;
  const normalizedRole = String(role || '').toLowerCase();
  if (normalizedRole === 'admin') return true;
  if (normalizedRole !== 'organizer') return false;
  // Organizers cannot self-approve/publish drafts, self-complete, un-cancel or force-publish a hidden event.
  if (from === 'completed' || from === 'cancelled' || from === 'hidden') return false;
  if (from === 'draft' && ['published', 'registration_open', 'registration_closed', 'ongoing', 'completed'].includes(to)) {
    return false;
  }
  if (to === 'completed') return false;
  return true;
}

export const MATCH_TRANSITIONS: Record<string, ReadonlyArray<string>> = {
  scheduled: [
    'toss_pending',
    'toss',
    'toss_recorded',
    'in_progress',
    'delayed',
    'cancelled',
    'abandoned',
    'no_result',
  ],
  toss_pending: ['toss', 'toss_recorded', 'in_progress', 'delayed', 'cancelled', 'abandoned'],
  toss: ['toss_recorded', 'in_progress', 'delayed', 'cancelled', 'abandoned'],
  toss_recorded: ['in_progress', 'delayed', 'cancelled', 'abandoned'],
  in_progress: [
    'innings_break',
    'interrupted',
    'delayed',
    'abandoned',
    'no_result',
    'result_pending',
    'super_over',
    'completed',
  ],
  innings_break: [
    'in_progress',
    'interrupted',
    'delayed',
    'abandoned',
    'no_result',
    'result_pending',
    'super_over',
    'completed',
  ],
  super_over: ['in_progress', 'innings_break', 'completed', 'abandoned', 'result_pending'],
  interrupted: ['in_progress', 'innings_break', 'delayed', 'abandoned', 'no_result', 'result_pending', 'completed'],
  delayed: ['scheduled', 'toss_recorded', 'in_progress', 'abandoned', 'cancelled', 'no_result'],
  result_pending: ['completed', 'under_review', 'in_progress', 'abandoned', 'no_result'],
  under_review: ['in_progress', 'completed', 'abandoned', 'no_result'],
  completed: ['under_review'],
  abandoned: ['under_review', 'completed'],
  no_result: ['under_review', 'completed'],
  cancelled: [],
};

export function canTransitionMatchStatus(
  fromRaw: string | null | undefined,
  toRaw: string | null | undefined,
  role: string | null | undefined = 'admin'
): boolean {
  const from = String(fromRaw || 'scheduled').trim().toLowerCase();
  const to = String(toRaw || '').trim().toLowerCase();
  if (!to) return false;
  if (from === to) return true;
  const allowed = MATCH_TRANSITIONS[from];
  if (!allowed || !allowed.includes(to)) return false;
  if (String(role || '').toLowerCase() === 'admin') return true;
  // Scorers/organizers can never mark an official result status directly.
  if (['completed', 'under_review'].includes(to)) return false;
  return true;
}

/* -------------------------------------------------------------------------- */
/* Physical toss derivation                                                   */
/* -------------------------------------------------------------------------- */

export interface TossRecord {
  teamAId: string;
  teamBId: string;
  tossWinnerTeamId: string;
  decision: 'bat' | 'bowl';
}

export interface TossOutcome {
  valid: boolean;
  error?: string;
  battingTeamId?: string;
  bowlingTeamId?: string;
}

/**
 * Derives batting/bowling teams from a manually recorded physical toss.
 * Never generates a toss winner; the winner and decision must be supplied.
 */
export function deriveTossOutcome(record: TossRecord): TossOutcome {
  const { teamAId, teamBId, tossWinnerTeamId, decision } = record;
  if (!teamAId || !teamBId || teamAId === teamBId) {
    return { valid: false, error: 'Two different teams are required to derive the toss outcome.' };
  }
  if (tossWinnerTeamId !== teamAId && tossWinnerTeamId !== teamBId) {
    return { valid: false, error: 'Toss winner must be Team A or Team B.' };
  }
  if (decision !== 'bat' && decision !== 'bowl') {
    return { valid: false, error: 'Toss decision must be bat or bowl.' };
  }
  const loserId = tossWinnerTeamId === teamAId ? teamBId : teamAId;
  return decision === 'bat'
    ? { valid: true, battingTeamId: tossWinnerTeamId, bowlingTeamId: loserId }
    : { valid: true, battingTeamId: loserId, bowlingTeamId: tossWinnerTeamId };
}

/* -------------------------------------------------------------------------- */
/* Fixture generation                                                         */
/* -------------------------------------------------------------------------- */

export interface FixtureTeam {
  id: string;
  name: string;
  short_name?: string | null;
}

export interface GeneratedFixture {
  match_number: number;
  round_name: string;
  stage: string;
  group_name: string | null;
  team_a_id: string;
  team_b_id: string;
  team_a_name: string;
  team_b_name: string;
}

function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/** Every team plays every other team once (or twice for double round robin). */
export function generateRoundRobinFixtures(
  teams: FixtureTeam[],
  options: {
    doubleRoundRobin?: boolean;
    stage?: string;
    roundNamePrefix?: string;
    groupName?: string | null;
    startNumber?: number;
  } = {}
): GeneratedFixture[] {
  const unique = dedupeTeams(teams);
  const fixtures: GeneratedFixture[] = [];
  let number = options.startNumber ?? 1;
  const stage = options.stage ?? 'League';
  const groupName = options.groupName ?? null;
  const prefix = options.roundNamePrefix ?? stage;
  for (let i = 0; i < unique.length; i++) {
    for (let j = i + 1; j < unique.length; j++) {
      const a = unique[i];
      const b = unique[j];
      const roundPrefix = groupName && !prefix.toLowerCase().endsWith(` ${groupName.toLowerCase()}`)
        ? `${prefix} ${groupName}`
        : prefix;
      fixtures.push({
        match_number: number++,
        round_name: `${roundPrefix} - Match ${fixtures.length + 1}`,
        stage,
        group_name: groupName,
        team_a_id: a.id,
        team_b_id: b.id,
        team_a_name: a.name,
        team_b_name: b.name,
      });
      if (options.doubleRoundRobin) {
        fixtures.push({
          match_number: number++,
          round_name: `${roundPrefix} - Return Match ${fixtures.length + 1}`,
          stage,
          group_name: groupName,
          team_a_id: b.id,
          team_b_id: a.id,
          team_a_name: b.name,
          team_b_name: a.name,
        });
      }
    }
  }
  return fixtures;
}

export function dedupeTeams(teams: FixtureTeam[]): FixtureTeam[] {
  const seen = new Set<string>();
  const out: FixtureTeam[] = [];
  for (const team of teams) {
    if (!team?.id || seen.has(team.id)) continue;
    seen.add(team.id);
    out.push(team);
  }
  return out;
}

/** Splits teams into groups (snake distribution) and generates group fixtures. */
export function generateGroupFixtures(
  teams: FixtureTeam[],
  options: {
    groupsCount?: number;
    doubleRoundRobin?: boolean;
    startNumber?: number;
  } = {}
): GeneratedFixture[] {
  const unique = dedupeTeams(teams);
  if (unique.length < 2) return [];
  const requested = Math.max(1, Math.floor(options.groupsCount || 2));
  const groupsCount = Math.min(requested, unique.length);
  const groups: FixtureTeam[][] = Array.from({ length: groupsCount }, () => []);
  unique.forEach((team, index) => {
    const row = Math.floor(index / groupsCount);
    const col = index % groupsCount;
    const target = row % 2 === 0 ? col : groupsCount - 1 - col;
    groups[target].push(team);
  });
  const fixtures: GeneratedFixture[] = [];
  let nextNumber = options.startNumber ?? 1;
  groups.forEach((group, idx) => {
    const label = String.fromCharCode(65 + idx);
    const groupFixtures = generateRoundRobinFixtures(group, {
      doubleRoundRobin: options.doubleRoundRobin,
      stage: 'Group',
      roundNamePrefix: `Group ${label}`,
      groupName: label,
      startNumber: nextNumber,
    });
    fixtures.push(...groupFixtures);
    nextNumber += groupFixtures.length;
  });
  return fixtures;
}

/**
 * Knockout bracket generation from a seeded/ranked team list. Only definite
 * fixtures (both teams known) are returned so no placeholder teams are ever
 * persisted into the teams table.
 */
export function generateKnockoutFixturesFromTeams(
  teams: FixtureTeam[],
  options: { startNumber?: number; doubleRoundRobin?: boolean } = {}
): GeneratedFixture[] {
  const standings = teams.map((team, index) => ({
    team_id: team.id,
    team_name: team.name,
    points: teams.length - index,
    won: 0,
    net_run_rate: 0,
  }));
  const bracket = generateKnockoutFixtures(standings);
  const fixtures: GeneratedFixture[] = [];
  let number = options.startNumber ?? 1;
  const isSixteenTeamSplit = teams.length === 16;
  let definiteIdx = 0;
  for (const fx of bracket) {
    if (!fx.team_a_id || !fx.team_b_id) continue;
    if (fx.team_a_name === 'BYE' || fx.team_b_name === 'BYE') continue;
    if (fx.team_a_name === 'TBD' || fx.team_b_name === 'TBD') continue;
    const groupName = isSixteenTeamSplit ? (definiteIdx < 4 ? 'A' : 'B') : null;
    const roundName = isSixteenTeamSplit
      ? `Round of 16 - Group-${groupName} Match ${definiteIdx + 1}`
      : fx.round_name;
    definiteIdx++;
    fixtures.push({
      match_number: number++,
      round_name: roundName,
      stage: 'Knockout',
      group_name: groupName,
      team_a_id: fx.team_a_id,
      team_b_id: fx.team_b_id,
      team_a_name: fx.team_a_name,
      team_b_name: fx.team_b_name,
    });
  }
  return fixtures;
}

/**
 * Generates the next knockout round once the previous round's matches are all
 * officially completed. Winners are taken from matches.winner_team_id.
 */
export function generateNextKnockoutRound(
  matches: Array<{
    round_name?: string | null;
    status?: string | null;
    winner_team_id?: string | null;
    team_a_id?: string | null;
    team_b_id?: string | null;
  }>,
  teamsById: Record<string, FixtureTeam>,
  options: { startNumber?: number } = {}
): GeneratedFixture[] {
  const knockout = matches.filter((m) => /final|semi|quarter|round of/i.test(String(m.round_name || '')));
  if (knockout.length === 0) return [];
  if (knockout.some((m) => m.status !== 'completed')) return [];

  const finals = knockout.filter((m) => /grand final|^final$/i.test(String(m.round_name || '')));
  if (finals.length > 0) return [];

  const semis = knockout.filter((m) => /semi/i.test(String(m.round_name || '')));
  if (semis.length === 2) {
    const winners = semis.map((m) => String(m.winner_team_id || '')).filter(Boolean);
    if (winners.length !== 2) return [];
    const teamA = teamsById[winners[0]];
    const teamB = teamsById[winners[1]];
    if (!teamA || !teamB) return [];
    return [
      {
        match_number: options.startNumber ?? 1,
        round_name: 'Grand Final',
        stage: 'Knockout',
        group_name: null,
        team_a_id: teamA.id,
        team_b_id: teamB.id,
        team_a_name: teamA.name,
        team_b_name: teamB.name,
      },
    ];
  }

  const quarters = knockout.filter((m) => /quarter/i.test(String(m.round_name || '')));
  if (quarters.length === 4) {
    const winners = quarters.map((m) => String(m.winner_team_id || '')).filter(Boolean);
    if (winners.length !== 4) return [];
    // Sequential bracket pairing: Group-A QF1 vs QF2 -> Semi-Final 1,
    // Group-B QF1 vs QF2 -> Semi-Final 2.
    const pairs: Array<[number, number]> = [
      [0, 1],
      [2, 3],
    ];
    return pairs
      .map(([a, b], idx) => {
        const teamA = teamsById[winners[a]];
        const teamB = teamsById[winners[b]];
        if (!teamA || !teamB) return null;
        const fixture: GeneratedFixture = {
          match_number: (options.startNumber ?? 1) + idx,
          round_name: `Semi-Final ${idx + 1}`,
          stage: 'Knockout',
          group_name: null,
          team_a_id: teamA.id,
          team_b_id: teamB.id,
          team_a_name: teamA.name,
          team_b_name: teamB.name,
        };
        return fixture;
      })
      .filter((fx): fx is GeneratedFixture => Boolean(fx));
  }

  const roundOf16 = knockout.filter((m) => /round of\s*16|r16/i.test(String(m.round_name || '')));
  if (roundOf16.length === 8 && quarters.length === 0) {
    const winners = roundOf16.map((m) => String(m.winner_team_id || '')).filter(Boolean);
    if (winners.length !== 8) return [];
    const qfDefs: Array<{ pair: [number, number]; group: string; label: string }> = [
      { pair: [0, 1], group: 'A', label: 'Group-A Quarter Final 1' },
      { pair: [2, 3], group: 'A', label: 'Group-A Quarter Final 2' },
      { pair: [4, 5], group: 'B', label: 'Group-B Quarter Final 1' },
      { pair: [6, 7], group: 'B', label: 'Group-B Quarter Final 2' },
    ];
    return qfDefs
      .map(({ pair: [a, b], group, label }, idx) => {
        const teamA = teamsById[winners[a]];
        const teamB = teamsById[winners[b]];
        if (!teamA || !teamB) return null;
        const fixture: GeneratedFixture = {
          match_number: (options.startNumber ?? 1) + idx,
          round_name: label,
          stage: 'Knockout',
          group_name: group,
          team_a_id: teamA.id,
          team_b_id: teamB.id,
          team_a_name: teamA.name,
          team_b_name: teamB.name,
        };
        return fixture;
      })
      .filter((fx): fx is GeneratedFixture => Boolean(fx));
  }

  return [];
}

/* -------------------------------------------------------------------------- */
/* Match fixture validation                                                   */
/* -------------------------------------------------------------------------- */

export function validateFixtureInput(input: {
  teamAId?: string | null;
  teamBId?: string | null;
  allowedTeamIds?: ReadonlyArray<string>;
  existingPairKeys?: ReadonlyArray<string>;
}): { valid: boolean; error?: string; pairKey?: string } {
  const a = String(input.teamAId || '').trim();
  const b = String(input.teamBId || '').trim();
  if (!a || !b) return { valid: false, error: 'Both Team A and Team B are required.' };
  if (a === b) return { valid: false, error: 'A team cannot play against itself.' };
  if (input.allowedTeamIds && input.allowedTeamIds.length > 0) {
    if (!input.allowedTeamIds.includes(a) || !input.allowedTeamIds.includes(b)) {
      return { valid: false, error: 'Both teams must belong to this tournament.' };
    }
  }
  const key = pairKey(a, b);
  if (input.existingPairKeys && input.existingPairKeys.includes(key)) {
    return { valid: false, error: 'A fixture between these two teams already exists in this tournament.', pairKey: key };
  }
  return { valid: true, pairKey: key };
}

export function fixturePairKey(teamAId: string, teamBId: string): string {
  return pairKey(teamAId, teamBId);
}

/* -------------------------------------------------------------------------- */
/* Awards (Man of the Match / Man of the Series)                              */
/* -------------------------------------------------------------------------- */

export interface SeriesPlayerStats {
  playerId: string;
  playerName: string;
  teamId?: string;
  teamName?: string;
  matches: number;
  innings: number;
  runs: number;
  ballsFaced: number;
  highestScore: number;
  fifties: number;
  hundreds: number;
  fours: number;
  sixes: number;
  wickets: number;
  ballsBowled: number;
  runsConceded: number;
  maidens?: number;
  catches: number;
  runOuts: number;
  stumpings: number;
  playerOfMatch?: number;
}

export interface SeriesAwardEntry {
  playerId: string;
  playerName: string;
  teamId?: string;
  teamName?: string;
  score: number;
  summary: string;
  stats: Record<string, number>;
}

export interface SeriesAwardCategoryResult {
  category:
    | 'player_of_series'
    | 'best_batter'
    | 'best_bowler'
    | 'best_allrounder'
    | 'best_wicketkeeper';
  label: string;
  shortlist: SeriesAwardEntry[];
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function battingImpact(s: SeriesPlayerStats): number {
  const sr = s.ballsFaced > 0 ? (s.runs / s.ballsFaced) * 100 : 0;
  return (
    s.runs * 1.0 +
    s.fours * 1.0 +
    s.sixes * 2.5 +
    s.fifties * 12 +
    s.hundreds * 30 +
    (s.ballsFaced >= 20 && sr >= 150 ? 8 : 0) +
    (s.ballsFaced >= 20 && sr >= 120 ? 4 : 0)
  );
}

function bowlingImpact(s: SeriesPlayerStats): number {
  const overs = s.ballsBowled / 6;
  const economy = overs > 0 ? s.runsConceded / overs : 0;
  return (
    s.wickets * 24 +
    (s.maidens || 0) * 12 +
    (s.wickets >= 3 ? 8 : 0) +
    (overs >= 4 && economy > 0 && economy <= 6 ? 8 : 0)
  );
}

function fieldingImpact(s: SeriesPlayerStats): number {
  return s.catches * 8 + s.runOuts * 12 + s.stumpings * 10;
}

export function computeSeriesAwardShortlists(players: SeriesPlayerStats[]): SeriesAwardCategoryResult[] {
  const valid = players.filter((p) => p.playerId && p.matches > 0);
  const entryFor = (s: SeriesPlayerStats, score: number, summary: string): SeriesAwardEntry => ({
    playerId: s.playerId,
    playerName: s.playerName,
    teamId: s.teamId,
    teamName: s.teamName,
    score: round1(score),
    summary,
    stats: {
      matches: s.matches,
      innings: s.innings,
      runs: s.runs,
      balls_faced: s.ballsFaced,
      highest_score: s.highestScore,
      fifties: s.fifties,
      hundreds: s.hundreds,
      fours: s.fours,
      sixes: s.sixes,
      wickets: s.wickets,
      balls_bowled: s.ballsBowled,
      runs_conceded: s.runsConceded,
      catches: s.catches,
      run_outs: s.runOuts,
      stumpings: s.stumpings,
      player_of_match: s.playerOfMatch || 0,
    },
  });
  const top = (entries: SeriesAwardEntry[], limit = 5) =>
    entries.sort((a, b) => b.score - a.score || a.playerName.localeCompare(b.playerName)).slice(0, limit);

  const allRounder = top(
    valid
      .filter((p) => p.runs > 0 && p.wickets > 0)
      .map((p) => {
        const score = battingImpact(p) + bowlingImpact(p) + fieldingImpact(p);
        return entryFor(p, score, `${p.runs} runs • ${p.wickets} wickets`);
      })
  );
  const playerOfSeries = top(
    valid.map((p) => {
      const score =
        battingImpact(p) +
        bowlingImpact(p) +
        fieldingImpact(p) +
        (p.playerOfMatch || 0) * 20;
      return entryFor(p, score, `${p.runs} runs • ${p.wickets} wkts • ${p.catches} ct`);
    })
  );
  const bestBatter = top(
    valid
      .filter((p) => p.innings > 0 && p.ballsFaced > 0)
      .map((p) => entryFor(p, battingImpact(p), `${p.runs} runs @ ${round1(
        p.ballsFaced > 0 ? (p.runs / p.ballsFaced) * 100 : 0
      )} SR`))
  );
  const bestBowler = top(
    valid
      .filter((p) => p.wickets > 0 || p.ballsBowled > 0)
      .map((p) => entryFor(p, bowlingImpact(p), `${p.wickets} wkts • ${p.runsConceded} runs`))
  );
  const bestWicketkeeper = top(
    valid
      .filter((p) => p.stumpings > 0 || p.catches > 0)
      .map((p) =>
        entryFor(p, fieldingImpact(p) + p.stumpings * 6, `${p.catches} ct • ${p.stumpings} st • ${p.runOuts} ro`)
      )
  );

  return [
    { category: 'player_of_series', label: 'Player of the Series', shortlist: playerOfSeries },
    { category: 'best_batter', label: 'Best Batter', shortlist: bestBatter },
    { category: 'best_bowler', label: 'Best Bowler', shortlist: bestBowler },
    { category: 'best_allrounder', label: 'Best All-rounder', shortlist: allRounder },
    { category: 'best_wicketkeeper', label: 'Best Wicketkeeper', shortlist: bestWicketkeeper },
  ];
}

/** Whether an official award may be issued for a match / tournament status. */
export function canIssueMatchAward(matchStatus: string | null | undefined): boolean {
  const s = String(matchStatus || '').toLowerCase();
  return s === 'completed';
}

export function canIssueSeriesAward(
  tournamentStatus: string | null | undefined,
  allowDuringOngoing = false
): boolean {
  const s = String(tournamentStatus || '').toLowerCase();
  if (s === 'completed') return true;
  return allowDuringOngoing && s === 'ongoing';
}
