/**
 * CricketMitra - Tournament Rules & Ground Presets
 * Support for grassroots tennis, tape ball, and leather ball competitions.
 */
import { BallType } from './index.js';
export type MatchOversOption = 6 | 8 | 10 | 12 | 14 | 16 | 20;
export interface TournamentRulesConfig {
    ballType: BallType;
    oversPerInnings: MatchOversOption;
    maxOversPerBowler: number;
    powerplayOvers: number;
    freeHitOnNoBall: boolean;
    boxBoundaryRule: boolean;
    lastManBatting: boolean;
    widePenaltyRuns: number;
    noBallPenaltyRuns: number;
    superOverForTies: boolean;
}
export declare const DEFAULT_TENNIS_10_OVERS: TournamentRulesConfig;
export declare const DEFAULT_TAPE_BALL_8_OVERS: TournamentRulesConfig;
export declare const DEFAULT_LEATHER_20_OVERS: TournamentRulesConfig;
export declare function getRecommendedRules(ballType: BallType, overs: MatchOversOption): TournamentRulesConfig;
//# sourceMappingURL=rulesPresets.d.ts.map