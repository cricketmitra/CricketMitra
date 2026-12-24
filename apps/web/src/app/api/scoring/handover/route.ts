import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { adminHeaders, authorizeRequest, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../../lib/apiAuth';
import { canManageTournament } from '../../../../lib/tournamentOwnership';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function corsHeaders(req: NextRequest) {
  const origin = req.headers.get('origin') || '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin',
  };
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
}

async function callRpc(
  cfg: { url: string; key: string },
  fnName: string,
  payload: Record<string, unknown>
): Promise<{ status: number; data: Record<string, unknown> }> {
  const res = await fetch(`${cfg.url}/rest/v1/rpc/${fnName}`, {
    method: 'POST',
    headers: adminHeaders(cfg, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(await readSupabaseError(res, `rpc ${fnName}`));
  }
  const data = (await res.json()) as Record<string, unknown>;
  return { status: res.status, data };
}

async function isAuthorizedForMatch(
  cfg: { url: string; key: string },
  session: { role: string; sub: string; username: string },
  matchId: string
): Promise<{ allowed: boolean; tournamentId?: string }> {
  const mRes = await fetch(
    `${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(matchId)}&select=id,tournament_id,scorer_id&limit=1`,
    { headers: adminHeaders(cfg), cache: 'no-store' }
  );
  if (!mRes.ok) throw new Error(await readSupabaseError(mRes, 'handover load match'));
  const rows = (await mRes.json()) as Array<{ id: string; tournament_id: string; scorer_id?: string | null }>;
  const match = Array.isArray(rows) ? rows[0] : null;
  if (!match) return { allowed: false };
  if (session.role === 'admin') return { allowed: true, tournamentId: match.tournament_id };
  if (session.role === 'organizer' && match.tournament_id) {
    const owned = await canManageTournament(cfg, session as any, String(match.tournament_id));
    if (owned) return { allowed: true, tournamentId: match.tournament_id };
  }
  if (session.role === 'scorer') {
    if (match.scorer_id && String(match.scorer_id) === String(session.sub)) {
      return { allowed: true, tournamentId: match.tournament_id };
    }
    const oRes = await fetch(
      `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(session.sub)}&role=eq.scorer&status=eq.active&archived_at=is.null&select=id,tournament_id&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (oRes.ok) {
      const sRows = (await oRes.json()) as Array<{ id: string; tournament_id?: string | null }>;
      if (sRows[0]?.tournament_id && String(sRows[0].tournament_id) === String(match.tournament_id)) {
        return { allowed: true, tournamentId: match.tournament_id };
      }
    }
  }
  return { allowed: false, tournamentId: match.tournament_id };
}

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeRequest(req, { roles: ['admin', 'organizer', 'scorer'] });
    if ('response' in auth) return auth.response;
    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json({ ok: false, error: 'Supabase not configured' }, { status: 500, headers: corsHeaders(req) });
    }

    const matchId = req.nextUrl.searchParams.get('matchId')?.trim() || '';
    if (!UUID_RE.test(matchId)) {
      return NextResponse.json({ ok: false, error: 'Valid matchId is required' }, { status: 400, headers: corsHeaders(req) });
    }

    const access = await isAuthorizedForMatch(cfg, auth.session, matchId);
    if (!access.allowed) {
      return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403, headers: corsHeaders(req) });
    }

    const [ownRes, pendingRes, histRes, scorersRes] = await Promise.all([
      fetch(`${cfg.url}/rest/v1/match_scoring_ownership?match_id=eq.${encodeURIComponent(matchId)}&limit=1`, {
        headers: adminHeaders(cfg),
        cache: 'no-store',
      }),
      fetch(
        `${cfg.url}/rest/v1/match_scoring_handovers?match_id=eq.${encodeURIComponent(matchId)}&status=eq.pending&order=created_at.desc&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      ),
      fetch(
        `${cfg.url}/rest/v1/match_scoring_ownership_history?match_id=eq.${encodeURIComponent(matchId)}&order=created_at.desc&limit=30`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      ),
      access.tournamentId
        ? fetch(
            `${cfg.url}/rest/v1/organizer_managed_accounts?role=eq.scorer&status=eq.active&archived_at=is.null&tournament_id=eq.${encodeURIComponent(access.tournamentId)}&select=id,name,username,role`,
            { headers: adminHeaders(cfg), cache: 'no-store' }
          )
        : Promise.resolve(null),
    ]);

    const ownershipRows = ownRes.ok ? ((await ownRes.json()) as unknown[]) : [];
    const pendingRows = pendingRes.ok ? ((await pendingRes.json()) as unknown[]) : [];
    const historyRows = histRes.ok ? ((await histRes.json()) as unknown[]) : [];
    const eligibleScorers = scorersRes && scorersRes.ok ? ((await scorersRes.json()) as unknown[]) : [];

    return NextResponse.json(
      {
        ok: true,
        ownership: ownershipRows[0] || null,
        pendingHandover: pendingRows[0] || null,
        history: historyRows,
        eligibleScorers,
      },
      { headers: corsHeaders(req) }
    );
  } catch (err) {
    return serverError('scoring/handover GET', err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await authorizeRequest(req, { roles: ['admin', 'organizer', 'scorer'] });
    if ('response' in auth) return auth.response;
    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json({ ok: false, error: 'Supabase not configured' }, { status: 500, headers: corsHeaders(req) });
    }

    const body = (await req.json()) as Record<string, unknown>;
    const action = String(body.action || '').trim();
    const session = auth.session;
    const actorName = String(body.actorName || session.username || session.role).trim();

    if (action === 'claim') {
      const matchId = String(body.matchId || '').trim();
      if (!UUID_RE.test(matchId)) {
        return NextResponse.json({ ok: false, error: 'Valid matchId is required' }, { status: 400, headers: corsHeaders(req) });
      }
      const access = await isAuthorizedForMatch(cfg, session, matchId);
      if (!access.allowed) {
        return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403, headers: corsHeaders(req) });
      }
      const { data } = await callRpc(cfg, 'claim_scoring_ownership', {
        p_match_id: matchId,
        p_actor_id: session.sub,
        p_actor_name: actorName,
        p_actor_role: session.role,
      });
      return NextResponse.json(data, { status: data.ok ? 200 : 409, headers: corsHeaders(req) });
    }

    if (action === 'request') {
      const matchId = String(body.matchId || '').trim();
      const toScorerId = String(body.toScorerId || '').trim();
      const toScorerName = String(body.toScorerName || '').trim();
      const expectedVersion = Number(body.expectedVersion);
      const reason = String(body.reason || '').trim();
      if (!UUID_RE.test(matchId) || !UUID_RE.test(toScorerId) || !Number.isFinite(expectedVersion)) {
        return NextResponse.json(
          { ok: false, error: 'Valid matchId, toScorerId, and expectedVersion are required' },
          { status: 400, headers: corsHeaders(req) }
        );
      }
      const access = await isAuthorizedForMatch(cfg, session, matchId);
      if (!access.allowed) {
        return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403, headers: corsHeaders(req) });
      }
      if (!access.tournamentId) {
        return NextResponse.json(
          { ok: false, error: 'Match is not linked to a tournament' },
          { status: 409, headers: corsHeaders(req) }
        );
      }
      const targetRes = await fetch(
        `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(
          toScorerId
        )}&select=id,name,username,role,status,archived_at,tournament_id&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!targetRes.ok) {
        return NextResponse.json(
          { ok: false, error: 'Unable to validate target scorer' },
          { status: 502, headers: corsHeaders(req) }
        );
      }
      const targetRows = (await targetRes.json()) as Array<Record<string, unknown>>;
      const target = Array.isArray(targetRows) ? targetRows[0] : null;
      const targetActive =
        Boolean(target) &&
        String(target?.status || 'active').toLowerCase() === 'active' &&
        !target?.archived_at;
      if (
        !target ||
        !targetActive ||
        String(target.role || '').toLowerCase() !== 'scorer' ||
        String(target.tournament_id || '') !== String(access.tournamentId)
      ) {
        return NextResponse.json(
          { ok: false, error: 'Target must be an active scorer assigned to this tournament' },
          { status: 400, headers: corsHeaders(req) }
        );
      }
      const resolvedTargetName =
        String(target.name || target.username || '').trim() || toScorerName;
      const { data } = await callRpc(cfg, 'request_scoring_handover', {
        p_match_id: matchId,
        p_from_id: session.sub,
        p_from_name: actorName,
        p_to_id: toScorerId,
        p_to_name: resolvedTargetName,
        p_expected_version: Math.trunc(expectedVersion),
        p_reason: reason,
      });
      return NextResponse.json(data, { status: data.ok ? 200 : 409, headers: corsHeaders(req) });
    }

    if (action === 'accept' || action === 'reject' || action === 'cancel') {
      const handoverId = String(body.handoverId || '').trim();
      if (!UUID_RE.test(handoverId)) {
        return NextResponse.json({ ok: false, error: 'Valid handoverId is required' }, { status: 400, headers: corsHeaders(req) });
      }
      const decision = action === 'accept' ? 'accepted' : action === 'reject' ? 'rejected' : 'cancelled';
      const { data } = await callRpc(cfg, 'respond_scoring_handover', {
        p_handover_id: handoverId,
        p_actor_id: session.sub,
        p_decision: decision,
        p_actor_name: actorName,
        p_actor_role: session.role,
      });
      return NextResponse.json(data, { status: data.ok ? 200 : 409, headers: corsHeaders(req) });
    }

    if (action === 'admin_takeover') {
      if (session.role !== 'admin') {
        return NextResponse.json({ ok: false, error: 'Admin role required' }, { status: 403, headers: corsHeaders(req) });
      }
      const matchId = String(body.matchId || '').trim();
      const toScorerId = String(body.toScorerId || session.sub).trim();
      const toScorerName = String(body.toScorerName || actorName).trim();
      const toScorerRole = String(body.toScorerRole || 'scorer').trim();
      const reason = String(body.reason || '').trim();
      if (!UUID_RE.test(matchId) || !UUID_RE.test(toScorerId)) {
        return NextResponse.json({ ok: false, error: 'Valid matchId and toScorerId are required' }, { status: 400, headers: corsHeaders(req) });
      }
      const { data } = await callRpc(cfg, 'admin_takeover_scoring', {
        p_match_id: matchId,
        p_admin_id: session.sub,
        p_admin_name: actorName,
        p_to_id: toScorerId,
        p_to_name: toScorerName,
        p_to_role: toScorerRole,
        p_reason: reason,
      });
      return NextResponse.json(data, { status: data.ok ? 200 : 400, headers: corsHeaders(req) });
    }

    return NextResponse.json({ ok: false, error: 'Unsupported action' }, { status: 400, headers: corsHeaders(req) });
  } catch (err) {
    return serverError('scoring/handover POST', err);
  }
}
