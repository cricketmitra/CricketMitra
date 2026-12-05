/**
 * CricketMitra - Cricket Scoring Engine
 * Pure functional core for scoring calculations, legal deliveries,
 * strike rotation, overs, run rates, and Net Run Rate (NRR).
 */
import { ExtraType } from '../constants/index';
import { MatchScoreSnapshot, BallEventInput, StandingsRow } from '../types/index';
/**
 * Checks if a delivery is counted as a legal ball towards the over quota.
 * Wides and No-balls are NOT legal deliveries.
 */
export declare function isDeliveryLegal(extraType: ExtraType): boolean;
/**
 * Formats balls count into standard cricket over representation.
 * e.g., 14 legal balls -> "2.2"
 */
export declare function formatOvers(legalBalls: number): string;
/**
 * Converts overs string (e.g. "14.2") or ball count to decimal overs for NRR computation.
 * e.g. 14 balls = 2 full overs + 2/6 = 2.3333...
 */
export declare function toDecimalOvers(legalBalls: number, isAllOut?: boolean, maxOvers?: number): number;
/**
 * Computes Current Run Rate (CRR).
 */
export declare function calculateCurrentRunRate(runs: number, legalBalls: number): number;
/**
 * Computes Required Run Rate (RRR) for the chasing team.
 */
export declare function calculateRequiredRunRate(runsNeeded: number, ballsRemaining: number): number;
/**
 * Computes Net Run Rate (NRR) for tournament standings.
 * NRR = (Total Runs Scored / Total Overs Faced) - (Total Runs Conceded / Total Overs Bowled)
 */
export declare function calculateNetRunRate(runsScored: number, oversFacedDecimal: number, runsConceded: number, oversBowledDecimal: number): number;
/**
 * Re-sorts tournament standings rows based on:
 * 1. Points (Descending)
 * 2. Net Run Rate (Descending)
 * 3. Matches Won (Descending)
 */
export declare function rankStandings(rows: StandingsRow[]): StandingsRow[];
/**
 * Generates ball display symbol for the recent balls reel.
 * e.g., "0", "1", "4", "6", "W", "1wd", "1nb"
 */
export declare function getBallSymbol(event: {
    runs_bat: number;
    extra_type: ExtraType;
    extra_runs: number;
    is_wicket: boolean;
}): string;
export interface ProcessBallResult {
    nextState: MatchScoreSnapshot;
    isOverComplete: boolean;
    isInningsComplete: boolean;
    isMatchComplete: boolean;
    winMessage?: string;
    commentary: string;
}
export interface ApplyBallOptions {
    maxWickets?: number;
}
/**
 * Pure state transition function that processes a single delivery and returns the next snapshot.
 */
export declare function applyBallEvent(currentState: MatchScoreSnapshot, event: BallEventInput, options?: ApplyBallOptions): ProcessBallResult;
/**
 * Transitions a match snapshot from 1st innings / innings_break into the 2nd innings chase.
 */
export declare function startSecondInnings(firstInningsState: MatchScoreSnapshot, nextStriker: {
    player_id: string;
    player_name: string;
}, nextNonStriker: {
    player_id: string;
    player_name: string;
}, nextBowler: {
    player_id: string;
    player_name: string;
}): MatchScoreSnapshot;
/**
 * Updates a team's tournament standing row after a completed match and recalculates NRR.
 */
export declare function computeUpdatedStandingRow(existing: StandingsRow, result: {
    won: boolean;
    tied?: boolean;
    runsScored: number;
    oversFacedDecimal: number;
    runsConceded: number;
    oversBowledDecimal: number;
}): StandingsRow;
//# sourceMappingURL=cricketEngine.d.ts.map