"use strict";
/**
 * CricketMitra - Analytics, Chart Series, Commentary & Player Archetype Engine
 * Pure, isomorphic helpers shared across Web & Mobile.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.SHOT_ZONES = void 0;
exports.computeInningsChartSeries = computeInningsChartSeries;
exports.computeRunDistribution = computeRunDistribution;
exports.computeWagonWheelZones = computeWagonWheelZones;
exports.generateBallCommentary = generateBallCommentary;
exports.classifyPlayerArchetypes = classifyPlayerArchetypes;
/**
 * Generates Manhattan (runs/over), Worm (cumulative), and Run Rate series
 * from an array of per-over runs and wickets.
 */
function computeInningsChartSeries(runsPerOver, wicketsPerOver = [], targetRuns, totalAllocatedOvers) {
    let cumulative = 0;
    return runsPerOver.map((runs, idx) => {
        const over = idx + 1;
        cumulative += runs;
        const wickets = wicketsPerOver[idx] ?? 0;
        const runRate = Number((cumulative / over).toFixed(2));
        let requiredRunRate;
        if (targetRuns !== undefined &&
            totalAllocatedOvers !== undefined &&
            totalAllocatedOvers > over) {
            const remainingRuns = Math.max(0, targetRuns - cumulative);
            const remainingOvers = totalAllocatedOvers - over;
            requiredRunRate = Number((remainingRuns / remainingOvers).toFixed(2));
        }
        return {
            over,
            runs,
            wickets,
            cumulativeRuns: cumulative,
            runRate,
            requiredRunRate,
        };
    });
}
/**
 * Computes run-type distribution (dots, 1s, 2s, 3s, 4s, 6s, extras) & boundary %.
 */
function computeRunDistribution(input) {
    const boundaryRuns = input.fours * 4 + input.sixes * 6;
    const totalRuns = input.ones +
        input.twos * 2 +
        input.threes * 3 +
        boundaryRuns +
        input.extras;
    const totalBalls = input.dots +
        input.ones +
        input.twos +
        input.threes +
        input.fours +
        input.sixes;
    return {
        ...input,
        totalRuns,
        boundaryRuns,
        boundaryPercentage: totalRuns > 0 ? Number(((boundaryRuns / totalRuns) * 100).toFixed(1)) : 0,
        dotBallPercentage: totalBalls > 0 ? Number(((input.dots / totalBalls) * 100).toFixed(1)) : 0,
    };
}
exports.SHOT_ZONES = [
    'Deep Cover',
    'Extra Cover',
    'Long Off',
    'Straight',
    'Long On',
    'Deep Mid-Wicket',
    'Square Leg',
    'Fine Leg',
    'Third Man',
    'Deep Point',
];
/**
 * Computes polar Wagon Wheel sectors across 10 fielding zones.
 */
function computeWagonWheelZones(shots) {
    const counts = new Map();
    for (const z of exports.SHOT_ZONES) {
        counts.set(z, { runs: 0, fours: 0, sixes: 0, shots: 0 });
    }
    let totalRuns = 0;
    for (const s of shots) {
        const zone = exports.SHOT_ZONES.find((z) => z.toLowerCase() === s.zone.toLowerCase()) ?? 'Straight';
        const entry = counts.get(zone);
        entry.runs += s.runs;
        entry.shots += 1;
        if (s.runs === 4)
            entry.fours += 1;
        if (s.runs === 6)
            entry.sixes += 1;
        totalRuns += s.runs;
    }
    return exports.SHOT_ZONES.map((zone, idx) => {
        const entry = counts.get(zone);
        return {
            zone,
            angleDeg: idx * (360 / exports.SHOT_ZONES.length),
            runs: entry.runs,
            fours: entry.fours,
            sixes: entry.sixes,
            shots: entry.shots,
            percentage: totalRuns > 0 ? Number(((entry.runs / totalRuns) * 100).toFixed(1)) : 0,
        };
    });
}
/**
 * Generates CricHeroes-style ball-by-ball commentary enriched with shot zone & context.
 */
function generateBallCommentary(params) {
    const { overBall, batterName, bowlerName, runs, isWicket, dismissalType, extraType, shotZone, } = params;
    const zoneText = shotZone ? ` towards ${shotZone}` : '';
    if (isWicket) {
        const how = dismissalType ? dismissalType.replace('_', ' ') : 'out';
        return `${overBall} • WICKET! ${bowlerName} strikes! ${batterName} departs (${how})${zoneText}.`;
    }
    if (extraType === 'wide') {
        return `${overBall} • WIDE! ${bowlerName} strays down the channel, ${runs} extra run(s) added.`;
    }
    if (extraType === 'no_ball') {
        return `${overBall} • NO BALL! Overstepped by ${bowlerName}, free hit coming up (${runs} run(s)).`;
    }
    if (extraType === 'bye' || extraType === 'leg_bye') {
        return `${overBall} • ${extraType === 'bye' ? 'BYE' : 'LEG BYE'}! ${runs} run(s) sneaked${zoneText}.`;
    }
    if (extraType === 'penalty') {
        return `${overBall} • PENALTY! ${runs} penalty run(s) awarded to the batting side.`;
    }
    if (runs === 6) {
        return `${overBall} • SIX! Massive hit by ${batterName} off ${bowlerName}${zoneText || ' over the ropes'}!`;
    }
    if (runs === 4) {
        return `${overBall} • FOUR! Crisp stroke by ${batterName}${zoneText || ' piercing the gap'}!`;
    }
    if (runs === 0) {
        return `${overBall} • Dot ball. Tight line from ${bowlerName} to ${batterName}.`;
    }
    return `${overBall} • ${runs} run${runs > 1 ? 's' : ''}. ${batterName} works ${bowlerName}${zoneText}.`;
}
/**
 * Classifies a player into CricHeroes-style archetype badges based on career stats.
 */
function classifyPlayerArchetypes(player) {
    const badges = [];
    if (player.isCaptain) {
        badges.push({
            label: 'Captain',
            tone: 'gold',
            description: 'Team skipper & tactical leader',
        });
    }
    const sr = player.strikeRate ?? 0;
    const avg = player.battingAverage ?? 0;
    const sixes = player.sixes ?? 0;
    const wickets = player.wickets ?? 0;
    const econ = player.economy ?? 99;
    if (sr >= 145 || sixes >= 15) {
        badges.push({
            label: sixes >= 20 ? 'Destroyer' : 'Hard Hitter',
            tone: 'purple',
            description: 'Explosive boundary & six-hitting striker',
        });
    }
    else if (avg >= 32) {
        badges.push({
            label: 'Classicist',
            tone: 'emerald',
            description: 'Consistent anchor with high batting average',
        });
    }
    if (wickets >= 15) {
        badges.push({
            label: 'Spearhead',
            tone: 'blue',
            description: 'Strike wicket-taker leading the attack',
        });
    }
    if (econ > 0 && econ <= 6.2 && wickets >= 5) {
        badges.push({
            label: 'Economist',
            tone: 'emerald',
            description: 'Disciplined bowler who dries up runs',
        });
    }
    if (badges.length === 0) {
        badges.push({
            label: 'Aspirant',
            tone: 'slate',
            description: 'Rising grassroots cricketer',
        });
    }
    return badges;
}
//# sourceMappingURL=analyticsEngine.js.map