import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeRole, hasPermission, isAllowedLoginRole } from '../src/permissions';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../../..');

describe('Security contracts', () => {
  it('normalizes legacy roles and keeps permissions least-privilege', () => {
    assert.equal(normalizeRole('host'), 'organizer');
    assert.equal(normalizeRole('captain'), 'team_manager');
    assert.equal(normalizeRole('unknown'), 'spectator');
    assert.equal(hasPermission('organizer', 'manage_platform'), false);
    assert.equal(hasPermission('scorer', 'manage_fixtures'), false);
    assert.equal(hasPermission('admin', 'manage_platform'), true);
    assert.equal(isAllowedLoginRole('player'), true);
    assert.equal(isAllowedLoginRole('umpire'), false);
  });

  it('keeps public platform_settings RLS scoped to allowlisted public keys', () => {
    const migration = fs.readFileSync(
      path.join(repoRoot, 'supabase/migrations/20261217_security_and_integrity_hardening.sql'),
      'utf8'
    );
    assert.match(migration, /platform_settings/);
    assert.match(migration, /key IN \(/i);
    assert.match(migration, /otp_reset_/);
    assert.match(migration, /REVOKE/i);
  });

  it('does not contain hardcoded production credentials in web auth source', () => {
    const authSource = fs.readFileSync(path.join(repoRoot, 'apps/web/src/lib/authService.ts'), 'utf8');
    assert.doesNotMatch(authSource, /Badsh@h|Organizer@2026|Scorer@2026|Player@2026|Umpire@2026/);
  });
});
