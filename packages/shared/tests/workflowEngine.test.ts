import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  canTransitionTournamentStatus,
  canTransitionMatchStatus,
  deriveTossOutcome,
  generateRoundRobinFixtures,
  generateGroupFixtures,
  generateKnockoutFixturesFromTeams,
  generateNextKnockoutRound,
  validateFixtureInput,
  fixturePairKey,
  computeSeriesAwardShortlists,
  canIssueMatchAward,
  canIssueSeriesAward,
} from '../src/index';

describe('Workflow Engine', () => {
  it('guards tournament lifecycle transitions by role', () => {
    assert.equal(canTransitionTournamentStatus('draft', 'published', 'organizer'), false);
    assert.equal(canTransitionTournamentStatus('draft', 'registration_open', 'organizer'), false);
    assert.equal(canTransitionTournamentStatus('draft', 'published', 'admin'), true);
    assert.equal(canTransitionTournamentStatus('draft', 'registration_open', 'admin'), true);
    assert.equal(canTransitionTournamentStatus('draft', 'completed', 'organizer'), false);
    assert.equal(canTransitionTournamentStatus('ongoing', 'completed', 'organizer'), false);
    assert.equal(canTransitionTournamentStatus('ongoing', 'completed', 'admin'), true);
    assert.equal(canTransitionTournamentStatus('completed', 'draft', 'admin'), false);
    assert.equal(canTransitionTournamentStatus('published', 'ongoing', 'organizer'), true);
  });

  it('guards match lifecycle transitions and blocks direct official results for scorers', () => {
    assert.equal(canTransitionMatchStatus('scheduled', 'in_progress', 'scorer'), true);
    assert.equal(canTransitionMatchStatus('in_progress', 'completed', 'scorer'), false);
    assert.equal(canTransitionMatchStatus('in_progress', 'completed', 'admin'), true);
    assert.equal(canTransitionMatchStatus('completed', 'in_progress', 'admin'), false);
    assert.equal(canTransitionMatchStatus('cancelled', 'scheduled', 'admin'), false);
  });

  it('derives batting/bowling teams from a physical toss only', () => {
    const a = 'team-a';
    const b = 'team-b';
    assert.deepEqual(deriveTossOutcome({ teamAId: a, teamBId: b, tossWinnerTeamId: a, decision: 'bat' }), {
      valid: true,
      battingTeamId: a,
      bowlingTeamId: b,
    });
    assert.deepEqual(deriveTossOutcome({ teamAId: a, teamBId: b, tossWinnerTeamId: b, decision: 'bowl' }), {
      valid: true,
      battingTeamId: a,
      bowlingTeamId: b,
    });
    assert.equal(deriveTossOutcome({ teamAId: a, teamBId: b, tossWinnerTeamId: 'nope', decision: 'bat' }).valid, false);
    assert.equal(deriveTossOutcome({ teamAId: a, teamBId: a, tossWinnerTeamId: a, decision: 'bat' }).valid, false);
  });

  it('generates round robin and group fixtures with unique pairs', () => {
    const teams = [
      { id: 't1', name: 'Alpha' },
      { id: 't2', name: 'Beta' },
      { id: 't3', name: 'Gamma' },
      { id: 't4', name: 'Delta' },
    ];
    const league = generateRoundRobinFixtures(teams);
    assert.equal(league.length, 6);
    assert.equal(new Set(league.map((f) => fixturePairKey(f.team_a_id, f.team_b_id))).size, 6);
    assert.equal(generateRoundRobinFixtures(teams, { doubleRoundRobin: true }).length, 12);
    const groups = generateGroupFixtures(teams, { groupsCount: 2 });
    assert.equal(groups.length, 2);
    assert.equal(groups[0].group_name, 'A');
    assert.equal(groups[1].group_name, 'B');
  });

  it('generates knockout fixtures and next round from completed winners', () => {
    const teams = Array.from({ length: 4 }, (_, i) => ({ id: `t${i + 1}`, name: `Team ${i + 1}` }));
    const semis = generateKnockoutFixturesFromTeams(teams);
    // Only definite fixtures are persisted; the TBD final is created once semis finish.
    assert.equal(semis.length, 2);
    assert.equal(semis.filter((f) => f.round_name.startsWith('Semi-Final')).length, 2);
    const next = generateNextKnockoutRound(
      [
        { round_name: 'Semi-Final 1', status: 'completed', winner_team_id: 't1', team_a_id: 't1', team_b_id: 't4' },
        { round_name: 'Semi-Final 2', status: 'completed', winner_team_id: 't2', team_a_id: 't2', team_b_id: 't3' },
      ],
      Object.fromEntries(teams.map((t) => [t.id, t]))
    );
    assert.equal(next.length, 1);
    assert.equal(next[0].round_name, 'Grand Final');
    assert.equal(next[0].team_a_id, 't1');
    assert.equal(next[0].team_b_id, 't2');
  });

  it('advances 16-team Group-A / Group-B knockout bracket R16 -> QF -> SF -> Grand Final', () => {
    const teams16 = Array.from({ length: 16 }, (_, i) => ({ id: `t${i + 1}`, name: `Team ${i + 1}` }));
    const byId = Object.fromEntries(teams16.map((t) => [t.id, t]));
    const r16 = generateKnockoutFixturesFromTeams(teams16);
    assert.equal(r16.length, 8);
    assert.equal(r16.filter((f) => f.group_name === 'A').length, 4);
    assert.equal(r16.filter((f) => f.group_name === 'B').length, 4);

    const r16Done = r16.map((f) => ({ ...f, status: 'completed', winner_team_id: f.team_a_id }));
    const qfs = generateNextKnockoutRound(r16Done, byId, { startNumber: 9 });
    assert.equal(qfs.length, 4);
    assert.equal(qfs[0].round_name, 'Group-A Quarter Final 1');
    assert.equal(qfs[1].round_name, 'Group-A Quarter Final 2');
    assert.equal(qfs[2].round_name, 'Group-B Quarter Final 1');
    assert.equal(qfs[3].round_name, 'Group-B Quarter Final 2');

    const qfsDone = qfs.map((f) => ({ ...f, status: 'completed', winner_team_id: f.team_a_id }));
    const sfs = generateNextKnockoutRound([...r16Done, ...qfsDone], byId, { startNumber: 13 });
    assert.equal(sfs.length, 2);
    assert.equal(sfs[0].round_name, 'Semi-Final 1');
    assert.equal(sfs[1].round_name, 'Semi-Final 2');
    assert.equal(sfs[0].team_a_id, qfsDone[0].winner_team_id);
    assert.equal(sfs[0].team_b_id, qfsDone[1].winner_team_id);
    assert.equal(sfs[1].team_a_id, qfsDone[2].winner_team_id);
    assert.equal(sfs[1].team_b_id, qfsDone[3].winner_team_id);

    const sfsDone = sfs.map((f) => ({ ...f, status: 'completed', winner_team_id: f.team_a_id }));
    const grandFinal = generateNextKnockoutRound([...r16Done, ...qfsDone, ...sfsDone], byId, { startNumber: 15 });
    assert.equal(grandFinal.length, 1);
    assert.equal(grandFinal[0].round_name, 'Grand Final');
  });

  it('validates fixture input for self-match, membership and duplicates', () => {
    assert.equal(validateFixtureInput({ teamAId: 'a', teamBId: 'a' }).valid, false);
    assert.equal(validateFixtureInput({ teamAId: '', teamBId: 'b' }).valid, false);
    assert.equal(validateFixtureInput({ teamAId: 'a', teamBId: 'c', allowedTeamIds: ['a', 'b'] }).valid, false);
    const pair = fixturePairKey('a', 'b');
    assert.equal(validateFixtureInput({ teamAId: 'a', teamBId: 'b', existingPairKeys: [pair] }).valid, false);
    assert.equal(validateFixtureInput({ teamAId: 'a', teamBId: 'b', allowedTeamIds: ['a', 'b'] }).valid, true);
  });

  it('computes structured series award shortlists with human issue guards', () => {
    const results = computeSeriesAwardShortlists([
      {
        playerId: 'p1',
        playerName: 'A Batter',
        matches: 3,
        innings: 3,
        runs: 150,
        ballsFaced: 100,
        highestScore: 70,
        fifties: 1,
        hundreds: 0,
        fours: 15,
        sixes: 6,
        wickets: 2,
        ballsBowled: 24,
        runsConceded: 30,
        catches: 2,
        runOuts: 0,
        stumpings: 0,
      },
      {
        playerId: 'p2',
        playerName: 'B Bowler',
        matches: 3,
        innings: 1,
        runs: 10,
        ballsFaced: 8,
        highestScore: 10,
        fifties: 0,
        hundreds: 0,
        fours: 1,
        sixes: 0,
        wickets: 8,
        ballsBowled: 60,
        runsConceded: 45,
        maidens: 1,
        catches: 1,
        runOuts: 0,
        stumpings: 0,
      },
    ]);
    const byCat = Object.fromEntries(results.map((r) => [r.category, r]));
    assert.equal(byCat.player_of_series.shortlist.length, 2);
    assert.equal(byCat.best_batter.shortlist[0].playerId, 'p1');
    assert.equal(byCat.best_bowler.shortlist[0].playerId, 'p2');
    assert.equal(byCat.player_of_series.shortlist[0].stats.runs >= 0, true);
    assert.equal(canIssueMatchAward('completed'), true);
    assert.equal(canIssueMatchAward('in_progress'), false);
    assert.equal(canIssueSeriesAward('completed'), true);
    assert.equal(canIssueSeriesAward('ongoing'), false);
    assert.equal(canIssueSeriesAward('ongoing', true), true);
  });
});
