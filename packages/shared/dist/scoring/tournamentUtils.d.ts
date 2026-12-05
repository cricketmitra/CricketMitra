/**
 * CricketMitra - DLS / Rain Rule, Super Over & Auto Knockout Generator
 */
export interface DlsInput {
    firstInningsRuns: number;
    scheduledOvers: number;
    revisedOvers: number;
    wicketsLost?: number;
}
export interface DlsResult {
    revisedTarget: number;
    parScore: number;
    resourceFactor: number;
    summary: string;
}
/**
 * Computes a fair grassroots DLS / rain-revised target for limited-overs matches.
 * Uses remaining overs proportion adjusted for wickets in hand.
 */
export declare function calculateDlsTarget(input: DlsInput): DlsResult;
export interface SuperOverConfig {
    overs: number;
    maxWickets: number;
    teamAName: string;
    teamBName: string;
    label: string;
}
export declare function createSuperOverConfig(teamAName: string, teamBName: string): SuperOverConfig;
export interface StandingEntry {
    team_id?: string;
    team_name: string;
    points: number;
    won?: number;
    net_run_rate?: number;
    nrr?: number;
}
export interface KnockoutFixture {
    round_name: string;
    team_a_name: string;
    team_b_name: string;
    team_a_id?: string;
    team_b_id?: string;
}
export declare function generateKnockoutFixtures(standings: StandingEntry[]): KnockoutFixture[];
//# sourceMappingURL=tournamentUtils.d.ts.map