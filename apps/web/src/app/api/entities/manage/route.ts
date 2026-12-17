import { NextRequest, NextResponse } from 'next/server';
import { sendEmailViaGoogleAppsScript } from '../../../../lib/notificationEngine';
import { adminHeaders, authorizeRequest, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../../lib/apiAuth';
import {
  canManageTournament,
  getOwnedTournamentIds,
} from '../../../../lib/tournamentOwnership';
import { getSiteUrl, getAdminNotificationEmail } from '../../../../lib/siteConfig';

function getAllowedOrigin(req: NextRequest) {
  const origin = req.headers.get('origin') || '';
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || getSiteUrl())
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
    'user_id',
    'full_name',
    'slug',
    'phone',
    'city',
    'playing_role',
    'batting_style',
    'bowling_style',
    'profile_photo_url',
    'matches',
    'innings',
    'runs',
    'highest_score',
    'highest_score_not_out',
    'batting_average',
    'batting_strike_rate',
    'fifties',
    'hundreds',
    'fours',
    'sixes',
    'wickets',
    'overs_bowled',
    'runs_conceded',
    'bowling_average',
    'bowling_economy',
    'best_bowling_figures',
    'catches',
    'run_outs',
    'stumpings',
    'status',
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
    'scorer_id',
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
    teams: 'id,captain_id,manager_id,name,created_by_account_id,archived_at',
    players: 'id,user_id,full_name,created_by_account_id,archived_at,status',
    matches: 'id,tournament_id,scorer_id,archived_at',
    tournament_registrations: 'id,tournament_id,archived_at',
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
    const auth = await authorizeRequest(req, {
      roles: ['admin', 'organizer', 'team_manager', 'scorer', 'player'],
    });
    if ('response' in auth) return auth.response;
    const session = auth.session;
    const role = session.role;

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

    const { entity, action, id, payload, key, value } = body as {
      entity?: string;
      action?: 'create' | 'update' | 'delete' | 'restore' | 'list' | 'get_setting' | 'save_setting';
      id?: string;
      payload?: Record<string, any>;
      key?: string;
      value?: any;
    };

    const allowedEntityRoles: Record<string, Set<string>> = {
      teams: new Set(['admin', 'organizer', 'team_manager', 'captain']),
      players: new Set(['admin', 'organizer', 'team_manager', 'captain', 'player']),
      matches: new Set(['admin', 'organizer']),
      tournament_registrations: new Set(['admin', 'organizer', 'team_manager', 'captain', 'player']),
      platform_settings: new Set(['admin', 'organizer']),
    };
    if (entity && allowedEntityRoles[entity] && !allowedEntityRoles[entity].has(session.role)) {
      return NextResponse.json(
        { success: false, error: 'This role cannot manage the requested entity' },
        { status: 403, headers: corsHeaders(req) }
      );
    }

    const headers = adminHeaders(cfg, {
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    });

    if (entity === 'platform_settings') {
      const allowedHostKeys = new Set([
        'organizer_settings',
        'organizer_sponsors',
        'organizer_ledger_expenses',
        'organizer_rules',
      ]);
      const settingKey = String(key || '').trim();
      if (!settingKey || !/^[a-zA-Z0-9_.-]{1,100}$/.test(settingKey)) {
        return NextResponse.json(
          { success: false, error: 'A valid setting key is required' },
          { status: 400, headers: corsHeaders(req) }
        );
      }
      const isAdmin = role === 'admin';
      const restrictedPrefixes = ['otp_', 'youtube_', 'secret', 'admin_', 'notification_', 'email_'];
      const blockedForNonAdmin = restrictedPrefixes.some((prefix) => settingKey.startsWith(prefix));
      if (!isAdmin && (blockedForNonAdmin || !allowedHostKeys.has(settingKey))) {
        return NextResponse.json(
          { success: false, error: 'This setting is restricted to administrators' },
          { status: 403, headers: corsHeaders(req) }
        );
      }
      if (action === 'get_setting') {
        const res = await fetch(
          `${cfg.url}/rest/v1/platform_settings?key=eq.${encodeURIComponent(settingKey)}&select=value&limit=1`,
          { headers: adminHeaders(cfg), cache: 'no-store' }
        );
        if (!res.ok) {
          return NextResponse.json(
            { success: false, error: await readSupabaseError(res, 'entities/manage get_setting') },
            { status: 502, headers: corsHeaders(req) }
          );
        }
        const rows = await res.json();
        return NextResponse.json(
          { success: true, data: Array.isArray(rows) && rows[0] ? rows[0].value : null },
          { headers: corsHeaders(req) }
        );
      }
      if (action === 'save_setting') {
        const res = await fetch(`${cfg.url}/rest/v1/platform_settings?on_conflict=key`, {
          method: 'POST',
          headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=representation' },
          body: JSON.stringify([{ key: settingKey, value }]),
        });
        if (!res.ok) {
          return NextResponse.json(
            { success: false, error: await readSupabaseError(res, 'entities/manage save_setting') },
            { status: 502, headers: corsHeaders(req) }
          );
        }
        return NextResponse.json({ success: true }, { headers: corsHeaders(req) });
      }
      return NextResponse.json(
        { success: false, error: 'Unsupported settings action' },
        { status: 400, headers: corsHeaders(req) }
      );
    }

    if (!entity || !ENTITY_TABLES[entity]) {
      return NextResponse.json(
        { success: false, error: 'Unsupported entity' },
        { status: 400, headers: corsHeaders(req) }
      );
    }

    const tournamentOwned = async (tournamentId: unknown): Promise<boolean> => {
      if (role === 'admin') return true;
      if (typeof tournamentId !== 'string' || !tournamentId) return false;
      return canManageTournament(cfg, session, tournamentId);
    };

    const organizerTeamScope = async (team: {
      name?: string;
      created_by_account_id?: string | null;
    }): Promise<boolean> => {
      if (role === 'admin') return true;
      if (role !== 'organizer') return false;
      if (team.created_by_account_id && team.created_by_account_id === session.sub) return true;
      if (!team.name) return false;
      const regRes = await fetch(
        `${cfg.url}/rest/v1/tournament_registrations?team_name=eq.${encodeURIComponent(
          String(team.name)
        )}&select=tournament_id&limit=50`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!regRes.ok) return false;
      const regs = await regRes.json();
      for (const reg of Array.isArray(regs) ? regs : []) {
        if (reg?.tournament_id && (await canManageTournament(cfg, session, String(reg.tournament_id)))) {
          return true;
        }
      }
      return false;
    };

    const organizerPlayerScope = async (player: {
      id?: string;
      created_by_account_id?: string | null;
    }): Promise<boolean> => {
      if (role === 'admin') return true;
      if (role !== 'organizer') return false;
      if (player.created_by_account_id && player.created_by_account_id === session.sub) return true;
      if (!player.id) return false;
      const tpRes = await fetch(
        `${cfg.url}/rest/v1/team_players?player_id=eq.${encodeURIComponent(
          player.id
        )}&select=team_id&limit=50`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!tpRes.ok) return false;
      const links = await tpRes.json();
      const teamIds = (Array.isArray(links) ? links : [])
        .map((row: { team_id?: string }) => String(row.team_id || ''))
        .filter(Boolean);
      if (teamIds.length === 0) return false;
      const teamRes = await fetch(
        `${cfg.url}/rest/v1/teams?id=in.(${teamIds
          .map((id: string) => encodeURIComponent(id))
          .join(',')})&select=name&limit=50`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!teamRes.ok) return false;
      const teams = await teamRes.json();
      for (const team of Array.isArray(teams) ? teams : []) {
        if (team?.name && (await organizerTeamScope({ name: String(team.name) }))) return true;
      }
      return false;
    };

    if (action === 'create') {
      const allowedCreateRoles: Record<string, Set<string>> = {
        teams: new Set(['admin', 'organizer', 'team_manager', 'captain']),
        players: new Set(['admin', 'organizer', 'team_manager', 'captain', 'player']),
        matches: new Set(['admin', 'organizer']),
        tournament_registrations: new Set(['admin', 'organizer', 'team_manager', 'captain', 'player']),
      };
      if (!allowedCreateRoles[entity]?.has(role)) {
        return NextResponse.json(
          { success: false, error: 'This role cannot create the requested entity' },
          { status: 403, headers: corsHeaders(req) }
        );
      }
      const clean = sanitizeFields(entity, payload || {});
      if (role !== 'admin') delete clean.organizer_id;
      if (entity === 'teams' || entity === 'players') {
        clean.created_by_account_id = session.sub;
      }
      if (entity === 'players' && role !== 'admin') {
        clean.status = 'active';
      }
      if (entity === 'teams' && ['team_manager', 'captain'].includes(role)) {
        clean.captain_id = session.sub;
        delete clean.manager_id;
      }
      if (entity === 'players' && role === 'player') clean.user_id = session.sub;
      if (entity === 'matches') {
        if (!(await tournamentOwned(clean.tournament_id))) {
          return NextResponse.json(
            { success: false, error: 'You can only create matches for your tournaments' },
            { status: 403, headers: corsHeaders(req) }
          );
        }
        clean.status = 'scheduled';
        delete clean.winner_team_id;
        delete clean.result_summary;
      }
      if (entity === 'tournament_registrations') {
        const targetTournament = clean.tournament_id;
        const tRes = await fetch(
          `${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(String(targetTournament || ''))}&select=id,organizer_id,status&limit=1`,
          { headers: adminHeaders(cfg), cache: 'no-store' }
        );
        const tRows = tRes.ok ? await tRes.json() : [];
        const tournament = Array.isArray(tRows) ? tRows[0] : null;
        if (!tournament) {
          return NextResponse.json(
            { success: false, error: 'Tournament not found' },
            { status: 404, headers: corsHeaders(req) }
          );
        }
        if (role === 'organizer' && !(await canManageTournament(cfg, session, String(targetTournament || '')))) {
          return NextResponse.json(
            { success: false, error: 'You can only manage registrations for your tournaments' },
            { status: 403, headers: corsHeaders(req) }
          );
        }
        if (role !== 'admin') {
          clean.status = 'pending';
          clean.payment_status = 'pending';
        }
      }
      const res = await fetch(`${cfg.url}/rest/v1/${entity}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(clean),
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(res, 'entities/manage create') },
          { status: res.status === 409 ? 409 : 502, headers: corsHeaders(req) }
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
          details: { actor: session.username, role: session.role },
        }),
      }).then((auditRes) => {
        if (!auditRes.ok) console.error('[entities/manage] create audit failed', auditRes.status);
      }).catch((auditErr) => {
        console.error('[entities/manage] create audit failed', auditErr instanceof Error ? auditErr.message : 'unknown');
      });
      if (entity === 'tournament_registrations' && created) {
        sendEmailViaGoogleAppsScript({
          to: getAdminNotificationEmail(),
          subject: `New Team Registration: ${created.team_name || 'Team'} 🏏`,
          title: 'New Team Registration Received',
          message: `Team "${created.team_name || ''}" (Captain: ${created.captain_name || ''}, Phone: ${created.captain_phone || ''}) applied for a tournament.\n\nReview and approve in the CricketMitra Android App.`,
          matchUrl: `${getSiteUrl()}/tournaments`,
        }).catch((mailErr) => {
          console.error('[entities/manage] registration email failed', mailErr instanceof Error ? mailErr.message : 'unknown');
        });
      }
      return NextResponse.json({ success: true, data: created }, { headers: corsHeaders(req) });
    }

    if (action === 'list') {
      if (entity !== 'tournament_registrations') {
        return NextResponse.json(
          { success: false, error: 'Listing is only supported for tournament registrations' },
          { status: 400, headers: corsHeaders(req) }
        );
      }
      if (!['admin', 'organizer', 'team_manager', 'captain', 'player'].includes(role)) {
        return NextResponse.json(
          { success: false, error: 'This role cannot list registrations' },
          { status: 403, headers: corsHeaders(req) }
        );
      }
      let scopeFilter = '';
      if (role === 'organizer') {
        const ids = await getOwnedTournamentIds(cfg, session);
        if (ids.length === 0) {
          return NextResponse.json({ success: true, data: [] }, { headers: corsHeaders(req) });
        }
        scopeFilter = `&tournament_id=in.(${ids.join(',')})`;
      } else if (['team_manager', 'captain', 'player'].includes(role)) {
        // Captains/players may list only registrations they own, matched by
        // verified account phone or name. Never expose other teams' entries.
        let phone = '';
        let name = '';
        try {
          const accRes = await fetch(
            `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(session.sub)}&select=name,username,phone&limit=1`,
            { headers: adminHeaders(cfg), cache: 'no-store' }
          );
          if (accRes.ok) {
            const accRows = await accRes.json();
            const acc = Array.isArray(accRows) ? accRows[0] : null;
            if (acc) {
              phone = String(acc.phone || '');
              name = String(acc.name || '');
              if (!phone && /^[+0-9 -]{10,}$/.test(String(acc.username || ''))) {
                phone = String(acc.username || '');
              }
            }
          }
          if (!phone && !name) {
            const profileRes = await fetch(
              `${cfg.url}/rest/v1/profiles?id=eq.${encodeURIComponent(session.sub)}&select=*&limit=1`,
              { headers: adminHeaders(cfg), cache: 'no-store' }
            );
            if (profileRes.ok) {
              const profileRows = await profileRes.json();
              const profile = Array.isArray(profileRows) ? profileRows[0] : null;
              if (profile) {
                phone = String(profile.phone || '');
                name = String(profile.full_name || profile.name || '');
              }
            }
          }
        } catch (scopeErr: unknown) {
          console.error('[entities/manage] captain scope lookup failed', scopeErr instanceof Error ? scopeErr.message : 'unknown');
        }
        const phoneTail = phone.replace(/\D/g, '').slice(-10);
        const orClauses: string[] = [];
        if (phoneTail.length === 10) {
          orClauses.push(`captain_phone.ilike.*${encodeURIComponent(phoneTail)}*`);
        }
        if (name.trim().length >= 2) {
          orClauses.push(`captain_name.ilike.${encodeURIComponent(name.trim().slice(0, 80))}`);
        }
        if (orClauses.length === 0) {
          return NextResponse.json({ success: true, data: [] }, { headers: corsHeaders(req) });
        }
        scopeFilter = `&or=(${orClauses.join(',')})`;
      }
      const listRes = await fetch(
        `${cfg.url}/rest/v1/tournament_registrations?select=*&order=created_at.desc&limit=500&archived_at=is.null${scopeFilter}`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!listRes.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(listRes, 'entities/manage list') },
          { status: 502, headers: corsHeaders(req) }
        );
      }
      const rows = await listRes.json();
      return NextResponse.json(
        { success: true, data: Array.isArray(rows) ? rows : [] },
        { headers: corsHeaders(req) }
      );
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

      if (entity === 'teams' && session.role === 'organizer') {
        if (!(await organizerTeamScope(row))) {
          return NextResponse.json(
            { success: false, error: 'You can only manage teams you created or that belong to your tournaments' },
            { status: 403, headers: corsHeaders(req) }
          );
        }
      }

      if (entity === 'players' && session.role === 'organizer') {
        if (!(await organizerPlayerScope(row))) {
          return NextResponse.json(
            { success: false, error: 'You can only manage players you created or linked to your tournaments' },
            { status: 403, headers: corsHeaders(req) }
          );
        }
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
        if (['organizer'].includes(session.role) && !tournamentId) {
          return NextResponse.json(
            { success: false, error: 'Tournament assignment is required before this resource can be modified' },
            { status: 403, headers: corsHeaders(req) }
          );
        }
        if (['organizer'].includes(session.role) && tournamentId) {
          if (!(await canManageTournament(cfg, session, String(tournamentId)))) {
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
      if (session.role !== 'admin') {
        delete clean.user_id;
        delete clean.captain_id;
        delete clean.manager_id;
        delete clean.scorer_id;
        delete clean.tournament_id;
        delete clean.created_by_account_id;
        if (entity === 'players') {
          delete clean.status;
        }
        // Preserve organizer ownership for records authorized through their
        // tournament registration when no explicit creator was recorded.
        if (session.role === 'organizer' && ['teams', 'players'].includes(entity)) {
          const ownerRow = await fetchEntityRow(cfg, entity, id, headers);
          if (ownerRow && !ownerRow.created_by_account_id) {
            clean.created_by_account_id = session.sub;
          }
        }
      }
      clean.updated_at = new Date().toISOString();
      const res = await fetch(`${cfg.url}/rest/v1/${entity}?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(clean),
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(res, `entities/manage ${action}`) },
          { status: 502, headers: corsHeaders(req) }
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
                subject: isApproved ? 'Registration approved' : 'Registration update',
                title: isApproved ? 'Registration Approved' : 'Registration Not Approved',
                message: isApproved
                  ? `Your team ${updated.team_name || ''} has been approved.`
                  : `Your team ${updated.team_name || ''} registration was not approved.`,
                matchUrl: `${getSiteUrl()}/tournaments`,
                templateId: isApproved ? 'registration_approved' : 'registration_rejected',
                templateData: {
                  name: updated.captain_name || 'Captain',
                  teamName: updated.team_name || 'Your Team',
                  tournamentName: updated.tournament_name || 'CricketMitra Tournament',
                  reason: clean.notes || clean.status,
                },
              });
            }
          } catch (mailErr) {
            console.error('[entities/manage] registration status email failed', mailErr instanceof Error ? mailErr.message : 'unknown');
          }
        })();
      }
      fetch(`${cfg.url}/rest/v1/audit_logs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: `${entity.toUpperCase()}_UPDATED`,
          entity_type: entity,
          entity_id: id,
          details: { actor: session.username, role: session.role, fields: Object.keys(clean) },
        }),
      }).then((auditRes) => {
        if (!auditRes.ok) console.error('[entities/manage] update audit failed', auditRes.status);
      }).catch((auditErr) => {
        console.error('[entities/manage] update audit failed', auditErr instanceof Error ? auditErr.message : 'unknown');
      });
      return NextResponse.json(
        { success: true, data: updated },
        { headers: corsHeaders(req) }
      );
    }

    if (action === 'delete' || action === 'restore') {
      if (entity === 'players' && !['admin', 'organizer'].includes(session.role)) {
        return NextResponse.json(
          { success: false, error: 'Only admins or authorized organizers can archive or restore players' },
          { status: 403, headers: corsHeaders(req) }
        );
      }
      const isRestore = action === 'restore';
      // Archive first: records remain recoverable and linked history is preserved.
      const patchBody: Record<string, unknown> = {
        archived_at: isRestore ? null : new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      if (entity === 'players') {
        patchBody.status = isRestore ? 'active' : 'inactive';
      }
      const archiveRes = await fetch(`${cfg.url}/rest/v1/${entity}?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(patchBody),
      });
      if (!archiveRes.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(archiveRes, `entities/manage ${action}`) },
          { status: 502, headers: corsHeaders(req) }
        );
      }
      const auditAction = `${entity.toUpperCase()}_${isRestore ? 'RESTORED' : 'ARCHIVED'}`;
      fetch(`${cfg.url}/rest/v1/audit_logs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: auditAction,
          entity_type: entity,
          entity_id: id,
          details: { actor: session.username, role: session.role, archived: !isRestore, restored: isRestore },
        }),
      }).then((auditRes) => {
        if (!auditRes.ok) console.error('[entities/manage] lifecycle audit failed', auditRes.status);
      }).catch((auditErr) => {
        console.error('[entities/manage] lifecycle audit failed', auditErr instanceof Error ? auditErr.message : 'unknown');
      });
      return NextResponse.json(
        isRestore ? { success: true, restored: true } : { success: true, archived: true },
        { headers: corsHeaders(req) }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Unsupported action' },
      { status: 400, headers: corsHeaders(req) }
    );
  } catch (err: unknown) {
    console.error('[entities/manage]', err instanceof Error ? err.message : 'Unexpected error');
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500, headers: corsHeaders(req) }
    );
  }
}
