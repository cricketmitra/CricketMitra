import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { canManageTournament, ownedTournamentQueryFilter } from '../src/lib/tournamentOwnership';
import type { ServerSession } from '../src/lib/serverSession';

const root = process.cwd();
const read = (rel: string) => readFileSync(join(root, rel), 'utf8');

const cfg = { url: 'https://example.supabase.co', key: 'service-test-key' };
const session = (sub: string, role = 'organizer'): ServerSession =>
  ({ sub, role, username: `${role}@example.com`, name: role, phone: '', exp: Date.now() + 3600_000 }) as unknown as ServerSession;

describe('Tournament ownership resolution', () => {
  it('lets admins manage every tournament without trusting client role text', async () => {
    assert.equal(await canManageTournament(cfg, session('admin-id', 'admin'), 't-1'), true);
  });

  it('allows an organizer only when owner_account_id matches the authenticated account', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/rest/v1/tournaments?')) {
        return new Response(
          JSON.stringify([
            { id: 't-1', owner_account_id: 'acct-a', organizer_id: 'profile-a' },
          ]),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      if (url.includes('/rest/v1/organizer_profiles?')) {
        const rows = url.includes('managed_account_id=eq.acct-a')
          ? [{ id: 'profile-a', managed_account_id: 'acct-a' }]
          : [];
        return new Response(JSON.stringify(rows), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    }) as typeof fetch;
    try {
      assert.equal(await canManageTournament(cfg, session('acct-a'), 't-1'), true);
      assert.equal(await canManageTournament(cfg, session('acct-b'), 't-1'), false);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('scopes organizer tournament list queries to owned accounts/profiles', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/rest/v1/organizer_profiles?managed_account_id=eq.acct-a')) {
        return new Response(JSON.stringify([{ id: 'profile-a', managed_account_id: 'acct-a' }]), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response(JSON.stringify([]), { status: 200 });
    }) as typeof fetch;
    try {
      const filter = await ownedTournamentQueryFilter(cfg, session('acct-a'));
      assert.match(filter, /owner_account_id\.eq\.acct-a/);
      assert.match(filter, /organizer_id\.eq\.profile-a/);
      assert.equal(await ownedTournamentQueryFilter(cfg, session('admin-id', 'admin')), '');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe('Public website Light Mode only contract', () => {
  it('has no theme toggle or OS dark-mode handling in the public web app', () => {
    assert.equal(existsSync(join(root, 'src/components/ThemeToggle.tsx')), false);
    const layout = read('src/app/layout.tsx');
    const theme = read('src/lib/themeContext.tsx');
    const navbar = read('src/components/Navbar.tsx');
    const css = read('src/styles/globals.css');
    assert.doesNotMatch(layout, /themeBootScript|prefers-color-scheme/);
    assert.match(layout, /data-theme="light"/);
    assert.doesNotMatch(theme, /prefers-color-scheme|setModeState|resolvedTheme: 'dark'/);
    assert.doesNotMatch(navbar, /ThemeToggle/);
    assert.doesNotMatch(css, /data-theme=['"]dark['"]|prefers-color-scheme/);
    assert.match(css, /color-scheme:\s*light/);
  });
});

describe('Ownership repair migration contract', () => {
  it('contains forward-only ownership, review flag, lifecycle and RLS changes', () => {
    const sql = read(
      '../../supabase/migrations/20261219_organizer_ownership_and_player_lifecycle.sql'
    );
    assert.match(sql, /ADD COLUMN IF NOT EXISTS owner_account_id/);
    assert.match(sql, /ADD COLUMN IF NOT EXISTS owner_review_required/);
    assert.match(sql, /ADD COLUMN IF NOT EXISTS managed_account_id/);
    assert.match(sql, /TOURNAMENT_OWNERSHIP_REVIEW_REQUIRED/);
    assert.match(sql, /ADD COLUMN IF NOT EXISTS merged_into_player_id/);
    assert.match(sql, /CREATE POLICY "Organizers can update their own tournaments"/);
    assert.doesNotMatch(sql, /DROP TABLE|TRUNCATE|DELETE FROM public\.tournaments/i);
  });
});
