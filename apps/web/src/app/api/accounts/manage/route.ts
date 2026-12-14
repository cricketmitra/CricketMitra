import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from '../../../../lib/serverSession';
import { hashPasswordSha256 } from '../../../../shared/validation/passwordHash';
import { sendEmailViaGoogleAppsScript } from '../../../../lib/notificationEngine';

const CORS = {
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function cors(req: NextRequest) {
  const origin = req.headers.get('origin') || '';
  const allowed = (process.env.NEXT_PUBLIC_SITE_URL || 'https://cricketmitra.vercel.app')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return { ...CORS, 'Access-Control-Allow-Origin': origin && allowed.includes(origin) ? origin : '', Vary: 'Origin' };
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cors(req) });
}

export async function POST(req: NextRequest) {
  try {
    const session = getServerSession(req);
    if (!session) return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401, headers: cors(req) });
    if (!['admin', 'organizer', 'host'].includes(session.role)) {
      return NextResponse.json({ success: false, error: 'Only administrators and organizers can manage ground scorers' }, { status: 403, headers: cors(req) });
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return NextResponse.json({ success: false, error: 'Supabase service credentials not configured' }, { status: 500, headers: cors(req) });

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') return NextResponse.json({ success: false, error: 'Invalid JSON body' }, { status: 400, headers: cors(req) });

    const action = String(body.action || '').trim();
    const id = String(body.id || '').trim();
    const headers = {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    };

    if (action === 'create') {
      const role = String(body.role || 'scorer').trim();
      if (!['organizer', 'scorer', 'team_manager', 'player'].includes(role)) {
        return NextResponse.json({ success: false, error: 'Invalid account role' }, { status: 400, headers: cors(req) });
      }
      if (session.role !== 'admin' && role !== 'scorer') {
        return NextResponse.json({ success: false, error: 'Organizers can only create ground scorer accounts' }, { status: 403, headers: cors(req) });
      }
      const name = String(body.name || '').trim();
      const username = String(body.username || '').trim().toLowerCase();
      const password = String(body.password || '');
      const phone = String(body.phone || '').trim();
      const tournamentName = String(body.tournamentName || 'CricketMitra').trim();
      if (!name || !username || password.length < 6) {
        return NextResponse.json({ success: false, error: 'Name, username, and 6-character password are required' }, { status: 400, headers: cors(req) });
      }

      const res = await fetch(`${url}/rest/v1/organizer_managed_accounts`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          role,
          name,
          username,
          password: await hashPasswordSha256(password),
          phone,
          tournament_name: tournamentName,
          assigned_match: role === 'scorer' ? 'Live Scorer' : 'Official',
          status: 'active',
        }),
      });
      if (!res.ok) return NextResponse.json({ success: false, error: await res.text() }, { status: res.status, headers: cors(req) });
      const rows = await res.json();
      const created = Array.isArray(rows) ? rows[0] : rows;
      if (role === 'scorer' && username.includes('@')) {
        sendEmailViaGoogleAppsScript({
          to: username,
          subject: `Scorer Access Assigned: ${tournamentName} 🏏`,
          title: 'Official Ground Scorer Access Granted',
          message: `Hello ${name},\n\nYou have been assigned as an Official Ground Scorer for "${tournamentName}" on CricketMitra.\n\nLogin ID: ${username}\nDownload the CricketMitra Android App to score matches ball-by-ball and launch the Live TV Overlay.`,
          matchUrl: 'https://cricketmitra.vercel.app/download',
        }).catch(() => {});
      }
      return NextResponse.json({ success: true, data: created }, { headers: cors(req) });
    }

    if (!id) return NextResponse.json({ success: false, error: 'Account id is required' }, { status: 400, headers: cors(req) });

    if (action === 'status') {
      const status = String(body.status || '').trim();
      if (!['active', 'disabled', 'suspended'].includes(status)) {
        return NextResponse.json({ success: false, error: 'Invalid account status' }, { status: 400, headers: cors(req) });
      }
      const res = await fetch(`${url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH', headers, body: JSON.stringify({ status, updated_at: new Date().toISOString() }),
      });
      if (!res.ok) return NextResponse.json({ success: false, error: await res.text() }, { status: res.status, headers: cors(req) });
      return NextResponse.json({ success: true }, { headers: cors(req) });
    }

    if (action === 'role') {
      if (session.role !== 'admin') return NextResponse.json({ success: false, error: 'Only administrators can change account roles' }, { status: 403, headers: cors(req) });
      const role = String(body.role || '').trim();
      if (!['organizer', 'team_manager', 'scorer'].includes(role)) {
        return NextResponse.json({ success: false, error: 'Invalid account role' }, { status: 400, headers: cors(req) });
      }
      const res = await fetch(`${url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH', headers, body: JSON.stringify({ role, updated_at: new Date().toISOString() }),
      });
      if (!res.ok) return NextResponse.json({ success: false, error: await res.text() }, { status: res.status, headers: cors(req) });
      return NextResponse.json({ success: true }, { headers: cors(req) });
    }

    if (action === 'delete') {
      const res = await fetch(`${url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE', headers,
      });
      if (!res.ok) return NextResponse.json({ success: false, error: await res.text() }, { status: res.status, headers: cors(req) });
      return NextResponse.json({ success: true }, { headers: cors(req) });
    }

    return NextResponse.json({ success: false, error: 'Unsupported account action' }, { status: 400, headers: cors(req) });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Internal server error' }, { status: 500, headers: cors(req) });
  }
}
