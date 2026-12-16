import { NextResponse } from 'next/server';
import { adminHeaders, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../../lib/apiAuth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json({ success: false, error: 'Service unavailable' }, { status: 500 });
    }
    const res = await fetch(
      `${cfg.url}/rest/v1/tournament_registrations?select=id,tournament_id,team_name,logo_url,city_village,squad,status,created_at&status=eq.approved&archived_at=is.null&order=created_at.desc&limit=1000`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: await readSupabaseError(res, 'public/tournament-registrations') },
        { status: 502 }
      );
    }
    const rows = await res.json();
    return NextResponse.json({ success: true, data: Array.isArray(rows) ? rows : [] });
  } catch (err: unknown) {
    return serverError('public/tournament-registrations', err);
  }
}
