import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDlsTarget,
  createSuperOverConfig,
  generateKnockoutFixtures,
  hashPasswordSha256,
  verifyPasswordHash,
} from '../src/index';

describe('Tournament Utils & Password Security', () => {
  it('keeps unverified DLS heuristic disabled and reports it clearly', () => {
    const res = calculateDlsTarget({
      firstInningsRuns: 160,
      scheduledOvers: 20,
      revisedOvers: 10,
      wicketsLost: 0,
    });
    assert.equal(res.supported, false);
    assert.equal(res.revisedTarget, 0);
    assert.equal(res.parScore, 0);
    assert.match(res.summary, /disabled/i);
  });

  it('creates Super Over configuration', () => {
    const so = createSuperOverConfig('Sarotiya XI', 'Mahagama Royals');
    assert.equal(so.overs, 1);
    assert.equal(so.maxWickets, 2);
  });

  it('generates Semi-Finals and Final from standings sorted by points and NRR', () => {
    const fixtures = generateKnockoutFixtures([
      { team_name: 'Team D', points: 4, net_run_rate: 0.2 },
      { team_name: 'Team A', points: 8, net_run_rate: 1.5 },
      { team_name: 'Team C', points: 6, net_run_rate: -0.1 },
      { team_name: 'Team B', points: 8, net_run_rate: 0.8 },
    ]);
    assert.equal(fixtures.length, 3);
    assert.equal(fixtures[0].round_name, 'Semi-Final 1');
    assert.equal(fixtures[0].team_a_name, 'Team A');
    assert.equal(fixtures[0].team_b_name, 'Team D');
    assert.equal(fixtures[1].team_a_name, 'Team B');
    assert.equal(fixtures[1].team_b_name, 'Team C');
  });

  it('generates the complete knockout bracket for eight teams', () => {
    const fixtures = generateKnockoutFixtures(
      Array.from({ length: 8 }, (_, i) => ({
        team_id: `t${i}`,
        team_name: `Team ${i + 1}`,
        points: 10 - i,
        net_run_rate: 1 - i / 10,
      }))
    );
    assert.equal(fixtures.length, 7);
    assert.equal(fixtures.filter((f) => f.round_name === 'Quarter-Final').length, 4);
    assert.equal(fixtures.filter((f) => f.round_name.startsWith('Semi-Final')).length, 2);
    assert.equal(fixtures.filter((f) => f.round_name === 'Grand Final').length, 1);
  });

  it('hashes new passwords with salted PBKDF2 and rejects plaintext storage', async () => {
    const hashedA = await hashPasswordSha256('Secret@2026');
    const hashedB = await hashPasswordSha256('Secret@2026');
    assert.ok(hashedA.startsWith('pbkdf2-sha256$'));
    assert.notEqual(hashedA, hashedB);
    assert.equal(await verifyPasswordHash('Secret@2026', hashedA), true);
    assert.equal(await verifyPasswordHash('WrongPass', hashedA), false);
    assert.equal(await verifyPasswordHash('LegacyPass', 'LegacyPass'), false);
    const legacy = `sha256:${'0'.repeat(64)}`;
    assert.equal(await verifyPasswordHash('anything', legacy), false);
  });
});
