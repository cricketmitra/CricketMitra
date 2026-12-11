import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from '../../../../lib/serverSession';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const ENTITY_TABLES: Record<string, Set<string>> = {
  teams: new Set([
    'name',
    'short_name',
    'slug',
    'logo_url',
    'city',
    'district',
    'captain_id',
    'manager_id',
    'contact_phone',
    'matches_played',
    'matches_won',
    'matches_lost',
    'matches_tied',
    'updated_at',
  ]),
  players: new Set([
    'full_name',
    'slug',
    'phone',
    'city',
    'playing_role',
    'batting_style',
    'bowling_style',
    'profile_photo_url',
    'teams_played_for',
    'matches_played',
    'runs',
    'wickets',
    'batting_average',
    'strike_rate',
    'economy_rate',
    'updated_at',
  ]),
  matches: new Set([
    'tournament_id',
    'match_number',
    'round_name',
    'team_a_id',
    'team_b_id',
    'team_a_name',
    'team_b_name',
    'venue_name',
    'match_date',
    'match_time',
    'overs',
    'status',
    'scorer_id',
    'winner_team_id',
    'result_summary',
    'youtube_live_url',
    'updated_at',
  ]),
  tournament_registrations: new Set([
    'tournament_id',
    'tournament_name',
    'team_name',
    'captain_name',
    'captain_phone',
    'utr_number',
    'amount_paid',
    'payment_status',
    'status',
    'notes',
    'updated_at',
  ]),
};

function getSupabaseAdminConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url, key };
}

function sanitizeFields(table: string, raw: Record<string, any>) {
  const allowed = ENTITY_TABLES[table];
  const clean: Record<string, any> = {};
  if (!allowed) return clean;
  for (const [k, v] of Object.entries(raw || {})) {
    if (allowed.has(k) && v !== undefined) {
      clean[k] = v;
    }
  }
  return clean;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const session = getServerSession(req);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Authentication required' },
        { status: 401, headers: CORS_HEADERS }
      );
    }
    if (!new Set(['admin', 'organizer', 'host', 'team_manager', 'captain', 'scorer', 'player']).has(session.role)) {
      return NextResponse.json(
        { success: false, error: 'Insufficient permissions' },
        { status: 403, headers: CORS_HEADERS }
      );
    }

    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json(
        { success: false, error: 'Supabase not configured' },
        { status: 500, headers: CORS_HEADERS }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON body' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const { entity, action, id, payload, key, value, actor, role } = body as {
      entity?: string;
      action?: 'create' | 'update' | 'delete' | 'get_setting' | 'save_setting';
      id?: string;
      payload?: Record<string, any>;
      key?: string;
      value?: any;
      actor?: string;
      role?: string;
    };

    const allowedEntityRoles: Record<string, Set<string>> = {
      teams: new Set(['admin', 'organizer', 'host', 'team_manager', 'captain']),
      players: new Set(['admin', 'organizer', 'host', 'team_manager', 'captain', 'player']),
      matches: new Set(['admin', 'organizer', 'host', 'scorer']),
      tournament_registrations: new Set(['admin', 'organizer', 'host', 'team_manager', 'captain']),
      platform_settings: new Set(['admin']),
    };
    if (entity && allowedEntityRoles[entity] && !allowedEntityRoles[entity].has(session.role)) {
      return NextResponse.json(
        { success: false, error: 'This role cannot manage the requested entity' },
        { status: 403, headers: CORS_HEADERS }
      );
    }

    const headers = {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    };

    if (entity === 'platform_settings') {
      if (action === 'get_setting' && key) {
        const res = await fetch(
          `${cfg.url}/rest/v1/platform_settings?key=eq.${encodeURIComponent(key)}&select=value&limit=1`,
          { headers, cache: 'no-store' }
        );
        const rows = res.ok ? await res.json() : [];
        return NextResponse.json(
          { success: true, data: Array.isArray(rows) && rows[0] ? rows[0].value : null },
          { headers: CORS_HEADERS }
        );
      }
      if (action === 'save_setting' && key) {
        const res = await fetch(`${cfg.url}/rest/v1/platform_settings?on_conflict=key`, {
          method: 'POST',
          headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=representation' },
          body: JSON.stringify([{ key, value }]),
        });
        if (!res.ok) {
          return NextResponse.json(
            { success: false, error: await res.text() },
            { status: res.status, headers: CORS_HEADERS }
          );
        }
        return NextResponse.json({ success: true }, { headers: CORS_HEADERS });
      }
    }

    if (!entity || !ENTITY_TABLES[entity]) {
      return NextResponse.json(
        { success: false, error: 'Unsupported entity' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (action === 'create') {
      const clean = sanitizeFields(entity, payload || {});
      const res = await fetch(`${cfg.url}/rest/v1/${entity}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(clean),
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: await res.text() },
          { status: res.status, headers: CORS_HEADERS }
        );
      }
      const rows = await res.json();
      const created = Array.isArray(rows) ? rows[0] : rows;
      fetch(`${cfg.url}/rest/v1/audit_logs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: `${entity.toUpperCase()}_CREATED`,
          entity_type: entity,
          entity_id: String(created?.id || 'new'),
          details: { actor: actor || 'official', role: role || 'user' },
        }),
      }).catch(() => {});
      return NextResponse.json({ success: true, data: created }, { headers: CORS_HEADERS });
    }

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Entity id is required' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (action === 'update') {
      const clean = sanitizeFields(entity, payload || {});
      clean.updated_at = new Date().toISOString();
      const res = await fetch(`${cfg.url}/rest/v1/${entity}?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(clean),
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: await res.text() },
          { status: res.status, headers: CORS_HEADERS }
        );
      }
      const rows = await res.json();
      return NextResponse.json(
        { success: true, data: Array.isArray(rows) ? rows[0] : rows },
        { headers: CORS_HEADERS }
      );
    }

    if (action === 'delete') {
      const res = await fetch(`${cfg.url}/rest/v1/${entity}?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: await res.text() },
          { status: res.status, headers: CORS_HEADERS }
        );
      }
      fetch(`${cfg.url}/rest/v1/audit_logs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: `${entity.toUpperCase()}_DELETED`,
          entity_type: entity,
          entity_id: id,
          details: { actor: actor || 'official', role: role || 'user' },
        }),
      }).catch(() => {});
      return NextResponse.json({ success: true }, { headers: CORS_HEADERS });
    }

    return NextResponse.json(
      { success: false, error: 'Unsupported action' },
      { status: 400, headers: CORS_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Internal server error' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
