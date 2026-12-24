import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isDeliveryLegal,
  formatOvers,
  toDecimalOvers,
  calculateCurrentRunRate,
  calculateRequiredRunRate,
  calculateNetRunRate,
  rankStandings,
  computeUpdatedStandingRow,
} from '../src/shared/scoring/cricketEngine';
import {
  deriveTossOutcome,
  generateNextKnockoutRound,
  canTransitionMatchStatus,
  canTransitionTournamentStatus,
  computeSeriesAwardShortlists,
  canIssueMatchAward,
  canIssueSeriesAward,
} from '../src/shared/scoring/workflowEngine';
import type { StandingsRow } from '../src/shared/types/index';

function baseRow(teamId: string, name: string): StandingsRow {
  return {
    team_id: teamId,
    team_name: name,
    team_short_name: name.slice(0, 3).toUpperCase(),
    team_logo_url: null,
    played: 0,
    won: 0,
    lost: 0,
    tied: 0,
    no_result: 0,
    points: 0,
    runs_scored: 0,
    overs_faced: 0,
    runs_conceded: 0,
    overs_bowled: 0,
    net_run_rate: 0,
    rank: 0,
  };
}

describe('Grassroots cricket scoring & NRR scenarios', () => {
  it('classifies legal vs illegal deliveries correctly', () => {
    assert.equal(isDeliveryLegal('none'), true);
    assert.equal(isDeliveryLegal('bye'), true);
    assert.equal(isDeliveryLegal('leg_bye'), true);
    assert.equal(isDeliveryLegal('wide'), false);
    assert.equal(isDeliveryLegal('no_ball'), false);
    assert.equal(isDeliveryLegal('penalty'), false);
  });

  it('formats overs and applies official all-out NRR quota rule', () => {
    assert.equal(formatOvers(0), '0.0');
    assert.equal(formatOvers(6), '1.0');
    assert.equal(formatOvers(14), '2.2');
    assert.equal(toDecimalOvers(15, false, 10), 2.5);
    // Team bowled out in 7.3 overs of a 10-over match must use full 10 overs for NRR
    assert.equal(toDecimalOvers(45, true, 10), 10);
  });

  it('calculates CRR, RRR, and NRR across win, tie, and all-out chases', () => {
    assert.equal(calculateCurrentRunRate(60, 36), 10);
    assert.equal(calculateRequiredRunRate(24, 12), 12);
    assert.equal(calculateRequiredRunRate(0, 6), 0);
    assert.equal(calculateNetRunRate(100, 10, 80, 10), 2);
    // Cumulative NRR must be total/total, not averaged match rates
    const afterWin1 = computeUpdatedStandingRow(baseRow('a', 'Team A'), {
      won: true,
      runsScored: 120,
      oversFacedDecimal: 10,
      runsConceded: 90,
      oversBowledDecimal: 10,
    });
    const afterAllOutLoss = computeUpdatedStandingRow(afterWin1, {
      won: false,
      runsScored: 80,
      oversFacedDecimal: toDecimalOvers(42, true, 10), // 10 overs quota
      runsConceded: 100,
      oversBowledDecimal: 10,
    });
    assert.equal(afterAllOutLoss.played, 2);
    assert.equal(afterAllOutLoss.won, 1);
    assert.equal(afterAllOutLoss.lost, 1);
    assert.equal(afterAllOutLoss.points, 2);
    assert.equal(afterAllOutLoss.net_run_rate, 0.5); // (200/20) - (190/20)
  });

  it('handles ties cleanly with 1 point each and no invented winner', () => {
    const tiedA = computeUpdatedStandingRow(baseRow('a', 'Team A'), {
      won: false,
      tied: true,
      runsScored: 100,
      oversFacedDecimal: 10,
      runsConceded: 100,
      oversBowledDecimal: 10,
    });
    assert.equal(tiedA.tied, 1);
    assert.equal(tiedA.won, 0);
    assert.equal(tiedA.lost, 0);
    assert.equal(tiedA.points, 1);
    assert.equal(tiedA.net_run_rate, 0);
  });

  it('ranks standings by points, then NRR, then wins', () => {
    const ranked = rankStandings([
      { ...baseRow('b', 'Bravo'), points: 4, net_run_rate: 1.2, won: 2 },
      { ...baseRow('a', 'Alpha'), points: 4, net_run_rate: 1.8, won: 2 },
      { ...baseRow('c', 'Charlie'), points: 6, net_run_rate: 0.4, won: 3 },
    ]);
    assert.deepEqual(
      ranked.map((r) => r.team_name),
      ['Charlie', 'Alpha', 'Bravo']
    );
    assert.deepEqual(
      ranked.map((r) => r.rank),
      [1, 2, 3]
    );
  });

  it('derives first batting/bowling teams strictly from physical toss', () => {
    const outcome = deriveTossOutcome({
      teamAId: 'a',
      teamBId: 'b',
      tossWinnerTeamId: 'a',
      decision: 'bowl',
    });
    assert.equal(outcome.battingTeamId, 'b');
    assert.equal(outcome.bowlingTeamId, 'a');
  });

  it('advances completed Quarter-Finals -> Semi-Finals -> Grand Final', () => {
    const teams = {
      t1: { id: 't1', name: 'T1' },
      t2: { id: 't2', name: 'T2' },
      t3: { id: 't3', name: 'T3' },
      t4: { id: 't4', name: 'T4' },
      t5: { id: 't5', name: 'T5' },
      t6: { id: 't6', name: 'T6' },
      t7: { id: 't7', name: 'T7' },
      t8: { id: 't8', name: 'T8' },
    };
    const qfs = [
      { round_name: 'Quarter-Final 1', status: 'completed', winner_team_id: 't1', team_a_id: 't1', team_b_id: 't2' },
      { round_name: 'Quarter-Final 2', status: 'completed', winner_team_id: 't3', team_a_id: 't3', team_b_id: 't4' },
      { round_name: 'Quarter-Final 3', status: 'completed', winner_team_id: 't5', team_a_id: 't5', team_b_id: 't6' },
      { round_name: 'Quarter-Final 4', status: 'completed', winner_team_id: 't7', team_a_id: 't7', team_b_id: 't8' },
    ];
    const semis = generateNextKnockoutRound(qfs, teams, { startNumber: 5 });
    assert.equal(semis.length, 2);
    assert.equal(semis[0].round_name, 'Semi-Final 1');
    assert.equal(semis[1].round_name, 'Semi-Final 2');

    // Premature progression blocked while semi-final incomplete
    assert.equal(
      generateNextKnockoutRound(
        [
          { round_name: 'Semi-Final 1', status: 'completed', winner_team_id: 't1' },
          { round_name: 'Semi-Final 2', status: 'in_progress', winner_team_id: null },
        ],
        teams,
        { startNumber: 7 }
      ).length,
      0
    );

    const finals = generateNextKnockoutRound(
      [
        { round_name: 'Semi-Final 1', status: 'completed', winner_team_id: 't1' },
        { round_name: 'Semi-Final 2', status: 'completed', winner_team_id: 't5' },
      ],
      teams,
      { startNumber: 7 }
    );
    assert.equal(finals.length, 1);
    assert.equal(finals[0].round_name, 'Grand Final');
    assert.equal(finals[0].team_a_id, 't1');
    assert.equal(finals[0].team_b_id, 't5');
  });

  it('guards lifecycle transitions and statistical award shortlists', () => {
    assert.equal(canTransitionMatchStatus('scheduled', 'completed', 'scorer'), false);
    assert.equal(canTransitionTournamentStatus('draft', 'published', 'organizer'), false);
    assert.equal(canTransitionTournamentStatus('draft', 'published', 'admin'), true);
    assert.equal(canIssueMatchAward('scheduled'), false);
    assert.equal(canIssueMatchAward('completed'), true);
    assert.equal(canIssueSeriesAward('completed'), true);
    assert.equal(canIssueSeriesAward('ongoing', false), false);
    assert.equal(canIssueSeriesAward('ongoing', true), true);

    const shortlists = computeSeriesAwardShortlists([
      {
        playerId: 'p1',
        playerName: 'Aarav',
        matches: 3,
        innings: 3,
        runs: 180,
        highestScore: 84,
        fifties: 2,
        hundreds: 0,
        ballsFaced: 90,
        fours: 18,
        sixes: 10,
        wickets: 2,
        runsConceded: 40,
        ballsBowled: 36,
        catches: 3,
        runOuts: 1,
        stumpings: 0,
      },
      {
        playerId: 'p2',
        playerName: 'Vikram',
        matches: 3,
        innings: 3,
        runs: 40,
        highestScore: 22,
        fifties: 0,
        hundreds: 0,
        ballsFaced: 30,
        fours: 4,
        sixes: 1,
        wickets: 9,
        runsConceded: 48,
        ballsBowled: 60,
        catches: 1,
        runOuts: 0,
        stumpings: 0,
      },
    ]);
    assert.ok(shortlists.length >= 3);
  });
});
