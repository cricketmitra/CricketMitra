import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sanitizePublicRegistration } from '../src/lib/serverPublicData';
import {
  canTransitionTournamentStatus,
  canIssueMatchAward,
  canIssueSeriesAward,
  deriveTossOutcome,
  validateFixtureInput,
  generateRoundRobinFixtures,
  generateGroupFixtures,
  generateKnockoutFixturesFromTeams,
  generateNextKnockoutRound,
  computeSeriesAwardShortlists,
} from '../src/shared/scoring/workflowEngine';

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), 'utf8');

describe('Public registration sanitizer', () => {
  it('drops private contact, payment and unexpected fields', () => {
    const clean = sanitizePublicRegistration({
      id: 'reg-1',
      tournament_id: 't-1',
      team_name: 'Royal XI',
      captain_name: 'Private Captain',
      captain_phone: '+91 9999999999',
      utr_number: 'UTR-SECRET',
      amount_paid: 500,
      payment_status: 'paid',
      logo_url: null,
      created_at: '2026-12-01T00:00:00Z',
      squad: [
        { name: 'Ravi', role: 'Batter', phone: '99999', locality: 'Secret' },
        { player_name: 'Aman', playing_role: 'Bowler', mobile: '88888' },
        { name: '', role: 'Batter' },
        null,
      ],
    });
    assert.ok(clean);
    const serialized = JSON.stringify(clean);
    assert.ok(!serialized.includes('99999'));
    assert.ok(!serialized.includes('88888'));
    assert.ok(!serialized.includes('UTR-SECRET'));
    assert.ok(!serialized.includes('Private Captain'));
    assert.ok(!('captain_phone' in (clean as any)));
    assert.deepEqual(clean?.squad, [
      { name: 'Ravi', role: 'Batter' },
      { name: 'Aman', role: 'Bowler' },
    ]);
  });

  it('rejects empty/invalid rows', () => {
    assert.equal(sanitizePublicRegistration(null), null);
    assert.equal(sanitizePublicRegistration('x'), null);
  });
});

describe('Workflow engine rules', () => {
  it('derives batting and bowling teams from a physical toss outcome', () => {
    const bat = deriveTossOutcome({
      teamAId: 'a',
      teamBId: 'b',
      tossWinnerTeamId: 'a',
      decision: 'bat',
    });
    assert.equal(bat.valid, true);
    assert.equal(bat.battingTeamId, 'a');
    assert.equal(bat.bowlingTeamId, 'b');
    assert.equal(
      deriveTossOutcome({ teamAId: 'a', teamBId: 'b', tossWinnerTeamId: 'c', decision: 'bat' }).valid,
      false
    );
  });

  it('guards tournament lifecycle transitions by role', () => {
    assert.equal(canTransitionTournamentStatus('draft', 'published', 'organizer'), false);
    assert.equal(canTransitionTournamentStatus('draft', 'registration_open', 'organizer'), false);
    assert.equal(canTransitionTournamentStatus('draft', 'published', 'admin'), true);
    assert.equal(canTransitionTournamentStatus('draft', 'completed', 'organizer'), false);
    assert.equal(canTransitionTournamentStatus('completed', 'draft', 'admin'), false);
    assert.equal(canTransitionTournamentStatus('draft', 'published', 'player'), false);
  });

  it('validates fixtures: no self-match, no duplicates', () => {
    assert.equal(validateFixtureInput({ teamAId: 'a', teamBId: 'a' }).valid, false);
    assert.equal(validateFixtureInput({ teamAId: '', teamBId: 'b' }).valid, false);
    const first = validateFixtureInput({ teamAId: 'a', teamBId: 'b' });
    assert.equal(first.valid, true);
    assert.equal(
      validateFixtureInput({ teamAId: 'b', teamBId: 'a', existingPairKeys: [first.pairKey!] }).valid,
      false
    );
  });

  it('generates round-robin, grouped and knockout fixtures without duplicates', () => {
    const teams = [
      { id: 'a', name: 'Alpha' },
      { id: 'b', name: 'Bravo' },
      { id: 'c', name: 'Charlie' },
      { id: 'd', name: 'Delta' },
    ];
    const league = generateRoundRobinFixtures(teams);
    assert.equal(league.length, 6);
    const pairs = new Set(league.map((f) => [f.team_a_id, f.team_b_id].sort().join('-')));
    assert.equal(pairs.size, 6);

    const grouped = generateGroupFixtures(teams, { groupsCount: 2 });
    assert.equal(grouped.length, 2);

    const knockout = generateKnockoutFixturesFromTeams(teams);
    assert.equal(knockout.length, 2);
    const next = generateNextKnockoutRound(
      [
        { round_name: 'Semi-Final 1', status: 'completed', winner_team_id: 'a', team_a_id: 'a', team_b_id: 'c' },
        { round_name: 'Semi-Final 2', status: 'completed', winner_team_id: 'b', team_a_id: 'b', team_b_id: 'd' },
      ],
      {
        a: { id: 'a', name: 'Alpha' },
        b: { id: 'b', name: 'Bravo' },
        c: { id: 'c', name: 'Charlie' },
        d: { id: 'd', name: 'Delta' },
      }
    );
    assert.equal(next.length, 1);
    assert.equal(next[0].team_a_id, 'a');
    assert.equal(next[0].team_b_id, 'b');
  });

  it('guards award confirmation to completed matches/tournaments and ranks shortlists', () => {
    assert.equal(canIssueMatchAward('completed'), true);
    assert.equal(canIssueMatchAward('in_progress'), false);
    assert.equal(canIssueSeriesAward('completed'), true);
    assert.equal(canIssueSeriesAward('ongoing'), false);

    const categories = computeSeriesAwardShortlists([
      {
        playerId: 'p1',
        playerName: 'Striker',
        teamId: 't1',
        teamName: 'Alpha',
        matches: 3,
        innings: 3,
        runs: 150,
        ballsFaced: 100,
        highestScore: 70,
        fifties: 1,
        hundreds: 0,
        fours: 12,
        sixes: 8,
        wickets: 1,
        ballsBowled: 12,
        runsConceded: 15,
        maidens: 0,
        catches: 2,
        runOuts: 0,
        stumpings: 0,
        playerOfMatch: 1,
      },
      {
        playerId: 'p2',
        playerName: 'Spearhead',
        teamId: 't1',
        teamName: 'Alpha',
        matches: 3,
        innings: 3,
        runs: 20,
        ballsFaced: 25,
        highestScore: 12,
        fifties: 0,
        hundreds: 0,
        fours: 2,
        sixes: 0,
        wickets: 9,
        ballsBowled: 72,
        runsConceded: 48,
        maidens: 1,
        catches: 1,
        runOuts: 0,
        stumpings: 0,
        playerOfMatch: 1,
      },
    ]);
    assert.ok(categories.length > 0);
    const bestBatter = categories.find((c) => c.category === 'best_batter');
    assert.equal(bestBatter?.shortlist[0]?.playerId, 'p1');
    const bestBowler = categories.find((c) => c.category === 'best_bowler');
    assert.equal(bestBowler?.shortlist[0]?.playerId, 'p2');
  });
});

describe('Workflow integrity migration and API contracts', () => {
  it('migration hardens awards, privacy grants, realtime and idempotency', () => {
    const sql = read('../../supabase/migrations/20261220_workflow_integrity_and_privacy.sql');
    assert.match(sql, /CREATE TABLE IF NOT EXISTS public\.awards/);
    assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
    assert.match(sql, /idx_awards_one_confirmed_match/);
    assert.match(sql, /idx_awards_one_confirmed_series/);
    assert.match(sql, /UNIQUE \(match_id, idempotency_key\)/);
    assert.match(sql, /ALTER COLUMN bowler_id DROP NOT NULL/);
    assert.match(sql, /REVOKE SELECT ON public\.players FROM anon, authenticated/);
    assert.doesNotMatch(
      /GRANT SELECT \(([^)]*)\) ON public\.players/.exec(sql)?.[1] || '',
      /\b(phone|user_id|created_by_account_id)\b/
    );
    assert.doesNotMatch(
      /GRANT SELECT \(([^)]*)\) ON public\.teams/.exec(sql)?.[1] || '',
      /\b(contact_phone|created_by_account_id)\b/
    );
    assert.match(sql, /ALTER PUBLICATION supabase_realtime ADD TABLE/);
    assert.doesNotMatch(sql, /DROP TABLE/i);
  });

  it('shared workflow engine copies stay in parity', () => {
    const rootCopy = read('../../packages/shared/src/scoring/workflowEngine.ts');
    const webCopy = read('src/shared/scoring/workflowEngine.ts');
    assert.equal(rootCopy, webCopy);
  });

  it('scoring API enforces server-side validation and structured awards', () => {
    const route = read('src/app/api/scoring/route.ts');
    assert.match(route, /deriveTossOutcome/);
    assert.match(route, /EXTRA_TYPES\.has/);
    assert.match(route, /DISMISSAL_TYPES\.has/);
    assert.match(route, /action === 'save_playing_xi'/);
    assert.match(route, /action === 'nominate_motm'/);
    assert.match(route, /action === 'confirm_motm'/);
    assert.match(route, /action === 'confirm_series_award'/);
    assert.match(route, /canIssueMatchAward\(match\.status\)/);
    assert.match(route, /canIssueSeriesAward\(tournament\.status\)/);
    assert.match(route, /resultType === 'tie'/);
  });

  it('entity API uses valid match columns and server fixture generation', () => {
    const route = read('src/app/api/entities/manage/route.ts');
    assert.doesNotMatch(route, /'team_a_name'/);
    assert.doesNotMatch(route, /'match_time'/);
    assert.match(route, /action === 'generate_fixtures'/);
    assert.match(route, /generateRoundRobinFixtures/);
    assert.match(route, /validateScorerAssignment/);
  });

  it('atomic match completion RPC and pre-match overlay toss stay intact', () => {
    const mig = read('../../supabase/migrations/20261221_atomic_match_completion.sql');
    assert.match(mig, /complete_match_with_standings_atomic/);
    assert.match(mig, /FOR UPDATE/);
    assert.match(mig, /SET search_path = public, pg_temp/);
    assert.match(mig, /REVOKE ALL ON FUNCTION[\s\S]*FROM PUBLIC, anon, authenticated/);
    const scoringRoute = read('src/app/api/scoring/route.ts');
    assert.match(scoringRoute, /complete_match_with_standings_atomic/);
    const overlay = read('src/components/BroadcastOverlayTicker.tsx');
    assert.match(overlay, /showPreMatchToss/);
    assert.match(overlay, /toss_winner_team_id/);
  });
});
