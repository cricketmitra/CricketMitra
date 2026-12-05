/**
 * CricketMitra - Analytics, Chart Series, Commentary & Player Archetype Engine
 * Pure, isomorphic helpers shared across Web & Mobile.
 */
export interface OverSeriesPoint {
    over: number;
    runs: number;
    wickets: number;
    cumulativeRuns: number;
    runRate: number;
    requiredRunRate?: number;
}
export interface RunDistribution {
    dots: number;
    ones: number;
    twos: number;
    threes: number;
    fours: number;
    sixes: number;
    extras: number;
    totalRuns: number;
    boundaryRuns: number;
    boundaryPercentage: number;
    dotBallPercentage: number;
}
export interface PlayerArchetypeInput {
    playingRole?: string;
    runs?: number;
    matches?: number;
    battingAverage?: number;
    strikeRate?: number;
    sixes?: number;
    wickets?: number;
    economy?: number;
    isCaptain?: boolean;
}
export interface PlayerArchetypeBadge {
    label: string;
    tone: 'gold' | 'emerald' | 'purple' | 'blue' | 'slate';
    description: string;
}
/**
 * Generates Manhattan (runs/over), Worm (cumulative), and Run Rate series
 * from an array of per-over runs and wickets.
 */
export declare function computeInningsChartSeries(runsPerOver: number[], wicketsPerOver?: number[], targetRuns?: number, totalAllocatedOvers?: number): OverSeriesPoint[];
/**
 * Computes run-type distribution (dots, 1s, 2s, 3s, 4s, 6s, extras) & boundary %.
 */
export declare function computeRunDistribution(input: {
    dots: number;
    ones: number;
    twos: number;
    threes: number;
    fours: number;
    sixes: number;
    extras: number;
}): RunDistribution;
export declare const SHOT_ZONES: readonly ["Deep Cover", "Extra Cover", "Long Off", "Straight", "Long On", "Deep Mid-Wicket", "Square Leg", "Fine Leg", "Third Man", "Deep Point"];
export type ShotZone = (typeof SHOT_ZONES)[number];
export interface WagonWheelSector {
    zone: ShotZone;
    angleDeg: number;
    runs: number;
    fours: number;
    sixes: number;
    shots: number;
    percentage: number;
}
/**
 * Computes polar Wagon Wheel sectors across 10 fielding zones.
 */
export declare function computeWagonWheelZones(shots: Array<{
    zone: string;
    runs: number;
}>): WagonWheelSector[];
/**
 * Generates CricHeroes-style ball-by-ball commentary enriched with shot zone & context.
 */
export declare function generateBallCommentary(params: {
    overBall: string;
    batterName: string;
    bowlerName: string;
    runs: number;
    isWicket?: boolean;
    dismissalType?: string;
    extraType?: 'wide' | 'no_ball' | 'bye' | 'leg_bye' | 'penalty';
    shotZone?: string;
}): string;
/**
 * Classifies a player into CricHeroes-style archetype badges based on career stats.
 */
export declare function classifyPlayerArchetypes(player: PlayerArchetypeInput): PlayerArchetypeBadge[];
//# sourceMappingURL=analyticsEngine.d.ts.map