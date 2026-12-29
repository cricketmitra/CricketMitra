import { NextRequest, NextResponse } from 'next/server';
import { sendEmailViaGoogleAppsScript } from '../../../../lib/notificationEngine';
import { adminHeaders, authorizeRequest, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../../lib/apiAuth';
import {
  canManageTournament,
  getOwnedTournamentIds,
} from '../../../../lib/tournamentOwnership';
import { getSiteUrl, getAdminNotificationEmail } from '../../../../lib/siteConfig';
import {
  generateGroupFixtures,
  generateKnockoutFixturesFromTeams,
  generateNextKnockoutRound,
  generateRoundRobinFixtures,
  validateFixtureInput,
  fixturePairKey,
  type FixtureTeam,
} from '@cricketmitra/shared';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
    'venue',
    'match_date',
    'overs',
    'match_type',
    'ball_type',
    'scorer_id',
    'scorer_name',
    'youtube_live_url',
    'youtube_stream_url',
    'result_type',
    'updated_at',
  ]),
  tournament_registrations: new Set([
    'tournament_id',
    'team_id',
    'team_name',
    'captain_name',
    'captain_phone',
    'city_village',
    'logo_url',
    'utr_number',
    'amount_paid',
    'payment_status',
    'payment_method',
    'squad',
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
  if (table === 'players') {
    if (typeof clean.full_name === 'string') clean.full_name = clean.full_name.trim().toUpperCase();
    if (typeof clean.city === 'string') clean.city = clean.city.trim().toUpperCase();
  }
  if (table === 'teams') {
    if (typeof clean.name === 'string') clean.name = clean.name.trim().toUpperCase();
    if (typeof clean.city === 'string') clean.city = clean.city.trim().toUpperCase();
    if (typeof clean.short_name === 'string') clean.short_name = clean.short_name.trim().toUpperCase();
  }
  if (table === 'tournament_registrations') {
    if (typeof clean.team_name === 'string') clean.team_name = clean.team_name.trim().toUpperCase();
    if (typeof clean.city_village === 'string') clean.city_village = clean.city_village.trim().toUpperCase();
    if (Array.isArray(clean.squad_members)) {
      clean.squad_members = clean.squad_members.map((m: any) =>
        m && typeof m === 'object' && typeof m.name === 'string'
          ? { ...m, name: m.name.trim().toUpperCase() }
          : m
      );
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

    const { entity, action, id, payload: rawPayload, data: legacyData, key, value } = body as {
      entity?: string;
      action?:
        | 'create'
        | 'update'
        | 'delete'
        | 'delete_permanent'
        | 'restore'
        | 'list'
        | 'get_setting'
        | 'save_setting'
        | 'generate_fixtures'
        | 'advance_knockout';
      id?: string;
      payload?: Record<string, any>;
      data?: Record<string, any>;
      key?: string;
      value?: any;
    };
    const payload = rawPayload ?? legacyData;

    const allowedEntityRoles: Record<string, Set<string>> = {
      teams: new Set(['admin', 'organizer', 'team_manager', 'captain']),
      players: new Set(['admin', 'organizer', 'team_manager', 'captain', 'player']),
      matches: new Set(['admin', 'organizer', 'scorer']),
      tournament_registrations: new Set(['admin', 'organizer', 'team_manager', 'captain', 'player', 'scorer']),
      platform_settings: new Set(['admin', 'organizer']),
    };
    if (entity && allowedEntityRoles[entity] && !allowedEntityRoles[entity].has(session.role)) {
      return NextResponse.json(
        { success: false, error: 'This role cannot manage the requested entity' },
        { status: 403, headers: corsHeaders(req) }
      );
    }
    // Scorers may create matches (assigned tournament) and update assigned matches, never delete/restore or generate bulk fixtures.
    if (entity === 'matches' && session.role === 'scorer' && !['create', 'update', 'list'].includes(String(action || ''))) {
      return NextResponse.json(
        { success: false, error: 'Scorers cannot delete or restore matches' },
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
      // Organizer-scoped keys are namespaced per authenticated account so one
      // organizer can never read or overwrite another organizer's ledger,
      // sponsors, settings, or rules.
      const persistedKey = isAdmin ? settingKey : `${settingKey}__${session.sub}`;
      if (action === 'get_setting') {
        const res = await fetch(
          `${cfg.url}/rest/v1/platform_settings?key=eq.${encodeURIComponent(persistedKey)}&select=value&limit=1`,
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
          body: JSON.stringify([{ key: persistedKey, value }]),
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

    const validateTournamentTeams = async (
      tournamentId: string,
      teamAId: string,
      teamBId: string,
      ensureMembership = false
    ): Promise<{ valid: boolean; error?: string }> => {
      if (!validateFixtureInput({ teamAId, teamBId }).valid) {
        return { valid: false, error: 'A team cannot play against itself.' };
      }
      const existingRes = await fetch(
        `${cfg.url}/rest/v1/matches?tournament_id=eq.${encodeURIComponent(tournamentId)}&archived_at=is.null&select=team_a_id,team_b_id&limit=1000`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      const existingRows = existingRes.ok ? await existingRes.json() : [];
      const existingPairKeys = (Array.isArray(existingRows) ? existingRows : [])
        .map((row: any) => fixturePairKey(String(row.team_a_id || ''), String(row.team_b_id || '')));
      const pairCheck = validateFixtureInput({ teamAId, teamBId, existingPairKeys });
      if (!pairCheck.valid) return { valid: false, error: pairCheck.error };

      const ttRes = await fetch(
        `${cfg.url}/rest/v1/tournament_teams?tournament_id=eq.${encodeURIComponent(tournamentId)}&select=team_id&limit=500`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      const ttRows = ttRes.ok ? await ttRes.json() : [];
      const allowed = new Set<string>(
        (Array.isArray(ttRows) ? ttRows : []).map((r: any) => String(r.team_id || '')).filter(Boolean)
      );
      if (!allowed.has(teamAId) || !allowed.has(teamBId)) {
        // Also accept teams that have an approved registration for this tournament.
        const regRes = await fetch(
          `${cfg.url}/rest/v1/tournament_registrations?tournament_id=eq.${encodeURIComponent(tournamentId)}&status=eq.approved&archived_at=is.null&select=team_id,team_name&limit=500`,
          { headers: adminHeaders(cfg), cache: 'no-store' }
        );
        const regRows = regRes.ok ? await regRes.json() : [];
        const names = new Set(
          (Array.isArray(regRows) ? regRows : []).map((r: any) => String(r.team_name || '').trim().toLowerCase()).filter(Boolean)
        );
        for (const r of Array.isArray(regRows) ? regRows : []) {
          if (r.team_id) allowed.add(String(r.team_id));
        }
        const missing = [teamAId, teamBId].filter((id) => !allowed.has(id));
        if (missing.length > 0) {
          const tRes = await fetch(
            `${cfg.url}/rest/v1/teams?id=in.(${missing.map((id) => encodeURIComponent(id)).join(',')})&select=id,name`,
            { headers: adminHeaders(cfg), cache: 'no-store' }
          );
          const tRows = tRes.ok ? await tRes.json() : [];
          if (Array.isArray(tRows)) {
            for (const team of tRows) {
              if (names.has(String(team.name || '').trim().toLowerCase())) {
                allowed.add(String(team.id));
              }
            }
          }
        }
      }
      if (!allowed.has(teamAId) || !allowed.has(teamBId)) {
        return { valid: false, error: 'Both teams must belong to this tournament.' };
      }
      if (ensureMembership) {
        const toAdd = [teamAId, teamBId].filter((id) => {
          return !Array.from(new Set((Array.isArray(ttRows) ? ttRows : []).map((r: any) => String(r.team_id || '')))).includes(id);
        });
        for (const teamId of toAdd) {
          await fetch(`${cfg.url}/rest/v1/tournament_teams?on_conflict=tournament_id,team_id`, {
            method: 'POST',
            headers: adminHeaders(cfg, {
              'Content-Type': 'application/json',
              Prefer: 'resolution=ignore-duplicates,return=minimal',
            }),
            body: JSON.stringify([{ tournament_id: tournamentId, team_id: teamId, group_name: 'A' }]),
          }).catch(() => null);
        }
      }
      return { valid: true };
    };

    const validateScorerAssignment = async (
      scorerId: unknown
    ): Promise<{ valid: boolean; error?: string; name?: string }> => {
      if (scorerId === null || scorerId === undefined || scorerId === '') return { valid: true };
      const id = String(scorerId);
      if (!UUID_RE.test(id)) return { valid: false, error: 'Invalid scorer assignment' };
      const res = await fetch(
        `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(id)}&select=id,role,name,status,archived_at&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      const rows = res.ok ? await res.json() : [];
      const account = Array.isArray(rows) ? rows[0] : null;
      if (
        !account ||
        account.archived_at ||
        String(account.status || 'active') !== 'active' ||
        String(account.role || '').toLowerCase() !== 'scorer'
      ) {
        return { valid: false, error: 'Scorer must be an active scorer account' };
      }
      return { valid: true, name: String(account.name || '') };
    };

    if (action === 'advance_knockout') {
      if (!['admin', 'organizer'].includes(role) || entity !== 'matches') {
        return NextResponse.json(
          { success: false, error: 'Only organizers/admins can advance knockout rounds' },
          { status: 403, headers: corsHeaders(req) }
        );
      }
      const input = (payload || {}) as Record<string, any>;
      const tournamentId = String(input.tournamentId || input.tournament_id || '').trim();
      if (!UUID_RE.test(tournamentId)) {
        return NextResponse.json(
          { success: false, error: 'Valid tournamentId is required' },
          { status: 400, headers: corsHeaders(req) }
        );
      }
      if (!(await tournamentOwned(tournamentId))) {
        return NextResponse.json(
          { success: false, error: 'You can only advance brackets for your tournaments' },
          { status: 403, headers: corsHeaders(req) }
        );
      }
      const tRes = await fetch(
        `${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(tournamentId)}&select=id,venue_name,overs,match_type,ball_type&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      const tRows = tRes.ok ? await tRes.json() : [];
      const tournament = Array.isArray(tRows) ? tRows[0] : null;
      if (!tournament?.id) {
        return NextResponse.json({ success: false, error: 'Tournament not found' }, { status: 404, headers: corsHeaders(req) });
      }
      const mRes = await fetch(
        `${cfg.url}/rest/v1/matches?tournament_id=eq.${encodeURIComponent(tournamentId)}&archived_at=is.null&select=id,match_number,round_name,status,winner_team_id,team_a_id,team_b_id&order=match_number.asc&limit=500`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!mRes.ok) {
        return NextResponse.json({ success: false, error: await readSupabaseError(mRes, 'advance_knockout matches') }, { status: 502, headers: corsHeaders(req) });
      }
      const existingMatches = (await mRes.json()) as Array<Record<string, any>>;
      const teamIds = Array.from(
        new Set(
          existingMatches
            .flatMap((m) => [String(m.winner_team_id || ''), String(m.team_a_id || ''), String(m.team_b_id || '')])
            .filter((id) => UUID_RE.test(id))
        )
      );
      const teamsById: Record<string, FixtureTeam> = {};
      if (teamIds.length > 0) {
        const tmRes = await fetch(
          `${cfg.url}/rest/v1/teams?id=in.(${teamIds.map((id) => encodeURIComponent(id)).join(',')})&select=id,name,short_name`,
          { headers: adminHeaders(cfg), cache: 'no-store' }
        );
        const tmRows = tmRes.ok ? await tmRes.json() : [];
        for (const t of Array.isArray(tmRows) ? tmRows : []) {
          if (t?.id) teamsById[String(t.id)] = { id: String(t.id), name: String(t.name || 'Team'), short_name: t.short_name || null };
        }
      }
      const nextNum =
        existingMatches.reduce((max, m) => Math.max(max, Number(m.match_number || 0)), 0) + 1;
      const existingPairs = new Set(
        existingMatches.map((m) => fixturePairKey(String(m.team_a_id || ''), String(m.team_b_id || '')))
      );
      const nextRound = generateNextKnockoutRound(existingMatches, teamsById, { startNumber: nextNum })
        .filter((fx) => !existingPairs.has(fixturePairKey(fx.team_a_id, fx.team_b_id)));
      if (nextRound.length === 0) {
        return NextResponse.json(
          { success: true, data: { created: 0, matches: [], message: 'No completed knockout round ready to advance.' } },
          { headers: corsHeaders(req) }
        );
      }
      const nowIso = new Date().toISOString();
      const rows = nextRound.map((fx) => ({
        tournament_id: tournamentId,
        match_number: fx.match_number,
        round_name: fx.round_name,
        team_a_id: fx.team_a_id,
        team_b_id: fx.team_b_id,
        venue: tournament.venue_name || 'Cricket Ground',
        match_date: nowIso,
        overs: Number(tournament.overs || 20),
        match_type: tournament.match_type || 'T20',
        ball_type: tournament.ball_type || 'green_tennis',
        status: 'scheduled',
        created_at: nowIso,
        updated_at: nowIso,
      }));
      const insRes = await fetch(`${cfg.url}/rest/v1/matches`, {
        method: 'POST',
        headers,
        body: JSON.stringify(rows),
      });
      if (!insRes.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(insRes, 'advance_knockout insert') },
          { status: 502, headers: corsHeaders(req) }
        );
      }
      const created = await insRes.json();
      fetch(`${cfg.url}/rest/v1/audit_logs`, {
        method: 'POST',
        headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify({
          user_id: UUID_RE.test(session.sub) ? session.sub : null,
          action: 'KNOCKOUT_ROUND_ADVANCED',
          entity_type: 'tournaments',
          entity_id: tournamentId,
          details: {
            actor: session.username,
            role: session.role,
            createdCount: Array.isArray(created) ? created.length : rows.length,
            rounds: nextRound.map((fx) => fx.round_name),
          },
        }),
      }).catch((auditErr) => {
        console.error('[entities/manage] advance_knockout audit failed', auditErr instanceof Error ? auditErr.message : 'unknown');
      });
      return NextResponse.json(
        { success: true, data: { created: rows.length, matches: created } },
        { headers: corsHeaders(req) }
      );
    }

    if (action === 'generate_fixtures') {
      if (!['admin', 'organizer'].includes(role) || entity !== 'matches') {
        return NextResponse.json(
          { success: false, error: 'Only organizers/admins can generate fixtures' },
          { status: 403, headers: corsHeaders(req) }
        );
      }
      const input = (payload || {}) as Record<string, any>;
      const tournamentId = String(input.tournamentId || input.tournament_id || '');
      if (!UUID_RE.test(tournamentId)) {
        return NextResponse.json(
          { success: false, error: 'Valid tournamentId is required' },
          { status: 400, headers: corsHeaders(req) }
        );
      }
      if (!(await tournamentOwned(tournamentId))) {
        return NextResponse.json(
          { success: false, error: 'You can only generate fixtures for your tournaments' },
          { status: 403, headers: corsHeaders(req) }
        );
      }
      const mode = String(input.mode || 'league').trim().toLowerCase();
      if (!['league', 'group', 'knockout'].includes(mode)) {
        return NextResponse.json(
          { success: false, error: 'Unsupported fixture mode' },
          { status: 400, headers: corsHeaders(req) }
        );
      }
      const tRes = await fetch(
        `${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(tournamentId)}&select=id,name,venue_name,overs,match_type,ball_type,start_date&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      const tRows = tRes.ok ? await tRes.json() : [];
      const tournament = Array.isArray(tRows) ? tRows[0] : null;
      if (!tournament?.id) {
        return NextResponse.json(
          { success: false, error: 'Tournament not found' },
          { status: 404, headers: corsHeaders(req) }
        );
      }

      // Build allowed team list from tournament_teams plus approved registrations.
      const teamMap = new Map<string, FixtureTeam>();
      const ttRes = await fetch(
        `${cfg.url}/rest/v1/tournament_teams?tournament_id=eq.${encodeURIComponent(tournamentId)}&select=team_id,teams(id,name,short_name)&limit=500`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (ttRes.ok) {
        const rows = await ttRes.json();
        if (Array.isArray(rows)) {
          for (const row of rows) {
            const team = (row as any).teams;
            if (team?.id) teamMap.set(String(team.id), { id: String(team.id), name: String(team.name || 'Team'), short_name: team.short_name || null });
          }
        }
      }
      if (teamMap.size < 2) {
        const regRes = await fetch(
          `${cfg.url}/rest/v1/tournament_registrations?tournament_id=eq.${encodeURIComponent(tournamentId)}&status=eq.approved&archived_at=is.null&select=team_name,team_id&order=created_at.asc&limit=200`,
          { headers: adminHeaders(cfg), cache: 'no-store' }
        );
        const regRows = regRes.ok ? await regRes.json() : [];
        for (const reg of Array.isArray(regRows) ? regRows : []) {
          const name = String(reg.team_name || '').trim().toUpperCase();
          if (!name) continue;
          let teamId = String(reg.team_id || '');
          if (!UUID_RE.test(teamId)) {
            const findRes = await fetch(
              `${cfg.url}/rest/v1/teams?name=eq.${encodeURIComponent(name)}&archived_at=is.null&select=id,name,short_name&limit=1`,
              { headers: adminHeaders(cfg), cache: 'no-store' }
            );
            const found = findRes.ok ? await findRes.json() : [];
            teamId = Array.isArray(found) && found[0]?.id ? String(found[0].id) : '';
            if (!teamId) {
              const createTeamRes = await fetch(`${cfg.url}/rest/v1/teams`, {
                method: 'POST',
                headers,
                body: JSON.stringify({
                  name: name.slice(0, 120),
                  short_name: name.replace(/[^a-zA-Z0-9\s]/g, '').split(/\s+/).filter(Boolean).map((w) => w[0]).join('').toUpperCase().slice(0, 4) || 'TM',
                  slug: `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'team'}-${Date.now().toString(36)}`,
                  city: 'LOCAL GROUND',
                  created_by_account_id: session.sub,
                }),
              });
              const createdRows = createTeamRes.ok ? await createTeamRes.json() : [];
              teamId = Array.isArray(createdRows) && createdRows[0]?.id ? String(createdRows[0].id) : '';
              if (teamId) {
                await fetch(`${cfg.url}/rest/v1/tournament_teams?on_conflict=tournament_id,team_id`, {
                  method: 'POST',
                  headers: { ...headers, Prefer: 'resolution=ignore-duplicates,return=minimal' },
                  body: JSON.stringify([{ tournament_id: tournamentId, team_id: teamId, group_name: 'A' }]),
                }).catch(() => null);
              }
            }
          }
          if (teamId && !teamMap.has(teamId)) {
            teamMap.set(teamId, { id: teamId, name, short_name: null });
          }
        }
      }
      const teams = [...teamMap.values()];
      if (teams.length < 2) {
        return NextResponse.json(
          { success: false, error: 'At least 2 approved/registered teams are required' },
          { status: 400, headers: corsHeaders(req) }
        );
      }
      const existingRes = await fetch(
        `${cfg.url}/rest/v1/matches?tournament_id=eq.${encodeURIComponent(tournamentId)}&archived_at=is.null&select=match_number,team_a_id,team_b_id&order=match_number.desc&limit=1000`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      const existingMatches = existingRes.ok ? await existingRes.json() : [];
      const existingList = Array.isArray(existingMatches) ? existingMatches : [];
      const existingPairs = new Set(
        existingList.map((m: any) => fixturePairKey(String(m.team_a_id || ''), String(m.team_b_id || '')))
      );
      const nextNumber =
        existingList.reduce((max: number, m: any) => Math.max(max, Number(m.match_number || 0)), 0) + 1;
      const doubleRoundRobin = Boolean(input.doubleRoundRobin || input.double_round_robin);
      let fixtures =
        mode === 'league'
          ? generateRoundRobinFixtures(teams, { doubleRoundRobin, startNumber: nextNumber })
          : mode === 'group'
          ? generateGroupFixtures(teams, {
              groupsCount: Number(input.groupsCount || input.groups_count || 2),
              doubleRoundRobin,
              startNumber: nextNumber,
            })
          : generateKnockoutFixturesFromTeams(teams, { startNumber: nextNumber });
      fixtures = fixtures.filter((fx) => !existingPairs.has(fixturePairKey(fx.team_a_id, fx.team_b_id)));
      if (fixtures.length === 0) {
        return NextResponse.json(
          { success: true, data: { created: 0, matches: [] } },
          { headers: corsHeaders(req) }
        );
      }
      const date = tournament.start_date
        ? `${String(tournament.start_date)}T09:00:00+05:30`
        : new Date().toISOString();
      const rows = fixtures.map((fx) => ({
        tournament_id: tournamentId,
        match_number: fx.match_number,
        round_name: fx.round_name,
        team_a_id: fx.team_a_id,
        team_b_id: fx.team_b_id,
        venue: tournament.venue_name || 'Cricket Ground',
        match_date: date,
        overs: Number(tournament.overs || 20),
        match_type: tournament.match_type || 'T20',
        ball_type: tournament.ball_type || 'green_tennis',
        status: 'scheduled',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }));
      const insRes = await fetch(`${cfg.url}/rest/v1/matches`, {
        method: 'POST',
        headers,
        body: JSON.stringify(rows),
      });
      if (!insRes.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(insRes, 'entities/manage generate_fixtures') },
          { status: 502, headers: corsHeaders(req) }
        );
      }
      const created = await insRes.json();
      fetch(`${cfg.url}/rest/v1/audit_logs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'FIXTURES_GENERATED',
          entity_type: 'matches',
          entity_id: tournamentId,
          details: { actor: session.username, role, mode, count: rows.length },
        }),
      }).catch(() => null);
      return NextResponse.json(
        { success: true, data: { created: rows.length, matches: Array.isArray(created) ? created : [] } },
        { headers: corsHeaders(req) }
      );
    }

    if (action === 'create') {
      const allowedCreateRoles: Record<string, Set<string>> = {
        teams: new Set(['admin', 'organizer', 'team_manager', 'captain']),
        players: new Set(['admin', 'organizer', 'team_manager', 'captain', 'player']),
        matches: new Set(['admin', 'organizer', 'scorer']),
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
        const targetTid = String(clean.tournament_id || '').trim();
        let allowed = await tournamentOwned(targetTid);
        if (!allowed && role === 'scorer' && UUID_RE.test(targetTid)) {
          try {
            const scRes = await fetch(
              `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(session.sub)}&select=id,tournament_id,name&limit=1`,
              { headers: adminHeaders(cfg), cache: 'no-store' }
            );
            const scRows = scRes.ok ? await scRes.json() : [];
            const sc = Array.isArray(scRows) ? scRows[0] : null;
            if (sc && String(sc.tournament_id || '') === targetTid) {
              allowed = true;
            } else {
              const exM = await fetch(
                `${cfg.url}/rest/v1/matches?tournament_id=eq.${encodeURIComponent(targetTid)}&scorer_id=eq.${encodeURIComponent(session.sub)}&select=id&limit=1`,
                { headers: adminHeaders(cfg), cache: 'no-store' }
              );
              const exMRows = exM.ok ? await exM.json() : [];
              if (Array.isArray(exMRows) && exMRows.length > 0) allowed = true;
            }
            if (allowed) {
              clean.scorer_id = session.sub;
              if (sc?.name) clean.scorer_name = String(sc.name);
            }
          } catch {
            allowed = false;
          }
        }
        if (!allowed) {
          return NextResponse.json(
            { success: false, error: 'You can only create matches for your assigned tournament(s)' },
            { status: 403, headers: corsHeaders(req) }
          );
        }
        const teamAId = String(clean.team_a_id || '');
        const teamBId = String(clean.team_b_id || '');
        if (!UUID_RE.test(teamAId) || !UUID_RE.test(teamBId)) {
          return NextResponse.json(
            { success: false, error: 'Valid team_a_id and team_b_id are required' },
            { status: 400, headers: corsHeaders(req) }
          );
        }
        const teamValidation = await validateTournamentTeams(
          String(clean.tournament_id),
          teamAId,
          teamBId,
          true
        );
        if (!teamValidation.valid) {
          return NextResponse.json(
            { success: false, error: teamValidation.error || 'Invalid fixture teams' },
            { status: 400, headers: corsHeaders(req) }
          );
        }
        // Prevent creating a duplicate match in the same tournament & stage until the existing match is deleted/archived
        const normRound = String(clean.round_name || '').trim().toUpperCase();
        const dupRes = await fetch(
          `${cfg.url}/rest/v1/matches?tournament_id=eq.${encodeURIComponent(targetTid)}&archived_at=is.null&or=(and(team_a_id.eq.${encodeURIComponent(teamAId)},team_b_id.eq.${encodeURIComponent(teamBId)}),and(team_a_id.eq.${encodeURIComponent(teamBId)},team_b_id.eq.${encodeURIComponent(teamAId)}))&select=id,round_name,status`,
          { headers: adminHeaders(cfg), cache: 'no-store' }
        );
        if (dupRes.ok) {
          const dupRows = (await dupRes.json()) as Array<{ id?: string; round_name?: string; status?: string }>;
          const conflict = (Array.isArray(dupRows) ? dupRows : []).find(
            (r) => String(r.round_name || '').trim().toUpperCase() === normRound
          );
          if (conflict) {
            return NextResponse.json(
              {
                success: false,
                duplicateMatch: true,
                existingMatchId: conflict.id,
                error: 'Ye match pehle se bana hua hai! Dobara create karne se pehle purana match delete karein.',
              },
              { status: 409, headers: corsHeaders(req) }
            );
          }
        }
        // In a knockout tournament, permanently block scheduling knocked-out (eliminated) teams
        try {
          const tFmtRes = await fetch(
            `${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(targetTid)}&select=format&limit=1`,
            { headers: adminHeaders(cfg), cache: 'no-store' }
          );
          const tFmtRows = tFmtRes.ok ? await tFmtRes.json() : [];
          const tFmt = String(Array.isArray(tFmtRows) ? tFmtRows[0]?.format || '' : '').toLowerCase();
          if (tFmt.includes('knockout')) {
            const lostRes = await fetch(
              `${cfg.url}/rest/v1/matches?tournament_id=eq.${encodeURIComponent(targetTid)}&archived_at=is.null&status=eq.completed&winner_team_id=not.is.null&or=(team_a_id.eq.${encodeURIComponent(teamAId)},team_b_id.eq.${encodeURIComponent(teamBId)},team_a_id.eq.${encodeURIComponent(teamBId)},team_b_id.eq.${encodeURIComponent(teamAId)})&select=team_a_id,team_b_id,winner_team_id`,
              { headers: adminHeaders(cfg), cache: 'no-store' }
            );
            if (lostRes.ok) {
              const lostRows = (await lostRes.json()) as Array<{ team_a_id?: string; team_b_id?: string; winner_team_id?: string }>;
              const eliminatedIds = new Set<string>();
              for (const mr of Array.isArray(lostRows) ? lostRows : []) {
                const w = String(mr.winner_team_id || '');
                const a = String(mr.team_a_id || '');
                const b = String(mr.team_b_id || '');
                if (w && a && b) {
                  if (w === a) eliminatedIds.add(b);
                  else if (w === b) eliminatedIds.add(a);
                }
              }
              if (eliminatedIds.has(teamAId) || eliminatedIds.has(teamBId)) {
                return NextResponse.json(
                  {
                    success: false,
                    error: 'Knocked-out team ka match create nahi ho sakta! Sirf eligible (jeeti hui) teams select karein.',
                  },
                  { status: 409, headers: corsHeaders(req) }
                );
              }
            }
          }
        } catch {
          // Non-fatal fallback: UI already filters out eliminated teams
        }
        const scorerValidation = await validateScorerAssignment(clean.scorer_id);
        if (!scorerValidation.valid) {
          return NextResponse.json(
            { success: false, error: scorerValidation.error || 'Invalid scorer assignment' },
            { status: 400, headers: corsHeaders(req) }
          );
        }
        if (clean.scorer_id && scorerValidation.name) clean.scorer_name = scorerValidation.name;
        clean.status = 'scheduled';
        delete clean.winner_team_id;
        delete clean.result_type;
      }
      if (entity === 'tournament_registrations') {
        const targetTournament = clean.tournament_id;
        const tRes = await fetch(
          `${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(String(targetTournament || ''))}&select=id,organizer_id,status,archived_at&limit=1`,
          { headers: adminHeaders(cfg), cache: 'no-store' }
        );
        const tRows = tRes.ok ? await tRes.json() : [];
        const tournament = Array.isArray(tRows) ? tRows[0] : null;
        if (!tournament || tournament.archived_at) {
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
        if (!['admin', 'organizer'].includes(role) && String(tournament.status || '') !== 'registration_open') {
          return NextResponse.json(
            { success: false, error: 'Registration is not open for this tournament' },
            { status: 409, headers: corsHeaders(req) }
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

    if (entity === 'tournament_registrations' && role === 'scorer' && action !== 'list') {
      return NextResponse.json(
        { success: false, error: 'Scorers have read-only access to team registrations' },
        { status: 403, headers: corsHeaders(req) }
      );
    }

    // Registration approval/payment/squad edits and removals are restricted to
    // admins and the owning organizer. Players, captains, and team managers may
    // only submit a pending self-registration through `create`.
    if (
      entity === 'tournament_registrations' &&
      ['update', 'delete', 'restore', 'delete_permanent'].includes(String(action)) &&
      !['admin', 'organizer'].includes(role)
    ) {
      return NextResponse.json(
        { success: false, error: 'Only admins or tournament organizers can modify registrations' },
        { status: 403, headers: corsHeaders(req) }
      );
    }

    if (action === 'list') {
      if (entity !== 'tournament_registrations') {
        return NextResponse.json(
          { success: false, error: 'Listing is only supported for tournament registrations' },
          { status: 400, headers: corsHeaders(req) }
        );
      }
      if (!['admin', 'organizer', 'team_manager', 'captain', 'player', 'scorer'].includes(role)) {
        return NextResponse.json(
          { success: false, error: 'This role cannot list registrations' },
          { status: 403, headers: corsHeaders(req) }
        );
      }
      let scopeFilter = '';
      if (role === 'scorer') {
        const tIds = new Set<string>();
        const [accRes, mRes] = await Promise.all([
          fetch(
            `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(session.sub)}&role=eq.scorer&status=eq.active&archived_at=is.null&select=tournament_id,organizer_id&limit=1`,
            { headers: adminHeaders(cfg), cache: 'no-store' }
          ),
          fetch(
            `${cfg.url}/rest/v1/matches?scorer_id=eq.${encodeURIComponent(session.sub)}&archived_at=is.null&select=tournament_id&limit=100`,
            { headers: adminHeaders(cfg), cache: 'no-store' }
          ),
        ]);
        if (accRes.ok) {
          const accRows = (await accRes.json()) as Array<{ tournament_id?: string | null; organizer_id?: string | null }>;
          const acc = Array.isArray(accRows) ? accRows[0] : null;
          if (acc?.tournament_id) tIds.add(String(acc.tournament_id));
          if (acc?.organizer_id) {
            const ownedIds = await getOwnedTournamentIds(cfg, { role: 'organizer', sub: String(acc.organizer_id), username: session.username } as any);
            for (const tid of ownedIds) tIds.add(tid);
          }
        }
        if (mRes.ok) {
          const mRows = (await mRes.json()) as Array<{ tournament_id?: string | null }>;
          for (const m of Array.isArray(mRows) ? mRows : []) {
            if (m?.tournament_id) tIds.add(String(m.tournament_id));
          }
        }
        if (tIds.size === 0) {
          return NextResponse.json({ success: true, data: [] }, { headers: corsHeaders(req) });
        }
        scopeFilter = `&status=eq.approved&tournament_id=in.(${Array.from(tIds).map((id) => encodeURIComponent(id)).join(',')})`;
      } else if (role === 'organizer') {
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
        // Match only the caller's verified phone number; do not fall back to
        // name substrings, which can expose another team's registration.
        if (phoneTail.length === 10) {
          scopeFilter = `&captain_phone=ilike.*${encodeURIComponent(phoneTail)}*`;
        } else {
          return NextResponse.json({ success: true, data: [] }, { headers: corsHeaders(req) });
        }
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
      let list = Array.isArray(rows) ? rows : [];
      if (['team_manager', 'captain', 'player'].includes(role) && list.length > 0) {
        let callerPhone = '';
        try {
          const accRes = await fetch(
            `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(session.sub)}&select=phone,username&limit=1`,
            { headers: adminHeaders(cfg), cache: 'no-store' }
          );
          const accRows = accRes.ok ? await accRes.json() : [];
          const acc = Array.isArray(accRows) ? accRows[0] : null;
          callerPhone = String(acc?.phone || acc?.username || '').replace(/\D/g, '');
        } catch {
          callerPhone = '';
        }
        const tail = callerPhone.slice(-10);
        list = list.filter((r: any) => {
          const rowDigits = String(r?.captain_phone || '').replace(/\D/g, '');
          return tail.length === 10 && rowDigits.slice(-10) === tail;
        });
      }
      // Enrich with tournament name (tournament_registrations has no such column).
      const tournamentIdSet = new Set(list.map((r: any) => String(r.tournament_id || '')).filter(Boolean));
      const nameById = new Map<string, string>();
      if (tournamentIdSet.size > 0) {
        const tRes = await fetch(
          `${cfg.url}/rest/v1/tournaments?id=in.(${[...tournamentIdSet]
            .map((id) => encodeURIComponent(id))
            .join(',')})&select=id,name`,
          { headers: adminHeaders(cfg), cache: 'no-store' }
        );
        if (tRes.ok) {
          const tRows = await tRes.json();
          if (Array.isArray(tRows)) {
            for (const t of tRows) nameById.set(String(t.id), String(t.name || ''));
          }
        }
      }
      return NextResponse.json(
        {
          success: true,
          data: list.map((r: any) => ({
            ...r,
            tournament_name: nameById.get(String(r.tournament_id || '')) || '',
          })),
        },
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
      if (entity === 'matches') {
        const scorerValidation = await validateScorerAssignment(clean.scorer_id);
        if (!scorerValidation.valid) {
          return NextResponse.json(
            { success: false, error: scorerValidation.error || 'Invalid scorer assignment' },
            { status: 400, headers: corsHeaders(req) }
          );
        }
        if (clean.scorer_id && scorerValidation.name) clean.scorer_name = scorerValidation.name;
        if (clean.team_a_id !== undefined || clean.team_b_id !== undefined) {
          const teamAId = String(clean.team_a_id || '');
          const teamBId = String(clean.team_b_id || '');
          if ((clean.team_a_id !== undefined && !UUID_RE.test(clean.team_a_id ? String(clean.team_a_id) : '')) ||
              (clean.team_b_id !== undefined && !UUID_RE.test(clean.team_b_id ? String(clean.team_b_id) : ''))) {
            return NextResponse.json(
              { success: false, error: 'Valid team ids are required' },
              { status: 400, headers: corsHeaders(req) }
            );
          }
          if (teamAId && teamBId && teamAId === teamBId) {
            return NextResponse.json(
              { success: false, error: 'A team cannot play against itself.' },
              { status: 400, headers: corsHeaders(req) }
            );
          }
        }
      }
      if (session.role !== 'admin') {
        delete clean.user_id;
        delete clean.captain_id;
        delete clean.manager_id;
        if (!(session.role === 'organizer' && entity === 'matches')) {
          delete clean.scorer_id;
        }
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
        if (clean.status === 'approved' && updated.tournament_id) {
          try {
            const teamName = String(updated.team_name || '').trim();
            let linkedTeamId = updated.team_id && UUID_RE.test(String(updated.team_id)) ? String(updated.team_id) : '';
            if (!linkedTeamId && teamName) {
              const findTeamRes = await fetch(
                `${cfg.url}/rest/v1/teams?name=ilike.${encodeURIComponent(teamName)}&archived_at=is.null&select=id&limit=1`,
                { headers: adminHeaders(cfg), cache: 'no-store' }
              );
              const foundTeams = findTeamRes.ok ? await findTeamRes.json() : [];
              linkedTeamId = Array.isArray(foundTeams) && foundTeams[0]?.id ? String(foundTeams[0].id) : '';
              if (!linkedTeamId) {
                const shortName =
                  teamName
                    .replace(/[^a-zA-Z0-9\s]/g, '')
                    .split(/\s+/)
                    .filter(Boolean)
                    .map((w) => w[0])
                    .join('')
                    .toUpperCase()
                    .slice(0, 4) || 'TM';
                const slug = `${teamName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'team'}-${Date.now().toString(36)}`;
                const createTeamRes = await fetch(`${cfg.url}/rest/v1/teams`, {
                  method: 'POST',
                  headers,
                  body: JSON.stringify({
                    name: teamName.slice(0, 120),
                    short_name: shortName,
                    slug,
                    city: String(updated.city_village || 'Local Ground').slice(0, 100),
                    logo_url: updated.logo_url || null,
                    created_by_account_id: session.sub,
                  }),
                });
                const createdTeams = createTeamRes.ok ? await createTeamRes.json() : [];
                linkedTeamId = Array.isArray(createdTeams) && createdTeams[0]?.id ? String(createdTeams[0].id) : '';
              }
            }
            if (linkedTeamId) {
              if (!updated.team_id) {
                await fetch(`${cfg.url}/rest/v1/tournament_registrations?id=eq.${encodeURIComponent(id)}`, {
                  method: 'PATCH',
                  headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
                  body: JSON.stringify({ team_id: linkedTeamId, updated_at: new Date().toISOString() }),
                });
                updated.team_id = linkedTeamId;
              }
              await fetch(`${cfg.url}/rest/v1/tournament_teams?on_conflict=tournament_id,team_id`, {
                method: 'POST',
                headers: adminHeaders(cfg, {
                  'Content-Type': 'application/json',
                  Prefer: 'resolution=ignore-duplicates,return=minimal',
                }),
                body: JSON.stringify([{ tournament_id: String(updated.tournament_id), team_id: linkedTeamId, group_name: 'A' }]),
              });
            }
            const countRes = await fetch(
              `${cfg.url}/rest/v1/tournament_registrations?tournament_id=eq.${encodeURIComponent(String(updated.tournament_id))}&status=eq.approved&archived_at=is.null&select=id`,
              { headers: adminHeaders(cfg), cache: 'no-store' }
            );
            if (countRes.ok) {
              const approvedRows = await countRes.json();
              const count = Array.isArray(approvedRows) ? approvedRows.length : 0;
              await fetch(`${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(String(updated.tournament_id))}`, {
                method: 'PATCH',
                headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
                body: JSON.stringify({ registered_teams_count: count, updated_at: new Date().toISOString() }),
              });
            }
          } catch (linkErr) {
            console.error('[entities/manage] registration team auto-link failed', linkErr instanceof Error ? linkErr.message : 'unknown');
          }
        }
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

    if (action === 'delete_permanent') {
      if (entity === 'players' && !['admin', 'organizer'].includes(session.role)) {
        return NextResponse.json(
          { success: false, error: 'Only admins or authorized organizers can permanently delete players' },
          { status: 403, headers: corsHeaders(req) }
        );
      }
      const delRes = await fetch(`${cfg.url}/rest/v1/${entity}?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: adminHeaders(cfg, { Prefer: 'return=minimal' }),
      });
      if (!delRes.ok) {
        const msg = await readSupabaseError(delRes, 'entities/manage delete_permanent');
        return NextResponse.json(
          {
            success: false,
            error:
              delRes.status === 409
                ? 'Cannot permanently delete this record because linked matches or history reference it. Archive it instead.'
                : msg,
          },
          { status: delRes.status === 409 ? 409 : 502, headers: corsHeaders(req) }
        );
      }
      fetch(`${cfg.url}/rest/v1/audit_logs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: `${entity.toUpperCase()}_PERMANENTLY_DELETED`,
          entity_type: entity,
          entity_id: id,
          details: { actor: session.username, role: session.role, deleted: true },
        }),
      }).catch(() => null);
      return NextResponse.json({ success: true, deleted: true }, { headers: corsHeaders(req) });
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
