/**
 * CricketMitra - MVP & Fair Play Awards Calculator
 * Computes objective Player Performance Points to determine Man of the Match,
 * Orange Cap (Top Run Scorer), and Purple Cap (Top Wicket Taker).
 */
export interface PlayerMatchPerformance {
    playerId: string;
    playerName: string;
    teamId: string;
    teamName: string;
    batting?: {
        runs: number;
        balls: number;
        fours: number;
        sixes: number;
        isOut: boolean;
    };
    bowling?: {
        overs: number;
        maidens: number;
        runsConceded: number;
        wickets: number;
        dotBalls: number;
    };
    fielding?: {
        catches: number;
        runOuts: number;
        stumpings: number;
    };
}
export interface PlayerPointsBreakdown {
    playerId: string;
    playerName: string;
    teamId: string;
    teamName: string;
    battingPoints: number;
    bowlingPoints: number;
    fieldingPoints: number;
    bonusPoints: number;
    totalPoints: number;
    highlightText: string;
}
/**
 * Calculates MVP points for an individual player in a match.
 */
export declare function calculatePlayerMVPPoints(performance: PlayerMatchPerformance): PlayerPointsBreakdown;
/**
 * Ranks all players and selects the Man of the Match.
 */
export declare function determineManOfTheMatch(performances: PlayerMatchPerformance[]): {
    manOfTheMatch: PlayerPointsBreakdown | null;
    rankings: PlayerPointsBreakdown[];
};
//# sourceMappingURL=mvpCalculator.d.ts.map