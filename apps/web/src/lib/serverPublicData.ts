import { adminHeaders, getSupabaseAdminConfig } from './apiAuth';

export interface PublicApprovedRegistration {
  id: string;
  tournament_id: string;
  team_name: string;
  logo_url?: string | null;
  city_village?: string | null;
  squad?: Array<{ name: string; role: string; phone?: string; locality?: string }> | null;
  status: 'approved';
  created_at: string;
}

/**
 * Server-only public projection of approved tournament registrations.
 * Never returns captain phone numbers, payment UTRs, or pending/rejected rows.
 */
export async function getPublicApprovedRegistrations(): Promise<PublicApprovedRegistration[]> {
  const cfg = getSupabaseAdminConfig();
  if (!cfg) return [];
  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/tournament_registrations?select=id,tournament_id,team_name,logo_url,city_village,squad,status,created_at&status=eq.approved&order=created_at.desc&limit=1000`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!res.ok) {
      console.error('[serverPublicData] approved registrations fetch failed', res.status);
      return [];
    }
    const rows = await res.json();
    return Array.isArray(rows) ? (rows as PublicApprovedRegistration[]) : [];
  } catch (err: unknown) {
    console.error('[serverPublicData] approved registrations fetch failed', err instanceof Error ? err.message : 'unknown');
    return [];
  }
}
