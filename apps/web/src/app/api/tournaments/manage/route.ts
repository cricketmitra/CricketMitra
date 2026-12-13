import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from '../../../../lib/serverSession';

function corsHeaders(req: NextRequest) {
  const origin = req.headers.get('origin') || '';
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || 'https://cricketmitra.vercel.app')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return {
    'Access-Control-Allow-Origin': origin && configured.includes(origin) ? origin : '',
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
}

const ALLOWED_TOURNAMENT_COLUMNS = new Set([
  'name',
  'slug',
  'logo_url',
  'banner_url',
  'organizer_id',
  'locality_id',
  'venue_name',
  'start_date',
  'end_date',
  'registration_start_date',
  'registration_end_date',
  'entry_fee',
  'prize_first',
  'prize_second',
  'prize_third',
  'prize_details',
  'format',
  'match_type',
  'overs',
  'ball_type',
  'rules',
  'team_limit',
  'registered_teams_count',
  'description',
  'contact_number',
  'status',
  'updated_at',
]);

function getSupabaseAdminConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url, key };
}

function sanitizePatch(raw: Record<string, any>): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const [key, val] of Object.entries(raw || {})) {
    if (ALLOWED_TOURNAMENT_COLUMNS.has(key) && val !== undefined) {
      clean[key] = val;
    }
  }
  clean.updated_at = new Date().toISOString();
  return clean;
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
}

export async function POST(req: NextRequest) {
  try {
    const session = getServerSession(req);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Authentication required' },
        { status: 401, headers: corsHeaders(req) }
      );
    }
    if (!new Set(['admin', 'organizer', 'host']).has(session.role)) {
      return NextResponse.json(
        { success: false, error: 'Insufficient permissions' },
        { status: 403, headers: corsHeaders(req) }
      );
    }

    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json(
        { success: false, error: 'Supabase not configured on server' },
        { status: 500, headers: corsHeaders(req) }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON body' },
        { status: 400, headers: corsHeaders(req) }
      );
    }

    const { action, id, patch, status, prize_details_patch, payload } = body as {
      action?: 'create' | 'update' | 'status' | 'delete';
      id?: string;
      patch?: Record<string, any>;
      status?: string;
      prize_details_patch?: Record<string, any>;
      payload?: Record<string, any>;
    };

    const headers = {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    };

    if (action === 'create') {
      if (!payload || !payload.name) {
        return NextResponse.json(
          { success: false, error: 'Tournament payload with name is required' },
          { status: 400, headers: corsHeaders(req) }
        );
      }
      const cleanPayload = sanitizePatch(payload);
      delete cleanPayload.updated_at;
      if (session.role !== 'admin') {
        cleanPayload.organizer_id = session.sub;
      }
      const res = await fetch(`${cfg.url}/rest/v1/tournaments`, {
        method: 'POST',
        headers,
        body: JSON.stringify(cleanPayload),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => `HTTP ${res.status}`);
        return NextResponse.json(
          { success: false, error: errText },
          { status: res.status, headers: corsHeaders(req) }
        );
      }
      const rows = await res.json();
      return NextResponse.json(
        { success: true, data: Array.isArray(rows) ? rows[0] : rows },
        { headers: corsHeaders(req) }
      );
    }

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Tournament id is required' },
        { status: 400, headers: corsHeaders(req) }
      );
    }

    if (session.role !== 'admin') {
      const ownedRes = await fetch(
        `${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(id)}&select=id,organizer_id,prize_details`,
        { headers, cache: 'no-store' }
      );
      if (!ownedRes.ok) {
        return NextResponse.json(
          { success: false, error: 'Could not verify tournament ownership' },
          { status: 403, headers: corsHeaders(req) }
        );
      }
      const ownedRows = await ownedRes.json();
      const tournament = Array.isArray(ownedRows) ? ownedRows[0] : null;
      const details = tournament?.prize_details || {};
      const loginMatches =
        typeof details.organizer_login_id === 'string' &&
        details.organizer_login_id.toLowerCase() === session.username.toLowerCase();
      const idMatches =
        typeof tournament?.organizer_id === 'string' &&
        tournament.organizer_id === session.sub;
      if (!tournament || (!loginMatches && !idMatches)) {
        return NextResponse.json(
          { success: false, error: 'You can only modify tournaments you organize' },
          { status: 403, headers: corsHeaders(req) }
        );
      }
    }

    if (action === 'delete') {
      const res = await fetch(`${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => `HTTP ${res.status}`);
        return NextResponse.json(
          { success: false, error: errText },
          { status: res.status, headers: corsHeaders(req) }
        );
      }
      return NextResponse.json({ success: true }, { headers: corsHeaders(req) });
    }

    if (action === 'status') {
      if (!status) {
        return NextResponse.json(
          { success: false, error: 'status is required' },
          { status: 400, headers: corsHeaders(req) }
        );
      }

      const updateBody: Record<string, any> = {
        status,
        updated_at: new Date().toISOString(),
      };

      if (prize_details_patch && typeof prize_details_patch === 'object') {
        const existingRes = await fetch(
          `${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(id)}&select=prize_details`,
          { headers, cache: 'no-store' }
        );
        if (existingRes.ok) {
          const existingRows = await existingRes.json();
          const currentDetails =
            Array.isArray(existingRows) && existingRows[0]?.prize_details
              ? existingRows[0].prize_details
              : {};
          updateBody.prize_details = {
            ...currentDetails,
            ...prize_details_patch,
          };
        }
      }

      const res = await fetch(`${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(updateBody),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => `HTTP ${res.status}`);
        return NextResponse.json(
          { success: false, error: errText },
          { status: res.status, headers: corsHeaders(req) }
        );
      }
      const rows = await res.json();
      if (!Array.isArray(rows) || rows.length === 0) {
        return NextResponse.json(
          { success: false, error: 'Tournament not found or update blocked' },
          { status: 404, headers: corsHeaders(req) }
        );
      }
      return NextResponse.json({ success: true, data: rows[0] }, { headers: corsHeaders(req) });
    }

    if (action === 'update') {
      const cleanPatch = sanitizePatch(patch || {});
      const res = await fetch(`${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(cleanPatch),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => `HTTP ${res.status}`);
        return NextResponse.json(
          { success: false, error: errText },
          { status: res.status, headers: corsHeaders(req) }
        );
      }
      const rows = await res.json();
      if (!Array.isArray(rows) || rows.length === 0) {
        return NextResponse.json(
          { success: false, error: 'Tournament not found or update blocked' },
          { status: 404, headers: corsHeaders(req) }
        );
      }
      return NextResponse.json({ success: true, data: rows[0] }, { headers: corsHeaders(req) });
    }

    return NextResponse.json(
      { success: false, error: 'Unsupported action' },
      { status: 400, headers: corsHeaders(req) }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Internal server error' },
      { status: 500, headers: corsHeaders(req) }
    );
  }
}
