import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeRole,
  hasPermission,
  canAccessSection,
  DESIGN_COLORS,
} from '../src/index';

describe('Shared Permissions & Design Tokens', () => {
  it('normalizes legacy and canonical role aliases consistently', () => {
    assert.equal(normalizeRole('host'), 'organizer');
    assert.equal(normalizeRole('organizer'), 'organizer');
    assert.equal(normalizeRole('captain'), 'team_manager');
    assert.equal(normalizeRole('team_manager'), 'team_manager');
    assert.equal(normalizeRole('umpire'), 'scorer');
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

  it('exposes CricketMitra brand design tokens', () => {
    assert.equal(DESIGN_COLORS.deepEmerald, '#102D24');
    assert.equal(DESIGN_COLORS.actionGreen, '#16A36A');
    assert.equal(DESIGN_COLORS.gold, '#F4B942');
    assert.equal(DESIGN_COLORS.lightBg, '#F4F7F5');
  });
});
