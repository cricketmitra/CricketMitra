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
  it('computes rain-revised DLS target accurately', () => {
    const res = calculateDlsTarget({
      firstInningsRuns: 160,
      scheduledOvers: 20,
      revisedOvers: 10,
      wicketsLost: 0,
    });
    assert.equal(res.parScore, 80);
    assert.equal(res.revisedTarget, 81);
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

  it('hashes and verifies passwords with SHA-256 while preserving legacy check', async () => {
    const hashed = await hashPasswordSha256('Secret@2026');
    assert.ok(hashed.startsWith('sha256:'));
    assert.equal(hashed.length, 71);
    assert.equal(await verifyPasswordHash('Secret@2026', hashed), true);
    assert.equal(await verifyPasswordHash('WrongPass', hashed), false);
    assert.equal(await verifyPasswordHash('LegacyPass', 'LegacyPass'), true);
  });
});
