import { adminHeaders, getSupabaseAdminConfig } from './apiAuth';
import type { ServerSession } from './serverSession';

/**
 * Tournament ownership resolution for the Android app's managed accounts.
 *
 * The Flutter app authenticates organizer_managed_accounts rows (session.sub),
 * while tournaments.organizer_id references organizer_profiles(id) for legacy /
 * public joins. `tournaments.owner_account_id` is the canonical account owner.
 * Every privileged mutation resolves ownership server-side; missing evidence
 * fails closed and is flagged for admin review rather than guessed.
 */

export type OwnershipConfig = { url: string; key: string };

export interface ResolvedOwner {
  accountId: string;
  profileId: string;
}

interface ManagedAccountRow {
  id: string;
  role?: string;
  username?: string | null;
  name?: string | null;
  phone?: string | null;
  status?: string | null;
  archived_at?: string | null;
}

async function readJson<T>(res: Response): Promise<T | null> {
  try {
    const data = await res.json();
    return Array.isArray(data) ? ((data[0] as T) ?? null) : ((data as T) ?? null);
  } catch {
    return null;
  }
}

export function getOwnershipConfig(): OwnershipConfig | null {
  return getSupabaseAdminConfig();
}

export async function fetchManagedAccount(
  cfg: OwnershipConfig,
  accountId: string
): Promise<ManagedAccountRow | null> {
  if (!accountId) return null;
  const res = await fetch(
    `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(
      accountId
    )}&select=id,role,username,name,phone,status,archived_at&limit=1`,
    { headers: adminHeaders(cfg), cache: 'no-store' }
  );
  if (!res.ok) return null;
  return readJson<ManagedAccountRow>(res);
}

async function fetchProfile(
  cfg: OwnershipConfig,
  filter: string
): Promise<{ id: string; managed_account_id?: string | null } | null> {
  const res = await fetch(
    `${cfg.url}/rest/v1/organizer_profiles?${filter}&select=id,managed_account_id&limit=1`,
    { headers: adminHeaders(cfg), cache: 'no-store' }
  );
  if (!res.ok) return null;
  const rows = await res.json();
  return Array.isArray(rows) && rows[0]?.id ? rows[0] : null;
}

/**
 * Returns the organizer_profiles.id linked to a managed account. When
 * `createIfMissing` is true (owner creating a tournament), a profile is
 * provisioned for that authenticated account and linked back to it.
 */
export async function resolveAccountOrganizerProfile(
  cfg: OwnershipConfig,
  account: ManagedAccountRow,
  createIfMissing: boolean
): Promise<string | null> {
  const existing = await fetchProfile(
    cfg,
    `managed_account_id=eq.${encodeURIComponent(account.id)}`
  );
  if (existing?.id) return existing.id;
  if (!createIfMissing) return null;

  const organizationName = String(
    account.name || account.username || 'CricketMitra Organizer'
  ).trim();
  const contactPhone = String(account.phone || '0000000000').trim() || '0000000000';
  const username = String(account.username || '').trim();
  const contactEmail = username.includes('@') ? username : null;

  const createRes = await fetch(`${cfg.url}/rest/v1/organizer_profiles`, {
    method: 'POST',
    headers: adminHeaders(cfg, {
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    }),
    body: JSON.stringify({
      user_id: null,
      managed_account_id: account.id,
      organization_name: organizationName.slice(0, 150),
      contact_phone: contactPhone.slice(0, 20),
      contact_email: contactEmail,
      is_verified: true,
    }),
  });
  if (!createRes.ok) {
    // Concurrent create may have just inserted the profile; re-read safely.
    const raced = await fetchProfile(
      cfg,
      `managed_account_id=eq.${encodeURIComponent(account.id)}`
    );
    return raced?.id || null;
  }
  const created = await readJson<{ id?: string }>(createRes);
  const profileId = created?.id ? String(created.id) : '';
  return profileId || null;
}

/**
 * Resolves the owner for a newly created tournament. Organizers always own what
 * they create; admins may explicitly choose an owner account, otherwise the
 * admin account itself becomes the accountable owner.
 */
export async function resolveOwnerForCreate(
  cfg: OwnershipConfig,
  session: ServerSession,
  requestedAccountId?: string | null
): Promise<ResolvedOwner | null> {
  const canonicalRole = String(session.role || '').toLowerCase();
  const accountId =
    canonicalRole === 'admin' && requestedAccountId
      ? String(requestedAccountId).trim()
      : String(session.sub);
  if (!accountId) return null;
  const account = await fetchManagedAccount(cfg, accountId);
  if (!account) return null;
  if (account.archived_at || String(account.status || 'active') !== 'active') return null;
  const profileId = await resolveAccountOrganizerProfile(cfg, account, true);
  if (!profileId) return null;
  return { accountId: account.id, profileId };
}

export async function getAccountOrganizerProfileId(
  cfg: OwnershipConfig,
  accountId: string
): Promise<string | null> {
  if (!accountId) return null;
  const profile = await fetchProfile(
    cfg,
    `managed_account_id=eq.${encodeURIComponent(accountId)}`
  );
  return profile?.id || null;
}

/**
 * Server-side ownership check for a single tournament. Admins always pass.
 * Organizers pass only when the tournament's owner_account_id matches their
 * authenticated account, or its legacy organizer_id matches their linked
 * organizer profile.
 */
export async function canManageTournament(
  cfg: OwnershipConfig,
  session: ServerSession,
  tournamentId: string
): Promise<boolean> {
  if (String(session.role || '').toLowerCase() === 'admin') return true;
  if (!tournamentId) return false;
  const res = await fetch(
    `${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(
      tournamentId
    )}&select=id,owner_account_id,organizer_id&limit=1`,
    { headers: adminHeaders(cfg), cache: 'no-store' }
  );
  if (!res.ok) return false;
  const rows = await res.json();
  const tournament = Array.isArray(rows) ? rows[0] : null;
  if (!tournament) return false;
  if (tournament.owner_account_id && tournament.owner_account_id === session.sub) return true;
  const profileId = await getAccountOrganizerProfileId(cfg, session.sub);
  return Boolean(profileId && tournament.organizer_id === profileId);
}

/**
 * PostgREST query suffix scoping tournament reads to what the caller may manage.
 * Admin gets no filter (all tournaments); organizers get owned tournaments.
 */
export async function ownedTournamentQueryFilter(
  cfg: OwnershipConfig,
  session: ServerSession
): Promise<string> {
  if (String(session.role || '').toLowerCase() === 'admin') return '';
  const sub = encodeURIComponent(String(session.sub));
  const profileId = await getAccountOrganizerProfileId(cfg, session.sub);
  if (profileId) {
    return `&or=(owner_account_id.eq.${sub},organizer_id.eq.${encodeURIComponent(profileId)})`;
  }
  return `&owner_account_id=eq.${sub}`;
}

export async function getOwnedTournamentIds(
  cfg: OwnershipConfig,
  session: ServerSession
): Promise<string[]> {
  if (String(session.role || '').toLowerCase() === 'admin') {
    const res = await fetch(`${cfg.url}/rest/v1/tournaments?select=id`, {
      headers: adminHeaders(cfg),
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const rows = await res.json();
    return Array.isArray(rows) ? rows.map((row: { id?: string }) => String(row.id || '')).filter(Boolean) : [];
  }
  const filter = await ownedTournamentQueryFilter(cfg, session);
  const res = await fetch(`${cfg.url}/rest/v1/tournaments?select=id${filter}`, {
    headers: adminHeaders(cfg),
    cache: 'no-store',
  });
  if (!res.ok) return [];
  const rows = await res.json();
  return Array.isArray(rows) ? rows.map((row: { id?: string }) => String(row.id || '')).filter(Boolean) : [];
}
