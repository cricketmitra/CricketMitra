"use strict";
/**
 * CricketMitra - DLS / Rain Rule, Super Over & Auto Knockout Generator
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.DLS_SUPPORTED = void 0;
exports.calculateDlsTarget = calculateDlsTarget;
exports.createSuperOverConfig = createSuperOverConfig;
exports.generateKnockoutFixtures = generateKnockoutFixtures;
/**
 * Official DLS requires the ICC resource table and match-state inputs (wickets
 * in hand at each interruption, overs remaining). The previous heuristic was
 * not mathematically valid, so DLS calculation is intentionally disabled until
 * a verified implementation is provided. Do not present heuristic output as an
 * official revised target.
 */
exports.DLS_SUPPORTED = false;
function calculateDlsTarget(_input) {
    return {
        supported: false,
        revisedTarget: 0,
        parScore: 0,
        resourceFactor: 0,
        summary: 'DLS revised-target calculation is disabled. This build does not contain a verified ICC DLS resource table; use an official scorer/umpire ruling.',
    };
}
function createSuperOverConfig(teamAName, teamBName) {
    return {
        overs: 1,
        maxWickets: 2,
        teamAName,
        teamBName,
        label: `Super Over: ${teamAName} vs ${teamBName} (1 Over, Max 2 Wickets)`,
    };
}
function generateKnockoutFixtures(standings) {
    const sorted = [...standings].sort((a, b) => {
        if (b.points !== a.points)
            return b.points - a.points;
        const nrrA = a.net_run_rate ?? a.nrr ?? 0;
        const nrrB = b.net_run_rate ?? b.nrr ?? 0;
        if (nrrB !== nrrA)
            return nrrB - nrrA;
        if ((b.won ?? 0) !== (a.won ?? 0))
            return (b.won ?? 0) - (a.won ?? 0);
        return a.team_name.localeCompare(b.team_name);
    });
    if (sorted.length < 2)
        return [];
    if (sorted.length < 4) {
        return [
            {
                round_name: 'Grand Final',
                team_a_name: sorted[0].team_name,
                team_b_name: sorted[1].team_name,
                team_a_id: sorted[0].team_id,
                team_b_id: sorted[1].team_id,
            },
        ];
    }
    // Build a power-of-two bracket; higher seeds receive byes when the team count
    // is not an exact power of two.
    let bracketSize = 4;
    while (bracketSize < sorted.length)
        bracketSize *= 2;
    const byes = bracketSize - sorted.length;
    const roundName = bracketSize === 4
        ? 'Semi-Final'
        : bracketSize === 8
            ? 'Quarter-Final'
            : bracketSize === 16
                ? 'Round of 16'
                : `Round of ${bracketSize}`;
    const fixtures = [];
    const useByeFixtures = bracketSize > 4;
    // Top seeds with byes are emitted as explicit bye fixtures so the bracket
    // remains complete and transparent to organizers.
    for (let seed = 0; seed < byes; seed++) {
        const team = sorted[seed];
        fixtures.push({
            round_name: roundName,
            team_a_name: team.team_name,
            team_b_name: 'BYE',
            team_a_id: team.team_id,
        });
    }
    const players = sorted.slice(byes);
    const pairingCount = players.length / 2;
    if (bracketSize === 4) {
        // Preserve the established 1v4, 2v3 semi-final layout.
        fixtures.push({
            round_name: 'Semi-Final 1',
            team_a_name: sorted[0].team_name,
            team_b_name: sorted[3].team_name,
            team_a_id: sorted[0].team_id,
            team_b_id: sorted[3].team_id,
        }, {
            round_name: 'Semi-Final 2',
            team_a_name: sorted[1].team_name,
            team_b_name: sorted[2].team_name,
            team_a_id: sorted[1].team_id,
            team_b_id: sorted[2].team_id,
        }, {
            round_name: 'Grand Final',
            team_a_name: 'Winner SF-1',
            team_b_name: 'Winner SF-2',
        });
        return fixtures;
    }
    for (let i = 0; i < pairingCount; i++) {
        const high = sorted[byes + i];
        const low = players[players.length - 1 - i];
        fixtures.push({
            round_name: roundName,
            team_a_name: high.team_name,
            team_b_name: low.team_name,
            team_a_id: high.team_id,
            team_b_id: low.team_id,
        });
    }
    if (useByeFixtures) {
        const nextRound = bracketSize / 2;
        let roundsLeft = nextRound;
        let roundIndex = 1;
        while (roundsLeft >= 2) {
            const name = roundsLeft === 2
                ? 'Grand Final'
                : roundsLeft === 4
                    ? 'Semi-Final'
                    : roundsLeft === 8
                        ? 'Quarter-Final'
                        : `Round of ${roundsLeft}`;
            const count = roundsLeft / 2;
            for (let i = 0; i < count; i++) {
                fixtures.push({
                    round_name: count > 1 ? `${name} ${i + 1}` : name,
                    team_a_name: 'TBD',
                    team_b_name: 'TBD',
                });
            }
            roundsLeft /= 2;
            roundIndex++;
        }
    }
    return fixtures;
}
//# sourceMappingURL=tournamentUtils.js.map