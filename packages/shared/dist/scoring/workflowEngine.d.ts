/**
 * CricketMitra - End-to-End Workflow Engine
 *
 * Pure, deterministic helpers used by the Next.js APIs, public site and tests:
 * - tournament / match lifecycle transition guards
 * - physical toss outcome derivation (no random / virtual toss)
 * - fixture generation (league, group stage, knockout, next round)
 * - awards shortlist (Man of the Match / Man of the Series categories)
 */
export declare const TOURNAMENT_TRANSITIONS: Record<string, ReadonlyArray<string>>;
/**
 * Organizer transitions are a subset of admin transitions. Admins can always
 * move a tournament into a valid status (including restoring from hidden).
 */
export declare function canTransitionTournamentStatus(fromRaw: string | null | undefined, toRaw: string | null | undefined, role?: string | null | undefined): boolean;
export declare const MATCH_TRANSITIONS: Record<string, ReadonlyArray<string>>;
export declare function canTransitionMatchStatus(fromRaw: string | null | undefined, toRaw: string | null | undefined, role?: string | null | undefined): boolean;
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
export declare function deriveTossOutcome(record: TossRecord): TossOutcome;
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
/** Every team plays every other team once (or twice for double round robin). */
export declare function generateRoundRobinFixtures(teams: FixtureTeam[], options?: {
    doubleRoundRobin?: boolean;
    stage?: string;
    roundNamePrefix?: string;
    groupName?: string | null;
    startNumber?: number;
}): GeneratedFixture[];
export declare function dedupeTeams(teams: FixtureTeam[]): FixtureTeam[];
/** Splits teams into groups (snake distribution) and generates group fixtures. */
export declare function generateGroupFixtures(teams: FixtureTeam[], options?: {
    groupsCount?: number;
    doubleRoundRobin?: boolean;
    startNumber?: number;
}): GeneratedFixture[];
/**
 * Knockout bracket generation from a seeded/ranked team list. Only definite
 * fixtures (both teams known) are returned so no placeholder teams are ever
 * persisted into the teams table.
 */
export declare function generateKnockoutFixturesFromTeams(teams: FixtureTeam[], options?: {
    startNumber?: number;
    doubleRoundRobin?: boolean;
}): GeneratedFixture[];
/**
 * Generates the next knockout round once the previous round's matches are all
 * officially completed. Winners are taken from matches.winner_team_id.
 */
export declare function generateNextKnockoutRound(matches: Array<{
    round_name?: string | null;
    status?: string | null;
    winner_team_id?: string | null;
    team_a_id?: string | null;
    team_b_id?: string | null;
}>, teamsById: Record<string, FixtureTeam>, options?: {
    startNumber?: number;
}): GeneratedFixture[];
export declare function validateFixtureInput(input: {
    teamAId?: string | null;
    teamBId?: string | null;
    allowedTeamIds?: ReadonlyArray<string>;
    existingPairKeys?: ReadonlyArray<string>;
}): {
    valid: boolean;
    error?: string;
    pairKey?: string;
};
export declare function fixturePairKey(teamAId: string, teamBId: string): string;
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
    category: 'player_of_series' | 'best_batter' | 'best_bowler' | 'best_allrounder' | 'best_wicketkeeper';
    label: string;
    shortlist: SeriesAwardEntry[];
}
export declare function computeSeriesAwardShortlists(players: SeriesPlayerStats[]): SeriesAwardCategoryResult[];
/** Whether an official award may be issued for a match / tournament status. */
export declare function canIssueMatchAward(matchStatus: string | null | undefined): boolean;
export declare function canIssueSeriesAward(tournamentStatus: string | null | undefined, allowDuringOngoing?: boolean): boolean;
//# sourceMappingURL=workflowEngine.d.ts.map