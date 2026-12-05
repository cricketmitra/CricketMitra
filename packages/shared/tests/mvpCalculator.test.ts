import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  calculatePlayerMVPPoints,
  determineManOfTheMatch,
  PlayerMatchPerformance,
} from '../src/scoring/mvpCalculator.js';
import { getRecommendedRules } from '../src/constants/rulesPresets.js';

describe('CricketMitra MVP & Rules Engine', () => {
  it('calculates batting points with strike rate and milestone bonus', () => {
    const batter: PlayerMatchPerformance = {
      playerId: 'p1',
      playerName: 'Md. Faisal',
      teamId: 't1',
      teamName: 'Sarotiya Super Kings',
      batting: {
        runs: 68,
        balls: 28, // SR: 242.8 -> +15 bonus
        fours: 5,
        sixes: 4,
        isOut: false,
      },
    };

    const result = calculatePlayerMVPPoints(batter);
    // Runs (68) + 4s (5) + 6s (4 * 2.5 = 10) + Fifty bonus (15) + SR > 200 bonus (15) = 113
    assert.strictEqual(result.totalPoints, 113);
    assert.ok(result.highlightText.includes('Fifty (68)'));
  });

  it('calculates bowling points with 3-wicket haul and economy bonus', () => {
    const bowler: PlayerMatchPerformance = {
      playerId: 'p2',
      playerName: 'Alok Kumar',
      teamId: 't2',
      teamName: 'Mahagama Stars',
      bowling: {
        overs: 4,
        maidens: 1,
        runsConceded: 18,
        wickets: 3,
        dotBalls: 14,
      },
    };

    const result = calculatePlayerMVPPoints(bowler);
    // Wickets (3 * 25 = 75) + Maiden (15) + Dots (14) + 3W bonus (15) + Econ <= 5 (18/4 = 4.5 -> 12) = 131
    assert.strictEqual(result.totalPoints, 131);
    assert.ok(result.highlightText.includes('3-Wicket Haul'));
  });

  it('determines Man of the Match among multiple players', () => {
    const players: PlayerMatchPerformance[] = [
      {
        playerId: 'p1',
        playerName: 'Md. Faisal',
        teamId: 't1',
        teamName: 'Sarotiya Super Kings',
        batting: { runs: 45, balls: 24, fours: 4, sixes: 2, isOut: true },
      },
      {
        playerId: 'p2',
        playerName: 'Alok Kumar',
        teamId: 't2',
        teamName: 'Mahagama Stars',
        bowling: { overs: 4, maidens: 1, runsConceded: 16, wickets: 4, dotBalls: 15 },
      },
    ];

    const matchAwards = determineManOfTheMatch(players);
    assert.strictEqual(matchAwards.manOfTheMatch?.playerName, 'Alok Kumar');
  });

  it('returns null manOfTheMatch for empty performances', () => {
    const emptyAwards = determineManOfTheMatch([]);
    assert.strictEqual(emptyAwards.manOfTheMatch, null);
    assert.deepStrictEqual(emptyAwards.rankings, []);
  });

  it('generates recommended rules for 10-over tennis ball matches', () => {
    const rules = getRecommendedRules('red_tennis', 10);
    assert.strictEqual(rules.oversPerInnings, 10);
    assert.strictEqual(rules.maxOversPerBowler, 2);
    assert.strictEqual(rules.powerplayOvers, 3);
    assert.strictEqual(rules.freeHitOnNoBall, true);
  });
});
