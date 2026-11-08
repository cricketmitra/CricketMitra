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
  boxBoundaryRule: boolean; // For constrained village/school grounds
  lastManBatting: boolean;
  widePenaltyRuns: number; // usually 1
  noBallPenaltyRuns: number; // usually 1
  superOverForTies: boolean;
}

export const DEFAULT_TENNIS_10_OVERS: TournamentRulesConfig = {
  ballType: 'red_tennis',
  oversPerInnings: 10,
  maxOversPerBowler: 2,
  powerplayOvers: 2,
  freeHitOnNoBall: true,
  boxBoundaryRule: false,
  lastManBatting: false,
  widePenaltyRuns: 1,
  noBallPenaltyRuns: 1,
  superOverForTies: true,
};

export const DEFAULT_TAPE_BALL_8_OVERS: TournamentRulesConfig = {
  ballType: 'green_tennis',
  oversPerInnings: 8,
  maxOversPerBowler: 2,
  powerplayOvers: 2,
  freeHitOnNoBall: true,
  boxBoundaryRule: false,
  lastManBatting: false,
  widePenaltyRuns: 1,
  noBallPenaltyRuns: 1,
  superOverForTies: true,
};

export const DEFAULT_LEATHER_20_OVERS: TournamentRulesConfig = {
  ballType: 'leather_ball',
  oversPerInnings: 20,
  maxOversPerBowler: 4,
  powerplayOvers: 6,
  freeHitOnNoBall: true,
  boxBoundaryRule: false,
  lastManBatting: false,
  widePenaltyRuns: 1,
  noBallPenaltyRuns: 1,
  superOverForTies: true,
};

export function getRecommendedRules(ballType: BallType, overs: MatchOversOption): TournamentRulesConfig {
  const maxBowlerOvers = Math.ceil(overs / 5);
  const powerplay = Math.max(1, Math.floor(overs * 0.3));

  return {
    ballType,
    oversPerInnings: overs,
    maxOversPerBowler: maxBowlerOvers,
    powerplayOvers: powerplay,
    freeHitOnNoBall: true,
    boxBoundaryRule: false,
    lastManBatting: false,
    widePenaltyRuns: 1,
    noBallPenaltyRuns: 1,
    superOverForTies: true,
  };
}
