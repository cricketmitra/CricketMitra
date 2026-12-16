import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeRole,
  hasPermission,
  canAccessSection,
  canAccessAppSection,
  canPerformAction,
  getRoleSections,
  DESIGN_COLORS,
  SEMANTIC_THEME,
  NOTIFICATION_JOB_STATUSES,
} from '../src/index';

describe('Shared Permissions & Design Tokens', () => {
  it('normalizes legacy and canonical role aliases consistently', () => {
    assert.equal(normalizeRole('host'), 'organizer');
    assert.equal(normalizeRole('organizer'), 'organizer');
    assert.equal(normalizeRole('captain'), 'team_manager');
    assert.equal(normalizeRole('team_manager'), 'team_manager');
    assert.equal(normalizeRole('scorer'), 'scorer');
    assert.equal(normalizeRole('admin'), 'admin');
    assert.equal(normalizeRole(null), 'spectator');
  });

  it('enforces strict role isolation on permissions and dashboard sections', () => {
    assert.equal(hasPermission('admin', 'manage_platform'), true);
    assert.equal(hasPermission('host', 'manage_platform'), false);
    assert.equal(hasPermission('host', 'approve_tournaments'), false);
    assert.equal(hasPermission('host', 'approve_team_registrations'), true);
    assert.equal(hasPermission('host', 'assign_scorers'), true);
    assert.equal(hasPermission('scorer', 'score_assigned_matches'), true);
    assert.equal(hasPermission('scorer', 'host_tournament'), false);
    assert.equal(hasPermission('captain', 'manage_own_squad'), true);
    assert.equal(hasPermission('spectator', 'edit_own_profile'), false);

    assert.equal(canAccessSection('host', 'audit'), false);
    assert.equal(canAccessSection('host', 'branding'), false);
    assert.equal(canAccessSection('host', 'registrations'), true);
    assert.equal(canAccessSection('captain', 'tournaments'), false);
    assert.equal(canAccessSection('captain', 'captain_team'), true);
    assert.equal(canAccessSection('scorer', 'scorer'), true);
  });

  it('exposes exact role-scoped navigation sections', () => {
    assert.deepEqual(getRoleSections('admin'), [
      'overview', 'tournaments', 'matches', 'organizers', 'users', 'teams', 'players',
      'registrations', 'finance', 'reports', 'alerts', 'audit', 'settings',
    ]);
    assert.ok(canAccessAppSection('organizer', 'fixtures'));
    assert.equal(canAccessAppSection('organizer', 'audit'), false);
    assert.ok(canAccessAppSection('scorer', 'assigned'));
    assert.ok(canAccessAppSection('scorer', 'ball_log'));
    assert.equal(canAccessAppSection('scorer', 'settings'), false);
    assert.ok(canAccessAppSection('captain', 'my_team'));
    assert.ok(canAccessAppSection('captain', 'alerts'));
    assert.equal(canAccessAppSection('captain', 'fixtures'), true);
    assert.equal(canAccessAppSection('spectator', 'home'), true);
    assert.equal(canAccessAppSection('spectator', 'settings'), false);
  });

  it('enforces ownership and explicit scorer assignment', () => {
    assert.equal(
      canPerformAction('scorer', 'score_ball', { actorId: 's1', assignedScorerId: 's1' }),
      true
    );
    assert.equal(
      canPerformAction('scorer', 'score_ball', { actorId: 's1', assignedScorerId: 's2' }),
      false
    );
    assert.equal(
      canPerformAction('scorer', 'score_ball', { actorId: 's1', assignedScorerId: null }),
      false
    );
    assert.equal(
      canPerformAction('scorer', 'record_toss', { actorId: 's1', assignedScorerId: 's1' }),
      true
    );
    assert.equal(
      canPerformAction('organizer', 'manage_tournament', { actorId: 'o1', resourceOwnerId: 'o1' }),
      true
    );
    assert.equal(
      canPerformAction('organizer', 'manage_tournament', { actorId: 'o1', resourceOwnerId: 'o2' }),
      false
    );
    assert.equal(
      canPerformAction('organizer', 'score_ball', { actorId: 'o1', assignedScorerId: 'o1' }),
      false
    );
    assert.equal(
      canPerformAction('team_manager', 'manage_squad', {
        actorId: 'c1',
        resourceTeamId: 't1',
        actorTeamIds: ['t1'],
      }),
      true
    );
    assert.equal(
      canPerformAction('team_manager', 'manage_squad', {
        actorId: 'c1',
        resourceTeamId: 't2',
        actorTeamIds: ['t1'],
      }),
      false
    );
    assert.equal(canPerformAction('admin', 'publish_result'), true);
  });

  it('exposes CricketMitra brand and semantic theme tokens', () => {
    assert.equal(DESIGN_COLORS.deepEmerald, '#102D24');
    assert.equal(DESIGN_COLORS.actionGreen, '#16A36A');
    assert.equal(DESIGN_COLORS.gold, '#F4B942');
    assert.equal(DESIGN_COLORS.lightBg, '#F4F7F5');
    assert.ok(SEMANTIC_THEME.light.surface);
    assert.ok(SEMANTIC_THEME.dark.surface);
    assert.ok(NOTIFICATION_JOB_STATUSES.includes('retrying'));
    assert.ok(NOTIFICATION_JOB_STATUSES.includes('queued'));
  });
});
