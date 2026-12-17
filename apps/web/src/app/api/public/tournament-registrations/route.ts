import { NextRequest, NextResponse } from 'next/server';
import { serverError } from '../../../../lib/apiAuth';
import { getPublicApprovedRegistrations } from '../../../../lib/serverPublicData';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: NextRequest) {
  try {
    const tournamentId = String(new URL(req.url).searchParams.get('tournamentId') || '').trim();
    if (tournamentId && !UUID_RE.test(tournamentId)) {
      return NextResponse.json({ success: false, error: 'Invalid tournament id' }, { status: 400 });
    }
    const data = await getPublicApprovedRegistrations(tournamentId || undefined);
    return NextResponse.json({ success: true, data });
  } catch (err: unknown) {
    return serverError('public/tournament-registrations', err);
  }
}
