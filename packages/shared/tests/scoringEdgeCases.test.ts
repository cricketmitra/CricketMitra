import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { applyBallEvent, startSecondInnings, isDeliveryLegal, formatOvers } from '../src/scoring/cricketEngine';
import type { BallEventInput, MatchScoreSnapshot } from '../src/types';

function baseState(overrides: Partial<MatchScoreSnapshot> = {}): MatchScoreSnapshot {
  return {
    match_id: 'm1',
    current_innings: 1,
    batting_team_id: 'a',
    batting_team_name: 'Team A',
    bowling_team_id: 'b',
    bowling_team_name: 'Team B',
    total_runs: 0,
    total_wickets: 0,
    legal_balls: 0,
    overs_formatted: '0.0',
    max_overs: 1,
    current_run_rate: 0,
    current_striker: { player_id: 's1', player_name: 'Striker', runs: 0, balls: 0, fours: 0, sixes: 0, strike_rate: 0 },
    current_non_striker: { player_id: 's2', player_name: 'NonStriker', runs: 0, balls: 0, fours: 0, sixes: 0, strike_rate: 0 },
    current_bowler: { player_id: 'b1', player_name: 'Bowler', overs_formatted: '0.0', legal_balls: 0, maidens: 0, runs_conceded: 0, wickets: 0, economy: 0 },
    partnership: { runs: 0, balls: 0 },
    recent_balls: [],
    is_free_hit: false,
    current_over_runs: 0,
    status: 'in_progress',
    last_updated: new Date(0).toISOString(),
    ...overrides,
  };
}

function event(partial: Partial<BallEventInput>): BallEventInput {
  return {
    id: 'e1',
    match_id: 'm1',
    innings: 1,
    over_number: 0,
    ball_number_in_over: 1,
    bowler_id: 'b1',
    striker_id: 's1',
    non_striker_id: 's2',
    runs_bat: 0,
    extra_type: 'none',
    extra_runs: 0,
    is_wicket: false,
    is_legal_delivery: true,
    timestamp: new Date(0).toISOString(),
    idempotency_key: 'idem-1',
    ...partial,
  };
}

describe('Cricket engine edge cases', () => {
  it('counts legal deliveries and formats overs', () => {
    assert.equal(isDeliveryLegal('none'), true);
    assert.equal(isDeliveryLegal('bye'), true);
    assert.equal(isDeliveryLegal('wide'), false);
    assert.equal(isDeliveryLegal('no_ball'), false);
    assert.equal(formatOvers(13), '2.1');
  });

  it('activates free hit on a no-ball and protects the batter on the next delivery', () => {
    const nb = applyBallEvent(baseState(), event({ extra_type: 'no_ball', runs_bat: 1, extra_runs: 0 }));
    assert.equal(nb.nextState.total_runs, 2);
    assert.equal(nb.nextState.legal_balls, 0);
    assert.equal(nb.nextState.current_non_striker.runs, 1);
    assert.equal(nb.nextState.current_striker.player_id, 's2');
    assert.equal(nb.nextState.is_free_hit, true);

    const wicket = applyBallEvent(nb.nextState, event({ is_wicket: true, dismissal_type: 'bowled' }));
    assert.equal(wicket.nextState.total_wickets, 0);
    assert.equal(wicket.nextState.current_bowler.wickets, 0);
    assert.equal(wicket.nextState.is_free_hit, false);
    assert.match(wicket.commentary, /Not out on Free Hit/i);
  });

  it('allows a run out on a free hit and charges the wicket to the team, not the bowler', () => {
    const state = baseState({ is_free_hit: true });
    const res = applyBallEvent(state, event({ is_wicket: true, dismissal_type: 'run_out' }));
    assert.equal(res.nextState.total_wickets, 1);
    assert.equal(res.nextState.current_bowler.wickets, 0);
  });

  it('keeps free hit active if the next delivery is a wide', () => {
    const nb = applyBallEvent(baseState(), event({ extra_type: 'no_ball' }));
    const wide = applyBallEvent(nb.nextState, event({ extra_type: 'wide', extra_runs: 0 }));
    assert.equal(wide.nextState.is_free_hit, true);
    assert.equal(wide.nextState.total_runs, 2);
  });

  it('tracks maiden overs and resets over runs', () => {
    let state = baseState();
    for (let i = 0; i < 6; i++) {
      const res = applyBallEvent(state, event({ id: `e${i}`, idempotency_key: `idem-${i}` }));
      state = res.nextState;
      assert.equal(res.isOverComplete, i === 5);
    }
    assert.equal(state.current_bowler.maidens, 1);
    assert.equal(state.current_over_runs, 0);
    assert.equal(state.overs_formatted, '1.0');
  });

  it('does not count retired hurt as a wicket or legal delivery', () => {
    const res = applyBallEvent(baseState(), event({ is_wicket: true, dismissal_type: 'retired_hurt' }));
    assert.equal(res.nextState.total_wickets, 0);
    assert.equal(res.nextState.legal_balls, 0);
    assert.match(res.commentary, /Retired hurt/i);
  });

  it('computes chase win by wickets correctly and second-innings target', () => {
    const first = applyBallEvent(baseState(), event({ runs_bat: 6 }));
    const second = startSecondInnings(first.nextState, { player_id: 'c1', player_name: 'Chaser 1' }, { player_id: 'c2', player_name: 'Chaser 2' }, { player_id: 'b2', player_name: 'Bowler 2' });
    assert.equal(second.target_runs, 7);
    assert.equal(second.current_innings, 2);

    let state = second;
    // 4 runs then 3 runs — 7 target reached with 10 wickets in hand.
    state = applyBallEvent(state, event({ id: 'c1', idempotency_key: 'c1', runs_bat: 4, innings: 2 })).nextState;
    const win = applyBallEvent(state, event({ id: 'c2', idempotency_key: 'c2', runs_bat: 3, innings: 2 }));
    assert.equal(win.isMatchComplete, true);
    assert.equal(win.winMessage, 'Team B won by 10 wickets');
  });

  it('handles a tied chase when the final legal ball is bowled', () => {
    const state = baseState({
      current_innings: 2,
      target_runs: 6,
      runs_needed: 6,
      balls_remaining: 1,
      legal_balls: 5,
      max_overs: 1,
      total_runs: 5,
    });
    const res = applyBallEvent(state, event({ runs_bat: 0 }));
    assert.equal(res.isMatchComplete, true);
    assert.equal(res.winMessage, 'Match Tied!');
  });
});
