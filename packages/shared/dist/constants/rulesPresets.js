"use strict";
/**
 * CricketMitra - Tournament Rules & Ground Presets
 * Support for grassroots tennis, tape ball, and leather ball competitions.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_LEATHER_20_OVERS = exports.DEFAULT_TAPE_BALL_8_OVERS = exports.DEFAULT_TENNIS_10_OVERS = void 0;
exports.getRecommendedRules = getRecommendedRules;
exports.DEFAULT_TENNIS_10_OVERS = {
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
exports.DEFAULT_TAPE_BALL_8_OVERS = {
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
exports.DEFAULT_LEATHER_20_OVERS = {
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
function getRecommendedRules(ballType, overs) {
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
//# sourceMappingURL=rulesPresets.js.map