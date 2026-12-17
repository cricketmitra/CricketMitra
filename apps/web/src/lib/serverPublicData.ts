import { adminHeaders, getSupabaseAdminConfig } from './apiAuth';

export interface PublicSquadMember {
  name: string;
  role: string;
}

export interface PublicApprovedRegistration {
  id: string;
  tournament_id: string;
  team_name: string;
  logo_url?: string | null;
  city_village?: string | null;
  squad?: PublicSquadMember[] | null;
  status: 'approved';
  created_at: string;
}

/**
 * Strips all private fields from an approved registration before it is exposed
 * publicly. Squad entries keep only display name + role; phone/locality and any
 * unexpected keys are dropped.
 */
export function sanitizePublicRegistration(row: any): PublicApprovedRegistration | null {
  if (!row || typeof row !== 'object') return null;
  const rawSquad = Array.isArray(row.squad) ? row.squad : [];
  const squad: PublicSquadMember[] = rawSquad
    .map((member: any) => {
      if (!member || typeof member !== 'object') return null;
      const name = String(member.name || member.player_name || '').trim();
      const role = String(member.role || member.playing_role || '').trim();
      if (!name) return null;
      return { name: name.slice(0, 100), role: role.slice(0, 60) };
    })
    .filter((member: PublicSquadMember | null): member is PublicSquadMember => Boolean(member))
    .slice(0, 30);
  return {
    id: String(row.id || ''),
    tournament_id: String(row.tournament_id || ''),
    team_name: String(row.team_name || '').slice(0, 120),
    logo_url: row.logo_url ? String(row.logo_url) : null,
    city_village: row.city_village ? String(row.city_village).slice(0, 100) : null,
    squad,
    status: 'approved',
    created_at: String(row.created_at || ''),
  };
}

/**
 * Server-only public projection of approved tournament registrations.
 * Never returns captain phone numbers, payment UTRs, or pending/rejected rows.
 */
export async function getPublicApprovedRegistrations(tournamentId?: string): Promise<PublicApprovedRegistration[]> {
  const cfg = getSupabaseAdminConfig();
  if (!cfg) return [];
  try {
    const tournamentFilter = tournamentId
      ? `&tournament_id=eq.${encodeURIComponent(tournamentId)}`
      : '';
    const res = await fetch(
      `${cfg.url}/rest/v1/tournament_registrations?select=id,tournament_id,team_name,logo_url,city_village,squad,status,created_at&status=eq.approved&archived_at=is.null${tournamentFilter}&order=created_at.desc&limit=1000`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!res.ok) {
      console.error('[serverPublicData] approved registrations fetch failed', res.status);
      return [];
    }
    const rows = await res.json();
    if (!Array.isArray(rows)) return [];
    return rows
      .map((row) => sanitizePublicRegistration(row))
      .filter((row): row is PublicApprovedRegistration => Boolean(row));
  } catch (err: unknown) {
    console.error('[serverPublicData] approved registrations fetch failed', err instanceof Error ? err.message : 'unknown');
    return [];
  }
}
