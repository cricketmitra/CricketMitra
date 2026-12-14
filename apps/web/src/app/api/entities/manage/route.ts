import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from '../../../../lib/serverSession';
import { sendEmailViaGoogleAppsScript } from '../../../../lib/notificationEngine';

function getAllowedOrigin(req: NextRequest) {
  const origin = req.headers.get('origin') || '';
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || 'https://cricketmitra.vercel.app')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (origin && configured.includes(origin)) return origin;
  return '';
}

function corsHeaders(req: NextRequest) {
  const origin = getAllowedOrigin(req);
  return {
    'Access-Control-Allow-Origin': origin,
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
}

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
    'venue',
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

async function fetchEntityRow(
  cfg: { url: string; key: string },
  entity: string,
  id: string,
  headers: Record<string, string>
) {
  const selectByEntity: Record<string, string> = {
    teams: 'id,captain_id,manager_id',
    players: 'id,user_id',
    matches: 'id,tournament_id,scorer_id',
    tournament_registrations: 'id,tournament_id',
  };
  const select = selectByEntity[entity];
  if (!select) return null;
  const res = await fetch(
    `${cfg.url}/rest/v1/${entity}?id=eq.${encodeURIComponent(id)}&select=${select}&limit=1`,
    { headers, cache: 'no-store' }
  );
  if (!res.ok) return null;
  const rows = await res.json();
  return Array.isArray(rows) ? rows[0] || null : null;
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
    if (!new Set(['admin', 'organizer', 'host', 'team_manager', 'captain', 'scorer', 'player']).has(session.role)) {
      return NextResponse.json(
        { success: false, error: 'Insufficient permissions' },
        { status: 403, headers: corsHeaders(req) }
      );
    }

    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json(
        { success: false, error: 'Supabase not configured' },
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
      platform_settings: new Set(['admin', 'organizer', 'host', 'team_manager', 'captain']),
    };
    if (entity && allowedEntityRoles[entity] && !allowedEntityRoles[entity].has(session.role)) {
      return NextResponse.json(
        { success: false, error: 'This role cannot manage the requested entity' },
        { status: 403, headers: corsHeaders(req) }
      );
    }

    const headers = {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    };

    if (entity === 'platform_settings') {
      if (action === 'save_setting' && key) {
        const isAdmin = session.role === 'admin';
        const allowedHostKeys = new Set([
          'organizer_settings',
          'organizer_sponsors',
          'organizer_ledger_expenses',
          'organizer_rules',
        ]);
        if (!isAdmin && !(new Set(['organizer', 'host', 'team_manager', 'captain']).has(session.role) && allowedHostKeys.has(key))) {
          return NextResponse.json(
            { success: false, error: 'This setting is restricted to administrators' },
            { status: 403, headers: corsHeaders(req) }
          );
        }
      }
      if (action === 'get_setting' && key) {
        const res = await fetch(
          `${cfg.url}/rest/v1/platform_settings?key=eq.${encodeURIComponent(key)}&select=value&limit=1`,
          { headers, cache: 'no-store' }
        );
        const rows = res.ok ? await res.json() : [];
        return NextResponse.json(
          { success: true, data: Array.isArray(rows) && rows[0] ? rows[0].value : null },
          { headers: corsHeaders(req) }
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
            { status: res.status, headers: corsHeaders(req) }
          );
        }
        return NextResponse.json({ success: true }, { headers: corsHeaders(req) });
      }
    }

    if (!entity || !ENTITY_TABLES[entity]) {
      return NextResponse.json(
        { success: false, error: 'Unsupported entity' },
        { status: 400, headers: corsHeaders(req) }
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
          { status: res.status, headers: corsHeaders(req) }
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
      if (entity === 'tournament_registrations' && created) {
        sendEmailViaGoogleAppsScript({
          to: 'cricketmitraofficial@gmail.com',
          subject: `New Team Registration: ${created.team_name || 'Team'} 🏏`,
          title: 'New Team Registration Received',
          message: `Team "${created.team_name || ''}" (Captain: ${created.captain_name || ''}, Phone: ${created.captain_phone || ''}) applied for a tournament.\n\nReview and approve in the CricketMitra Android App.`,
          matchUrl: 'https://cricketmitra.vercel.app/tournaments',
        }).catch(() => {});
      }
      return NextResponse.json({ success: true, data: created }, { headers: corsHeaders(req) });
    }

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Entity id is required' },
        { status: 400, headers: corsHeaders(req) }
      );
    }

    if (session.role !== 'admin') {
      const row = await fetchEntityRow(cfg, entity, id, headers);
      if (!row) {
        return NextResponse.json(
          { success: false, error: 'Entity not found or ownership could not be verified' },
          { status: 403, headers: corsHeaders(req) }
        );
      }

      if (entity === 'teams' && ['team_manager', 'captain'].includes(session.role)) {
        if (row.captain_id !== session.sub && row.manager_id !== session.sub) {
          return NextResponse.json(
            { success: false, error: 'You can only modify your assigned team' },
            { status: 403, headers: corsHeaders(req) }
          );
        }
      }

      if (entity === 'players' && session.role === 'player') {
        if (row.user_id !== session.sub) {
          return NextResponse.json(
            { success: false, error: 'You can only modify your own player profile' },
            { status: 403, headers: corsHeaders(req) }
          );
        }
      }

      if (entity === 'matches' && session.role === 'scorer') {
        if (row.scorer_id !== session.sub) {
          return NextResponse.json(
            { success: false, error: 'You can only modify assigned matches' },
            { status: 403, headers: corsHeaders(req) }
          );
        }
      }

      if (['tournament_registrations', 'matches'].includes(entity)) {
        const tournamentId = row.tournament_id;
        if (['organizer', 'host'].includes(session.role) && !tournamentId) {
          return NextResponse.json(
            { success: false, error: 'Tournament assignment is required before this resource can be modified' },
            { status: 403, headers: corsHeaders(req) }
          );
        }
        if (['organizer', 'host'].includes(session.role) && tournamentId) {
          const tournamentRes = await fetch(
            `${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(tournamentId)}&select=id,organizer_id,prize_details&limit=1`,
            { headers, cache: 'no-store' }
          );
          if (!tournamentRes.ok) {
            return NextResponse.json(
              { success: false, error: 'Could not verify tournament ownership' },
              { status: 403, headers: corsHeaders(req) }
            );
          }
          const tournamentRows = await tournamentRes.json();
          const tournament = Array.isArray(tournamentRows) ? tournamentRows[0] : null;
          const details = tournament?.prize_details || {};
          const loginMatches =
            typeof details.organizer_login_id === 'string' &&
            details.organizer_login_id.toLowerCase() === session.username.toLowerCase();
          const idMatches =
            typeof tournament?.organizer_id === 'string' &&
            tournament.organizer_id === session.sub;
          if (!tournament || (!loginMatches && !idMatches)) {
            return NextResponse.json(
              { success: false, error: 'You can only modify resources for your tournaments' },
              { status: 403, headers: corsHeaders(req) }
            );
          }
        }
        if (entity === 'tournament_registrations' && ['team_manager', 'captain'].includes(session.role)) {
          return NextResponse.json(
            { success: false, error: 'Team captains cannot delete or modify tournament registrations here' },
            { status: 403, headers: corsHeaders(req) }
          );
        }
      }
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
          { status: res.status, headers: corsHeaders(req) }
        );
      }
      const rows = await res.json();
      const updated = Array.isArray(rows) ? rows[0] : rows;
      if (entity === 'tournament_registrations' && updated && (clean.status === 'approved' || clean.status === 'rejected')) {
        (async () => {
          try {
            const phoneTail = String(updated.captain_phone || '').replace(/\D/g, '').slice(-10);
            let capEmail: string | null = null;
            if (phoneTail.length >= 10) {
              const accRes = await fetch(
                `${cfg.url}/rest/v1/organizer_managed_accounts?phone=ilike.*${encodeURIComponent(phoneTail)}*&select=username&limit=1`,
                { headers, cache: 'no-store' }
              );
              if (accRes.ok) {
                const accs = await accRes.json();
                if (Array.isArray(accs) && accs[0]?.username?.includes('@')) {
                  capEmail = accs[0].username;
                }
              }
            }
            if (capEmail) {
              const isApproved = clean.status === 'approved';
              await sendEmailViaGoogleAppsScript({
                to: capEmail,
                subject: isApproved
                  ? `Team Approved: ${updated.team_name || 'Your Team'} 🏏`
                  : `Team Registration Update: ${updated.team_name || 'Your Team'}`,
                title: isApproved ? 'Team Approved & Confirmed!' : 'Team Registration Rejected',
                message: isApproved
                  ? `Congratulations ${updated.captain_name || 'Captain'}!\n\nYour team "${updated.team_name}" has been approved. Manage your Playing XI, Captain (C), Vice-Captain (VC), and player profiles in the CricketMitra Android App.`
                  : `Hello ${updated.captain_name || 'Captain'},\n\nYour registration for "${updated.team_name}" was not approved. Please contact the Tournament Organizer for details.`,
                matchUrl: 'https://cricketmitra.vercel.app/tournaments',
              });
            }
          } catch {
            // Non-blocking
          }
        })();
      }
      return NextResponse.json(
        { success: true, data: updated },
        { headers: corsHeaders(req) }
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
          { status: res.status, headers: corsHeaders(req) }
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
      return NextResponse.json({ success: true }, { headers: corsHeaders(req) });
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
