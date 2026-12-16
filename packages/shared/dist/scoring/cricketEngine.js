"use strict";
/**
 * CricketMitra - Cricket Scoring Engine
 * Pure functional core for scoring calculations, legal deliveries,
 * strike rotation, overs, run rates, and Net Run Rate (NRR).
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.isDeliveryLegal = isDeliveryLegal;
exports.formatOvers = formatOvers;
exports.toDecimalOvers = toDecimalOvers;
exports.calculateCurrentRunRate = calculateCurrentRunRate;
exports.calculateRequiredRunRate = calculateRequiredRunRate;
exports.calculateNetRunRate = calculateNetRunRate;
exports.rankStandings = rankStandings;
exports.getBallSymbol = getBallSymbol;
exports.applyBallEvent = applyBallEvent;
exports.startSecondInnings = startSecondInnings;
exports.computeUpdatedStandingRow = computeUpdatedStandingRow;
/**
 * Checks if a delivery is counted as a legal ball towards the over quota.
 * Wides and No-balls are NOT legal deliveries.
 */
function isDeliveryLegal(extraType) {
    return extraType !== 'wide' && extraType !== 'no_ball' && extraType !== 'penalty';
}
/**
 * Formats balls count into standard cricket over representation.
 * e.g., 14 legal balls -> "2.2"
 */
function formatOvers(legalBalls) {
    if (legalBalls < 0)
        return '0.0';
    const completedOvers = Math.floor(legalBalls / 6);
    const ballsInCurrentOver = legalBalls % 6;
    return `${completedOvers}.${ballsInCurrentOver}`;
}
/**
 * Converts overs string (e.g. "14.2") or ball count to decimal overs for NRR computation.
 * e.g. 14 balls = 2 full overs + 2/6 = 2.3333...
 */
function toDecimalOvers(legalBalls, isAllOut = false, maxOvers) {
    if (isAllOut && maxOvers && maxOvers > 0) {
        // In official ICC / BCCI tournament rules, if a team is bowled out, their full allocated overs are used.
        return maxOvers;
    }
    const completedOvers = Math.floor(legalBalls / 6);
    const remainderBalls = legalBalls % 6;
    return completedOvers + remainderBalls / 6;
}
/**
 * Computes Current Run Rate (CRR).
 */
function calculateCurrentRunRate(runs, legalBalls) {
    if (legalBalls <= 0)
        return 0.0;
    const overs = legalBalls / 6;
    const crr = runs / overs;
    return Math.round(crr * 100) / 100;
}
/**
 * Computes Required Run Rate (RRR) for the chasing team.
 */
function calculateRequiredRunRate(runsNeeded, ballsRemaining) {
    if (runsNeeded <= 0)
        return 0.0;
    if (ballsRemaining <= 0)
        return 99.99; // Practically impossible / lost
    const oversRemaining = ballsRemaining / 6;
    const rrr = runsNeeded / oversRemaining;
    return Math.round(rrr * 100) / 100;
}
/**
 * Computes Net Run Rate (NRR) for tournament standings.
 * NRR = (Total Runs Scored / Total Overs Faced) - (Total Runs Conceded / Total Overs Bowled)
 */
function calculateNetRunRate(runsScored, oversFacedDecimal, runsConceded, oversBowledDecimal) {
    const forRate = oversFacedDecimal > 0 ? runsScored / oversFacedDecimal : 0;
    const againstRate = oversBowledDecimal > 0 ? runsConceded / oversBowledDecimal : 0;
    const nrr = forRate - againstRate;
    return Math.round(nrr * 1000) / 1000;
}
/**
 * Re-sorts tournament standings rows based on:
 * 1. Points (Descending)
 * 2. Net Run Rate (Descending)
 * 3. Matches Won (Descending)
 */
function rankStandings(rows) {
    const sorted = [...rows].sort((a, b) => {
        if (b.points !== a.points)
            return b.points - a.points;
        if (b.net_run_rate !== a.net_run_rate)
            return b.net_run_rate - a.net_run_rate;
        if (b.won !== a.won)
            return b.won - a.won;
        return a.team_name.localeCompare(b.team_name);
    });
    return sorted.map((row, index) => ({
        ...row,
        rank: index + 1,
    }));
}
/**
 * Generates ball display symbol for the recent balls reel.
 * e.g., "0", "1", "4", "6", "W", "1wd", "1nb"
 */
function getBallSymbol(event) {
    if (event.is_wicket) {
        if (event.runs_bat > 0)
            return `W+${event.runs_bat}`;
        return 'W';
    }
    if (event.extra_type === 'wide') {
        const totalExtra = 1 + event.extra_runs;
        return totalExtra > 1 ? `${totalExtra}wd` : 'wd';
    }
    if (event.extra_type === 'no_ball') {
        const total = 1 + event.runs_bat + event.extra_runs;
        return `${total}nb`;
    }
    if (event.extra_type === 'bye') {
        return `${event.extra_runs}b`;
    }
    if (event.extra_type === 'leg_bye') {
        return `${event.extra_runs}lb`;
    }
    if (event.extra_type === 'penalty') {
        return event.extra_runs > 0 ? `+${event.extra_runs}P` : 'P';
    }
    return event.runs_bat.toString();
}
const NON_BOWLER_DISMISSALS = [
    'run_out',
    'timed_out',
    'retired_hurt',
    'obstructing_field',
    'handled_ball',
];
/**
 * Pure state transition function that processes a single delivery and returns the next snapshot.
 */
function applyBallEvent(currentState, event, options) {
    const maxWickets = options?.maxWickets ?? 10;
    const isRetiredHurt = event.is_wicket && event.dismissal_type === 'retired_hurt';
    const isLegal = isDeliveryLegal(event.extra_type) && !isRetiredHurt;
    const effectiveRunsBat = event.extra_type === 'wide' ? 0 : event.runs_bat;
    const totalBallRuns = effectiveRunsBat + (event.extra_type === 'none' ? 0 : event.extra_runs);
    // Extra run for wide and no ball rule
    const penaltyForIllegal = (event.extra_type === 'wide' || event.extra_type === 'no_ball') ? 1 : 0;
    const runsThisBall = totalBallRuns + penaltyForIllegal;
    // On a free hit only a run out (or other non-delivery dismissal handled elsewhere)
    // can dismiss a batter; bowled/caught/lbw/stumped/hit-wicket are not out.
    const wasFreeHit = currentState.is_free_hit === true;
    const freeHitProtectedWicket = wasFreeHit &&
        event.is_wicket &&
        event.dismissal_type !== 'run_out' &&
        event.dismissal_type !== 'obstructing_field' &&
        event.dismissal_type !== 'handled_ball' &&
        event.dismissal_type !== 'retired_hurt';
    const isCountableWicket = event.is_wicket && !isRetiredHurt && !freeHitProtectedWicket;
    const newTotalRuns = currentState.total_runs + runsThisBall;
    const newLegalBalls = currentState.legal_balls + (isLegal ? 1 : 0);
    const newWickets = currentState.total_wickets + (isCountableWicket ? 1 : 0);
    // Update striker stats (wides and penalty runs do not count as balls faced)
    const strikerRuns = currentState.current_striker.runs + effectiveRunsBat;
    const strikerBalls = currentState.current_striker.balls +
        (event.extra_type !== 'wide' && event.extra_type !== 'penalty' ? 1 : 0);
    const strikerFours = currentState.current_striker.fours + (effectiveRunsBat === 4 ? 1 : 0);
    const strikerSixes = currentState.current_striker.sixes + (effectiveRunsBat === 6 ? 1 : 0);
    const strikerSR = strikerBalls > 0 ? Math.round((strikerRuns / strikerBalls) * 10000) / 100 : 0;
    // Update bowler stats (byes, leg-byes, and penalty runs are not charged to bowler)
    const bowlerLegalBalls = currentState.current_bowler.legal_balls + (isLegal ? 1 : 0);
    const nonBowlerExtras = event.extra_type === 'bye' || event.extra_type === 'leg_bye' || event.extra_type === 'penalty'
        ? event.extra_runs
        : 0;
    const bowlerRunsConceded = currentState.current_bowler.runs_conceded + runsThisBall - nonBowlerExtras;
    const bowlerWickets = currentState.current_bowler.wickets +
        (isCountableWicket && (!event.dismissal_type || !NON_BOWLER_DISMISSALS.includes(event.dismissal_type))
            ? 1
            : 0);
    const bowlerEconomy = bowlerLegalBalls > 0
        ? Math.round((bowlerRunsConceded / (bowlerLegalBalls / 6)) * 100) / 100
        : 0;
    // Check strike rotation: odd runs crossed by batters (bat runs + running extras, excluding penalty)
    const crossedRuns = event.extra_type === 'penalty'
        ? 0
        : effectiveRunsBat + (event.extra_type === 'none' ? 0 : event.extra_runs);
    const oddRuns = crossedRuns % 2 !== 0;
    const isOverComplete = isLegal && newLegalBalls % 6 === 0;
    const nextIsFreeHit = event.extra_type === 'no_ball'
        ? true
        : wasFreeHit && !isLegal
            ? true
            : false;
    const overRuns = (currentState.current_over_runs ?? 0) + (runsThisBall - nonBowlerExtras);
    const nextBowlerMaidens = currentState.current_bowler.maidens + (isOverComplete && overRuns === 0 ? 1 : 0);
    let striker = {
        ...currentState.current_striker,
        runs: strikerRuns,
        balls: strikerBalls,
        fours: strikerFours,
        sixes: strikerSixes,
        strike_rate: strikerSR,
    };
    let nonStriker = { ...currentState.current_non_striker };
    // Swap batters if odd runs
    if (oddRuns) {
        const temp = striker;
        striker = nonStriker;
        nonStriker = temp;
    }
    // If over complete, swap batters again for the next over
    if (isOverComplete) {
        const temp = striker;
        striker = nonStriker;
        nonStriker = temp;
    }
    // Update recent balls list (keep last 12)
    const ballSymbol = getBallSymbol({ ...event, runs_bat: effectiveRunsBat });
    const newRecentBalls = [...currentState.recent_balls, ballSymbol].slice(-12);
    // Check match and innings status
    const maxBalls = currentState.max_overs * 6;
    const isAllOut = newWickets >= maxWickets;
    let isInningsComplete = (newLegalBalls >= maxBalls) || isAllOut;
    let isMatchComplete = false;
    let winMessage = undefined;
    let runsNeeded = currentState.runs_needed;
    let ballsRemaining = currentState.balls_remaining;
    if (currentState.current_innings === 2 && currentState.target_runs) {
        runsNeeded = Math.max(0, currentState.target_runs - newTotalRuns);
        ballsRemaining = Math.max(0, maxBalls - newLegalBalls);
        if (newTotalRuns >= currentState.target_runs) {
            // Chasing team won!
            isInningsComplete = true;
            isMatchComplete = true;
            const wicketsLeft = Math.max(0, maxWickets - newWickets);
            winMessage =
                wicketsLeft > 0
                    ? `${currentState.batting_team_name} won by ${wicketsLeft} wicket${wicketsLeft > 1 ? 's' : ''}`
                    : `${currentState.batting_team_name} won`;
        }
        else if (isInningsComplete) {
            // Innings finished without chasing down
            isMatchComplete = true;
            if (newTotalRuns === currentState.target_runs - 1) {
                winMessage = 'Match Tied!';
            }
            else {
                const margin = currentState.target_runs - 1 - newTotalRuns;
                winMessage = `${currentState.bowling_team_name} won by ${margin} run${margin > 1 ? 's' : ''}`;
            }
        }
    }
    const nextState = {
        ...currentState,
        total_runs: newTotalRuns,
        total_wickets: newWickets,
        legal_balls: newLegalBalls,
        overs_formatted: formatOvers(newLegalBalls),
        runs_needed: runsNeeded,
        balls_remaining: ballsRemaining,
        current_run_rate: calculateCurrentRunRate(newTotalRuns, newLegalBalls),
        required_run_rate: runsNeeded !== undefined && runsNeeded > 0 && ballsRemaining !== undefined
            ? calculateRequiredRunRate(runsNeeded, ballsRemaining)
            : undefined,
        current_striker: striker,
        current_non_striker: nonStriker,
        current_bowler: {
            ...currentState.current_bowler,
            legal_balls: bowlerLegalBalls,
            overs_formatted: formatOvers(bowlerLegalBalls),
            maidens: nextBowlerMaidens,
            runs_conceded: bowlerRunsConceded,
            wickets: bowlerWickets,
            economy: bowlerEconomy,
        },
        is_free_hit: nextIsFreeHit,
        current_over_runs: isOverComplete ? 0 : overRuns,
        partnership: isCountableWicket
            ? { runs: 0, balls: 0 }
            : {
                runs: currentState.partnership.runs + runsThisBall,
                balls: currentState.partnership.balls + (isLegal ? 1 : 0),
            },
        recent_balls: newRecentBalls,
        status: isMatchComplete
            ? 'completed'
            : (isInningsComplete && currentState.current_innings === 1)
                ? 'innings_break'
                : 'in_progress',
        last_updated: new Date().toISOString(),
    };
    // Commentary text generation
    let commentary = `${currentState.current_bowler.player_name} to ${currentState.current_striker.player_name}: `;
    if (event.is_wicket && freeHitProtectedWicket) {
        commentary += `Not out on Free Hit (${event.dismissal_type ?? 'wicket'} not allowed). Score: ${newTotalRuns}/${newWickets}`;
    }
    else if (event.is_wicket && isRetiredHurt) {
        commentary += `Retired hurt. Score: ${newTotalRuns}/${newWickets}`;
    }
    else if (event.is_wicket) {
        commentary += `OUT! ${event.dismissal_type ?? 'Wicket'}. Score: ${newTotalRuns}/${newWickets}`;
    }
    else if (event.extra_type === 'penalty') {
        commentary += `Penalty! ${runsThisBall} run${runsThisBall > 1 ? 's' : ''} awarded.`;
    }
    else if (runsThisBall === 4) {
        commentary += `FOUR! Beautiful shot through the field.`;
    }
    else if (runsThisBall === 6) {
        commentary += `SIX! Clean strike over the boundary ropes!`;
    }
    else if (runsThisBall === 0) {
        commentary += `Dot ball. Good line and length.`;
    }
    else {
        commentary += `${runsThisBall} run${runsThisBall > 1 ? 's' : ''}.`;
    }
    return {
        nextState,
        isOverComplete,
        isInningsComplete,
        isMatchComplete,
        winMessage,
        commentary,
    };
}
/**
 * Transitions a match snapshot from 1st innings / innings_break into the 2nd innings chase.
 */
function startSecondInnings(firstInningsState, nextStriker, nextNonStriker, nextBowler) {
    const targetRuns = firstInningsState.total_runs + 1;
    const maxBalls = firstInningsState.max_overs * 6;
    return {
        ...firstInningsState,
        current_innings: 2,
        batting_team_id: firstInningsState.bowling_team_id,
        batting_team_name: firstInningsState.bowling_team_name,
        bowling_team_id: firstInningsState.batting_team_id,
        bowling_team_name: firstInningsState.batting_team_name,
        total_runs: 0,
        total_wickets: 0,
        legal_balls: 0,
        overs_formatted: '0.0',
        target_runs: targetRuns,
        runs_needed: targetRuns,
        balls_remaining: maxBalls,
        current_run_rate: 0,
        required_run_rate: calculateRequiredRunRate(targetRuns, maxBalls),
        current_striker: {
            player_id: nextStriker.player_id,
            player_name: nextStriker.player_name,
            runs: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            strike_rate: 0,
        },
        current_non_striker: {
            player_id: nextNonStriker.player_id,
            player_name: nextNonStriker.player_name,
            runs: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            strike_rate: 0,
        },
        current_bowler: {
            player_id: nextBowler.player_id,
            player_name: nextBowler.player_name,
            overs_formatted: '0.0',
            legal_balls: 0,
            maidens: 0,
            runs_conceded: 0,
            wickets: 0,
            economy: 0,
        },
        partnership: { runs: 0, balls: 0 },
        recent_balls: [],
        is_free_hit: false,
        current_over_runs: 0,
        status: 'in_progress',
        last_updated: new Date().toISOString(),
    };
}
/**
 * Updates a team's tournament standing row after a completed match and recalculates NRR.
 */
function computeUpdatedStandingRow(existing, result) {
    const runs_scored = existing.runs_scored + result.runsScored;
    const overs_faced = existing.overs_faced + result.oversFacedDecimal;
    const runs_conceded = existing.runs_conceded + result.runsConceded;
    const overs_bowled = existing.overs_bowled + result.oversBowledDecimal;
    const won = existing.won + (result.won ? 1 : 0);
    const tied = existing.tied + (result.tied ? 1 : 0);
    const lost = existing.lost + (!result.won && !result.tied ? 1 : 0);
    const points = existing.points + (result.won ? 2 : result.tied ? 1 : 0);
    return {
        ...existing,
        played: existing.played + 1,
        won,
        lost,
        tied,
        points,
        runs_scored,
        overs_faced,
        runs_conceded,
        overs_bowled,
        net_run_rate: calculateNetRunRate(runs_scored, overs_faced, runs_conceded, overs_bowled),
    };
}
//# sourceMappingURL=cricketEngine.js.map