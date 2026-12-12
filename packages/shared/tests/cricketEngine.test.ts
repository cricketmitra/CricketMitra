import {
  isDeliveryLegal,
  formatOvers,
  calculateCurrentRunRate,
  calculateRequiredRunRate,
  calculateNetRunRate,
  rankStandings,
  applyBallEvent,
} from '../src/scoring/cricketEngine.js';
import { MatchScoreSnapshot, BallEventInput, StandingsRow } from '../src/types/index.js';

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

console.log('--- Running Cricket Engine Unit Tests ---');

// Test 1: Delivery legality
assert(isDeliveryLegal('none') === true, 'Standard delivery must be legal');
assert(isDeliveryLegal('wide') === false, 'Wide must not be legal delivery');
assert(isDeliveryLegal('no_ball') === false, 'No ball must not be legal delivery');
assert(isDeliveryLegal('bye') === true, 'Bye must be legal delivery');
console.log('✓ Delivery legality tests passed');

// Test 2: Over formatting
assert(formatOvers(0) === '0.0', '0 balls -> 0.0');
assert(formatOvers(5) === '0.5', '5 balls -> 0.5');
assert(formatOvers(6) === '1.0', '6 balls -> 1.0');
assert(formatOvers(14) === '2.2', '14 balls -> 2.2');
console.log('✓ Over formatting tests passed');

// Test 3: Run Rate calculations
assert(calculateCurrentRunRate(60, 36) === 10.0, '60 runs in 6 overs = 10.0 CRR');
assert(calculateRequiredRunRate(30, 18) === 10.0, '30 needed in 3 overs = 10.0 RRR');
console.log('✓ Run rate calculation tests passed');

// Test 4: Net Run Rate calculation
// Team scored 150 in 20 overs (RR = 7.5), conceded 120 in 20 overs (RR = 6.0) -> NRR = +1.500
const nrr1 = calculateNetRunRate(150, 20.0, 120, 20.0);
assert(nrr1 === 1.5, `NRR should be 1.5, got ${nrr1}`);
console.log('✓ NRR calculation tests passed');

// Test 5: Standings ranking (Points first, then NRR)
const sampleStandings: StandingsRow[] = [
  {
    team_id: 'team-1',
    team_name: 'Mahagama Royals',
    team_short_name: 'MR',
    team_logo_url: null,
    played: 2,
    won: 1,
    lost: 1,
    tied: 0,
    no_result: 0,
    points: 2,
    runs_scored: 140,
    overs_faced: 20,
    runs_conceded: 130,
    overs_bowled: 20,
    net_run_rate: 0.5,
    rank: 0,
  },
  {
    team_id: 'team-2',
    team_name: 'Sarotiya Super Kings',
    team_short_name: 'SSK',
    team_logo_url: null,
    played: 2,
    won: 2,
    lost: 0,
    tied: 0,
    no_result: 0,
    points: 4,
    runs_scored: 180,
    overs_faced: 20,
    runs_conceded: 120,
    overs_bowled: 20,
    net_run_rate: 3.0,
    rank: 0,
  },
];
const ranked = rankStandings(sampleStandings);
assert(ranked[0].team_name === 'Sarotiya Super Kings', 'SSK should rank 1st with 4 points');
assert(ranked[0].rank === 1, 'Rank 1 must be set');
assert(ranked[1].rank === 2, 'Rank 2 must be set');
console.log('✓ Standings ranking tests passed');

// Test 6: Ball Event State Transition
const initialState: MatchScoreSnapshot = {
  match_id: 'match-1',
  current_innings: 1,
  batting_team_id: 'team-ssk',
  batting_team_name: 'Sarotiya Super Kings',
  bowling_team_id: 'team-mr',
  bowling_team_name: 'Mahagama Royals',
  total_runs: 0,
  total_wickets: 0,
  legal_balls: 0,
  overs_formatted: '0.0',
  max_overs: 10,
  current_run_rate: 0,
  current_striker: {
    player_id: 'p-1',
    player_name: 'Aman Kumar',
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    strike_rate: 0,
  },
  current_non_striker: {
    player_id: 'p-2',
    player_name: 'Rohit Sharma',
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    strike_rate: 0,
  },
  current_bowler: {
    player_id: 'b-1',
    player_name: 'Rahul Ansari',
    overs_formatted: '0.0',
    legal_balls: 0,
    maidens: 0,
    runs_conceded: 0,
    wickets: 0,
    economy: 0,
  },
  partnership: { runs: 0, balls: 0 },
  recent_balls: [],
  status: 'in_progress',
  last_updated: new Date().toISOString(),
};

// Delivery 1: 1 run off bat -> strike should rotate!
const ball1: BallEventInput = {
  id: 'evt-1',
  match_id: 'match-1',
  innings: 1,
  over_number: 0,
  ball_number_in_over: 1,
  bowler_id: 'b-1',
  striker_id: 'p-1',
  non_striker_id: 'p-2',
  runs_bat: 1,
  extra_type: 'none',
  extra_runs: 0,
  is_wicket: false,
  is_legal_delivery: true,
  timestamp: new Date().toISOString(),
  idempotency_key: 'idemp-1',
};

const res1 = applyBallEvent(initialState, ball1);
assert(res1.nextState.total_runs === 1, 'Total runs should be 1');
assert(res1.nextState.legal_balls === 1, 'Legal balls should be 1');
assert(res1.nextState.overs_formatted === '0.1', 'Overs should be 0.1');
// Rohit Sharma should now be striker due to strike rotation on odd run
assert(res1.nextState.current_striker.player_name === 'Rohit Sharma', 'Rohit should now be striker');
assert(res1.nextState.current_non_striker.player_name === 'Aman Kumar', 'Aman should now be non-striker');
assert(res1.nextState.current_non_striker.runs === 1, 'Aman scored 1 run');
console.log('✓ Ball event & strike rotation test passed');

// Delivery 2: Wide ball (+1 extra, illegal delivery, no strike change)
const ball2: BallEventInput = {
  id: 'evt-2',
  match_id: 'match-1',
  innings: 1,
  over_number: 0,
  ball_number_in_over: 1,
  bowler_id: 'b-1',
  striker_id: 'p-2',
  non_striker_id: 'p-1',
  runs_bat: 0,
  extra_type: 'wide',
  extra_runs: 0,
  is_wicket: false,
  is_legal_delivery: false,
  timestamp: new Date().toISOString(),
  idempotency_key: 'idemp-2',
};

const res2 = applyBallEvent(res1.nextState, ball2);
assert(res2.nextState.total_runs === 2, 'Total runs should be 2 after wide');
assert(res2.nextState.legal_balls === 1, 'Legal balls should remain 1');
assert(res2.nextState.overs_formatted === '0.1', 'Overs should remain 0.1');
console.log('✓ Wide delivery extra and ball counting test passed');

// Test 7: Extras must not double-count the automatic penalty run.
// `extra_runs` holds only the additional runs beyond the automatic +1 for
// wides/no-balls; a no-ball's bat runs live in `runs_bat`.
const baseEvent: BallEventInput = {
  id: 'evt-x',
  match_id: 'match-1',
  innings: 1,
  over_number: 0,
  ball_number_in_over: 2,
  bowler_id: 'b-1',
  striker_id: 'p-2',
  non_striker_id: 'p-1',
  runs_bat: 0,
  extra_type: 'none',
  extra_runs: 0,
  is_wicket: false,
  is_legal_delivery: true,
  timestamp: new Date().toISOString(),
  idempotency_key: 'idemp-x',
};

const noBallFour = applyBallEvent(res2.nextState, {
  ...baseEvent,
  runs_bat: 4,
  extra_type: 'no_ball',
  is_legal_delivery: false,
});
assert(noBallFour.nextState.total_runs === 7, 'No-ball + 4 off the bat should add 5 runs');
assert(noBallFour.nextState.legal_balls === 1, 'No-ball must not count as a legal ball');
assert(noBallFour.nextState.current_striker.balls === 1, 'Batter faces the no-ball');
assert(noBallFour.nextState.current_bowler.runs_conceded === 7, 'Bowler conceded 1 + 1 + 5 runs');

const wideFour = applyBallEvent(noBallFour.nextState, {
  ...baseEvent,
  extra_type: 'wide',
  extra_runs: 4,
  is_legal_delivery: false,
});
assert(wideFour.nextState.total_runs === 12, 'Wide + 4 additional runs should add 5 runs');
assert(wideFour.nextState.current_bowler.runs_conceded === 12, 'Wide + 4 all charged to bowler');

const byeTwo = applyBallEvent(wideFour.nextState, {
  ...baseEvent,
  extra_type: 'bye',
  extra_runs: 2,
});
assert(byeTwo.nextState.total_runs === 14, 'Byes add their own runs without a penalty');
assert(byeTwo.nextState.current_bowler.runs_conceded === 12, 'Byes are not charged to the bowler');
assert(byeTwo.nextState.legal_balls === 2, 'Byes count as legal balls');
console.log('✓ Extras (wide/no-ball/bye) run accounting test passed');

console.log('--- ALL SCORING ENGINE TESTS PASSED! ---');
