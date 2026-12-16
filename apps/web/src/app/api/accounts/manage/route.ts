import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from '../../../../lib/serverSession';
import { hashPasswordSha256 } from '../../../../shared/validation/passwordHash';
import { sendEmailViaGoogleAppsScript } from '../../../../lib/notificationEngine';
import { adminHeaders, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../../lib/apiAuth';
import { getSiteUrl } from '../../../../lib/siteConfig';

const CORS = {
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const SAFE_COLUMNS =
  'id,organizer_id,organizer_name,tournament_id,tournament_name,role,name,username,phone,assigned_match,status,created_at,updated_at,avatar_url';

function cors(req: NextRequest) {
  const origin = req.headers.get('origin') || '';
  const allowed = (process.env.NEXT_PUBLIC_SITE_URL || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return { ...CORS, 'Access-Control-Allow-Origin': origin && allowed.includes(origin) ? origin : '', Vary: 'Origin' };
}

function authError(req: NextRequest, status: number, error: string) {
  return NextResponse.json({ success: false, error }, { status, headers: cors(req) });
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cors(req) });
}

export async function GET(req: NextRequest) {
  try {
    const session = getServerSession(req);
    if (!session) return authError(req, 401, 'Authentication required');
    if (!['admin', 'organizer'].includes(session.role)) {
      return authError(req, 403, 'Only administrators and organizers can view managed accounts');
    }
    const cfg = getSupabaseAdminConfig();
    if (!cfg) return authError(req, 500, 'Supabase service role not configured');

    const filter =
      session.role === 'admin'
        ? ''
        : `&organizer_id=eq.${encodeURIComponent(session.sub)}`;
    const res = await fetch(
      `${cfg.url}/rest/v1/organizer_managed_accounts?select=${SAFE_COLUMNS}${filter}&order=created_at.desc`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!res.ok) return authError(req, 502, await readSupabaseError(res, 'accounts/manage GET'));
    const accounts = await res.json();
    return NextResponse.json({ success: true, accounts }, { headers: { ...cors(req), 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    return serverError('accounts/manage GET', err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = getServerSession(req);
    if (!session) return authError(req, 401, 'Authentication required');
    if (!['admin', 'organizer'].includes(session.role)) {
      return authError(req, 403, 'Only administrators and organizers can manage ground scorers');
    }

    const cfg = getSupabaseAdminConfig();
    if (!cfg) return authError(req, 500, 'Supabase service role not configured');

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') return authError(req, 400, 'Invalid JSON body');

    const action = String(body.action || '').trim();
    const id = String(body.id || '').trim();
    const headers = adminHeaders(cfg, {
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    });

    if (action === 'create') {
      const role = String(body.role || 'scorer').trim().toLowerCase();
      if (!['organizer', 'scorer', 'team_manager', 'player'].includes(role)) {
        return authError(req, 400, 'Invalid account role');
      }
      if (session.role !== 'admin' && role !== 'scorer') {
        return authError(req, 403, 'Organizers can only create ground scorer accounts');
      }
      const name = String(body.name || '').trim().slice(0, 120);
      const username = String(body.username || '').trim().toLowerCase().slice(0, 160);
      const password = String(body.password || '');
      const phone = String(body.phone || '').trim().slice(0, 30);
      const tournamentName = String(body.tournamentName || 'CricketMitra').trim().slice(0, 160);
      if (!name || !username || password.length < 8) {
        return authError(req, 400, 'Name, username, and an 8-character password are required');
      }
      if (!/^[a-z0-9@._+-]+$/.test(username)) {
        return authError(req, 400, 'Invalid username format');
      }

      const res = await fetch(
        `${cfg.url}/rest/v1/organizer_managed_accounts?select=${SAFE_COLUMNS}`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            organizer_id: session.role === 'admin' ? body.organizerId || null : session.sub,
            organizer_name: session.username,
            role,
            name,
            username,
            password: await hashPasswordSha256(password),
            phone,
            tournament_name: tournamentName,
            assigned_match: role === 'scorer' ? 'Live Scorer' : 'Official',
            status: 'active',
          }),
        }
      );
      if (!res.ok) return authError(req, res.status === 409 ? 409 : 502, await readSupabaseError(res, 'accounts/manage create'));
      const rows = await res.json();
      const created = Array.isArray(rows) ? rows[0] : rows;
      if (role === 'scorer' && username.includes('@')) {
        sendEmailViaGoogleAppsScript({
          to: username,
          subject: `Scorer Access Assigned: ${tournamentName}`,
          title: 'Official Ground Scorer Access Granted',
          message: `Hello ${name},\n\nYou have been assigned as an Official Ground Scorer for "${tournamentName}" on CricketMitra.\n\nLogin ID: ${username}\nDownload the CricketMitra Android App to score matches ball-by-ball and launch the Live Overlay.`,
          matchUrl: `${getSiteUrl()}/download`,
        }).catch((mailErr) => {
          console.error('[accounts/manage] scorer welcome email failed', mailErr instanceof Error ? mailErr.message : 'unknown');
        });
      }
      return NextResponse.json({ success: true, data: created }, { headers: cors(req) });
    }

    if (!id) return authError(req, 400, 'Account id is required');

    // Verify ownership before any mutation for non-admin roles.
    if (session.role !== 'admin') {
      const checkRes = await fetch(
        `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(id)}&select=id,organizer_id,role&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!checkRes.ok) return authError(req, 502, await readSupabaseError(checkRes, 'accounts/manage ownership'));
      const rows = await checkRes.json();
      const row = Array.isArray(rows) ? rows[0] : null;
      if (!row || row.organizer_id !== session.sub || row.role !== 'scorer') {
        return authError(req, 403, 'You can only manage scorers you created');
      }
    }

    if (action === 'status') {
      const status = String(body.status || '').trim();
      if (!['active', 'disabled', 'suspended'].includes(status)) {
        return authError(req, 400, 'Invalid account status');
      }
      const res = await fetch(
        `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(id)}`,
        { method: 'PATCH', headers, body: JSON.stringify({ status, updated_at: new Date().toISOString() }) }
      );
      if (!res.ok) return authError(req, 502, await readSupabaseError(res, 'accounts/manage status'));
      return NextResponse.json({ success: true }, { headers: cors(req) });
    }

    if (action === 'role') {
      if (session.role !== 'admin') return authError(req, 403, 'Only administrators can change account roles');
      const role = String(body.role || '').trim().toLowerCase();
      if (!['organizer', 'team_manager', 'scorer', 'player'].includes(role)) {
        return authError(req, 400, 'Invalid account role');
      }
      const res = await fetch(
        `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(id)}`,
        { method: 'PATCH', headers, body: JSON.stringify({ role, updated_at: new Date().toISOString() }) }
      );
      if (!res.ok) return authError(req, 502, await readSupabaseError(res, 'accounts/manage role'));
      return NextResponse.json({ success: true }, { headers: cors(req) });
    }

    if (action === 'delete') {
      const res = await fetch(
        `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(id)}`,
        { method: 'DELETE', headers: adminHeaders(cfg) }
      );
      if (!res.ok) return authError(req, 502, await readSupabaseError(res, 'accounts/manage delete'));
      return NextResponse.json({ success: true }, { headers: cors(req) });
    }

    return authError(req, 400, 'Unsupported account action');
  } catch (err: unknown) {
    return serverError('accounts/manage', err);
  }
}
