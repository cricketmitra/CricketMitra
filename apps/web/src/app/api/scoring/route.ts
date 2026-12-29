import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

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
import { adminHeaders, authorizeRequest, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../lib/apiAuth';
import { canManageTournament } from '../../../lib/tournamentOwnership';
import {
  canPerformAction,
  deriveTossOutcome,
  canIssueMatchAward,
  canIssueSeriesAward,
  computeSeriesAwardShortlists,
  type SeriesPlayerStats,
} from '@cricketmitra/shared';
import { computeUpdatedStandingRow } from '../../../shared/scoring/cricketEngine';
import type { StandingsRow } from '../../../shared/types/index';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EXTRA_TYPES = new Set(['none', 'wide', 'no_ball', 'bye', 'leg_bye', 'penalty']);
const DISMISSAL_TYPES = new Set([
  'bowled',
  'caught',
  'lbw',
  'run_out',
  'stumped',
  'hit_wicket',
  'retired_hurt',
  'obstructing_field',
  'timed_out',
  'handled_ball',
]);

interface MatchRow {
  id: string;
  tournament_id: string;
  round_name?: string | null;
  team_a_id: string;
  team_b_id: string;
  team_a_name?: string;
  team_b_name?: string;
  scorer_id?: string | null;
  status?: string;
  current_innings?: number | null;
  toss_winner_team_id?: string | null;
  toss_decision?: 'bat' | 'bowl' | null;
  winner_team_id?: string | null;
  win_margin?: string | null;
  result_type?: string | null;
  player_of_the_match_id?: string | null;
  result_published_at?: string | null;
}

async function loadMatch(cfg: { url: string; key: string }, id: string): Promise<MatchRow | null> {
  if (!UUID_RE.test(id)) return null;
  const res = await fetch(
    `${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(id)}&select=id,tournament_id,round_name,team_a_id,team_b_id,scorer_id,status,current_innings,toss_winner_team_id,toss_decision,winner_team_id,win_margin,result_type,player_of_the_match_id,result_published_at&limit=1`,
    { headers: adminHeaders(cfg), cache: 'no-store' }
  );
  if (!res.ok) throw new Error(await readSupabaseError(res, 'scoring load match'));
  const rows = await res.json();
  const match = Array.isArray(rows) ? rows[0] : null;
  if (!match) return null;
  const teamsRes = await fetch(
    `${cfg.url}/rest/v1/teams?id=in.(${encodeURIComponent(match.team_a_id)},${encodeURIComponent(match.team_b_id)})&select=id,name`,
    { headers: adminHeaders(cfg), cache: 'no-store' }
  );
  if (!teamsRes.ok) throw new Error(await readSupabaseError(teamsRes, 'scoring load teams'));
  const teams = await teamsRes.json();
  const nameById = new Map<string, string>();
  if (Array.isArray(teams)) {
    for (const t of teams) nameById.set(String(t.id), String(t.name || ''));
  }
  return {
    ...match,
    team_a_name: nameById.get(String(match.team_a_id)) || 'Team A',
    team_b_name: nameById.get(String(match.team_b_id)) || 'Team B',
  };
}

async function canScoreMatch(
  cfg: { url: string; key: string },
  session: { role: string; sub: string; username: string },
  match: MatchRow
): Promise<boolean> {
  if (session.role === 'admin') return true;
  if (session.role === 'organizer' && match.tournament_id) {
    if (await canManageTournament(cfg, session as any, String(match.tournament_id))) {
      return true;
    }
  }
  // Direct match assignment check
  if (
    canPerformAction(session.role, 'score_ball', {
      actorId: session.sub,
      assignedScorerId: match.scorer_id || null,
    })
  ) {
    return true;
  }
  // Tournament-wide scorer assignment: active scorer linked to this match's tournament
  // (or created by the tournament's owner organizer with "All Tournament Matches").
  if (session.role === 'scorer' && match.tournament_id && /^[0-9a-f-]{36}$/i.test(session.sub)) {
    const sRes = await fetch(
      `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(session.sub)}&role=eq.scorer&status=eq.active&archived_at=is.null&select=id,organizer_id,tournament_id,tournament_name,assigned_match&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (sRes.ok) {
      const sRows = (await sRes.json()) as Array<{
        organizer_id?: string | null;
        tournament_id?: string | null;
        tournament_name?: string | null;
        assigned_match?: string | null;
      }>;
      const sc = Array.isArray(sRows) ? sRows[0] : null;
      if (sc) {
        if (sc.tournament_id) {
          return String(sc.tournament_id) === String(match.tournament_id);
        }
        if (sc.organizer_id) {
          const isOwned = await canManageTournament(
            cfg,
            { role: 'organizer', sub: String(sc.organizer_id), username: session.username } as any,
            String(match.tournament_id)
          );
          if (isOwned) {
            return true;
          }
        }
      }
    }
  }
  return false;
}

async function writeAudit(
  cfg: { url: string; key: string },
  session: { sub: string; username: string; role: string },
  action: string,
  entityType: string,
  entityId: string,
  details: Record<string, unknown>
) {
  try {
    const res = await fetch(`${cfg.url}/rest/v1/audit_logs`, {
      method: 'POST',
      headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify({
        user_id: /^[0-9a-f-]{36}$/i.test(session.sub) ? session.sub : null,
        action,
        entity_type: entityType,
        entity_id: entityId,
        details: { actor: session.username, role: session.role, ...details },
      }),
    });
    if (!res.ok) console.error('[scoring] audit write failed', action, res.status);
  } catch (err) {
    console.error('[scoring] audit write failed', action, err instanceof Error ? err.message : 'unknown');
  }
}

function isValidSnapshot(snapshot: any, matchId: string): boolean {
  if (!snapshot || typeof snapshot !== 'object') return false;
  if (snapshot.match_id !== matchId) return false;
  const numericFields = ['total_runs', 'total_wickets', 'legal_balls', 'max_overs'];
  for (const field of numericFields) {
    if (typeof snapshot[field] !== 'number' || !Number.isFinite(snapshot[field]) || snapshot[field] < 0) {
      return false;
    }
  }
  if (!snapshot.batting_team_name || !snapshot.bowling_team_name) return false;
  return true;
}

function emptyStanding(teamId: string): StandingsRow & { no_result: number } {
  return {
    team_id: teamId,
    team_name: '',
    team_short_name: '',
    team_logo_url: null,
    played: 0,
    won: 0,
    lost: 0,
    tied: 0,
    no_result: 0,
    points: 0,
    runs_scored: 0,
    overs_faced: 0,
    runs_conceded: 0,
    overs_bowled: 0,
    net_run_rate: 0,
    rank: 0,
  };
}

async function applyCompletion(
  cfg: { url: string; key: string },
  match: MatchRow,
  params: {
    resultType: 'win' | 'tie' | 'no_result';
    winnerTeamId: string;
    loserTeamId: string;
    winMargin: string;
    winnerRuns: number;
    winnerOversDecimal: number;
    loserRuns: number;
    loserOversDecimal: number;
    playerUpdates?: Array<{
      playerId?: string;
      playerName?: string;
      runs?: number;
      balls?: number;
      wickets?: number;
    }>;
  }
): Promise<{ applied: boolean; alreadyCompleted: boolean; resultType: string }> {
  const headers = adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=representation' });

  const originalMatchStatus = match.status || 'scheduled';
  if (match.status === 'completed' && (match.winner_team_id || match.result_type === 'tie' || match.result_type === 'no_result')) {
    return { applied: true, alreadyCompleted: true, resultType: match.result_type || 'win' };
  }

  let atomicAlreadyCompleted = false;
  let completedAtomically = false;
  try {
    const rpcRes = await fetch(`${cfg.url}/rest/v1/rpc/complete_match_with_standings_atomic`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        p_match_id: match.id,
        p_result_type: params.resultType,
        p_winner_team_id: params.resultType === 'win' && UUID_RE.test(params.winnerTeamId) ? params.winnerTeamId : null,
        p_loser_team_id: params.resultType === 'win' && UUID_RE.test(params.loserTeamId) ? params.loserTeamId : null,
        p_win_margin: params.winMargin.slice(0, 100),
        p_winner_runs: Math.max(0, Math.round(params.winnerRuns || 0)),
        p_winner_overs_decimal: Math.max(0, Number(params.winnerOversDecimal || 0)),
        p_loser_runs: Math.max(0, Math.round(params.loserRuns || 0)),
        p_loser_overs_decimal: Math.max(0, Number(params.loserOversDecimal || 0)),
      }),
    });
    if (rpcRes.ok) {
      const rpcData = (await rpcRes.json()) as { already_completed?: boolean } | null;
      completedAtomically = true;
      atomicAlreadyCompleted = Boolean(rpcData?.already_completed);
      if (atomicAlreadyCompleted) {
        return { applied: true, alreadyCompleted: true, resultType: match.result_type || params.resultType };
      }
    } else if (rpcRes.status !== 404) {
      throw new Error(await readSupabaseError(rpcRes, 'scoring atomic completion rpc'));
    }
  } catch (rpcErr: unknown) {
    throw rpcErr;
  }

  if (!completedAtomically) {
  const updatedStandings: Array<{
    teamId: string;
    existed: boolean;
    original: StandingsRow & { no_result?: number };
  }> = [];
  let matchPatched = false;
  try {
    const matchRes = await fetch(`${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(match.id)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        status: 'completed',
        winner_team_id: params.resultType === 'win' ? params.winnerTeamId : null,
        win_margin: params.winMargin.slice(0, 100),
        result_type: params.resultType,
        result_published_at: null,
        updated_at: new Date().toISOString(),
      }),
    });
    if (!matchRes.ok) throw new Error(await readSupabaseError(matchRes, 'scoring complete match'));
    matchPatched = true;

    if (match.tournament_id) {
      const teamIds = [match.team_a_id, match.team_b_id];
      const statsRes = await fetch(
        `${cfg.url}/rest/v1/team_tournament_stats?tournament_id=eq.${encodeURIComponent(match.tournament_id)}&select=*&team_id=in.(${teamIds
          .map((id) => encodeURIComponent(id))
          .join(',')})`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!statsRes.ok) throw new Error(await readSupabaseError(statsRes, 'scoring stats fetch'));
      const rows = (await statsRes.json()) as Array<StandingsRow & { no_result?: number }>;
      const rowByTeam = new Map<string, StandingsRow & { no_result?: number }>();
      for (const row of Array.isArray(rows) ? rows : []) rowByTeam.set(String(row.team_id), row);

      for (const teamId of teamIds) {
        const existingRow = rowByTeam.get(teamId);
        const base = existingRow ? { ...existingRow } : emptyStanding(teamId);
        let updated: StandingsRow & { no_result?: number };
        if (params.resultType === 'win') {
          const isWinner = teamId === params.winnerTeamId;
          updated = computeUpdatedStandingRow(base, {
            won: isWinner,
            runsScored: isWinner ? params.winnerRuns : params.loserRuns,
            oversFacedDecimal: isWinner ? params.winnerOversDecimal : params.loserOversDecimal,
            runsConceded: isWinner ? params.loserRuns : params.winnerRuns,
            oversBowledDecimal: isWinner ? params.loserOversDecimal : params.winnerOversDecimal,
          });
        } else if (params.resultType === 'tie') {
          updated = computeUpdatedStandingRow(base, {
            won: false,
            tied: true,
            runsScored: 0,
            oversFacedDecimal: 0,
            runsConceded: 0,
            oversBowledDecimal: 0,
          });
        } else {
          updated = {
            ...base,
            played: Number(base.played || 0) + 1,
            no_result: Number(base.no_result || 0) + 1,
            points: Number(base.points || 0) + 1,
          };
        }
        const upsertRes = await fetch(
          `${cfg.url}/rest/v1/team_tournament_stats?on_conflict=tournament_id,team_id`,
          {
            method: 'POST',
            headers: {
              ...headers,
              Prefer: 'resolution=merge-duplicates,return=representation',
            },
            body: JSON.stringify([
              {
                tournament_id: match.tournament_id,
                team_id: teamId,
                played: updated.played,
                won: updated.won,
                lost: updated.lost,
                tied: updated.tied,
                no_result: Number(updated.no_result || 0),
                points: updated.points,
                runs_scored: updated.runs_scored,
                overs_faced: updated.overs_faced,
                runs_conceded: updated.runs_conceded,
                overs_bowled: updated.overs_bowled,
                net_run_rate: updated.net_run_rate,
                updated_at: new Date().toISOString(),
              },
            ]),
          }
        );
        if (!upsertRes.ok) throw new Error(await readSupabaseError(upsertRes, 'scoring stats update'));
        updatedStandings.push({ teamId, existed: Boolean(existingRow), original: { ...base } });
      }
    }
  } catch (completionErr: unknown) {
    // Best-effort compensating updates reduce the window for partial results
    // until a single Postgres RPC can wrap the whole completion transaction.
    for (const item of updatedStandings) {
      try {
        if (!item.existed) {
          const delRes = await fetch(
            `${cfg.url}/rest/v1/team_tournament_stats?tournament_id=eq.${encodeURIComponent(match.tournament_id ?? '')}&team_id=eq.${encodeURIComponent(item.teamId)}`,
            { method: 'DELETE', headers: adminHeaders(cfg) }
          );
          if (!delRes.ok) console.error('[scoring] completion rollback standings delete failed', item.teamId, delRes.status);
          continue;
        }
        const restoreRes = await fetch(
          `${cfg.url}/rest/v1/team_tournament_stats?tournament_id=eq.${encodeURIComponent(match.tournament_id ?? '')}&team_id=eq.${encodeURIComponent(item.teamId)}`,
          {
            method: 'PATCH',
            headers,
            body: JSON.stringify({
              played: item.original.played,
              won: item.original.won,
              lost: item.original.lost,
              tied: item.original.tied,
              no_result: Number(item.original.no_result || 0),
              points: item.original.points,
              runs_scored: item.original.runs_scored,
              overs_faced: item.original.overs_faced,
              runs_conceded: item.original.runs_conceded,
              overs_bowled: item.original.overs_bowled,
              net_run_rate: item.original.net_run_rate,
            }),
          }
        );
        if (!restoreRes.ok) {
          console.error('[scoring] completion rollback standings failed', item.teamId, restoreRes.status);
        }
      } catch (restoreErr: unknown) {
        console.error(
          '[scoring] completion rollback standings failed',
          item.teamId,
          restoreErr instanceof Error ? restoreErr.message : 'unknown'
        );
      }
    }
    if (matchPatched) {
      try {
        const revertRes = await fetch(`${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(match.id)}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            status: originalMatchStatus,
            winner_team_id: match.winner_team_id ?? null,
            win_margin: match.win_margin ?? null,
            result_type: match.result_type ?? null,
            updated_at: new Date().toISOString(),
          }),
        });
        if (!revertRes.ok) {
          console.error('[scoring] completion rollback match failed', revertRes.status);
        }
      } catch (revertErr: unknown) {
        console.error(
          '[scoring] completion rollback match failed',
          revertErr instanceof Error ? revertErr.message : 'unknown'
        );
      }
    }
    throw completionErr;
  }
  }

  if (params.resultType === 'win' || params.resultType === 'tie') {
    const seenPlayers = new Set<string>();
    for (const pu of params.playerUpdates || []) {
      const playerId = String(pu.playerId || '').trim();
      const playerName = String(pu.playerName || '').trim();
      if (!UUID_RE.test(playerId) && !playerName) continue;
      try {
        let existing: { id: string; runs?: number; wickets?: number; matches?: number } | null = null;
        if (UUID_RE.test(playerId)) {
          const pRes = await fetch(
            `${cfg.url}/rest/v1/players?id=eq.${encodeURIComponent(playerId)}&select=id,runs,wickets,matches&limit=1`,
            { headers: adminHeaders(cfg), cache: 'no-store' }
          );
          if (pRes.ok) {
            const rows = await pRes.json();
            existing = Array.isArray(rows) ? rows[0] : null;
          }
        } else {
          // Legacy name lookup only as a fallback when no player id was provided;
          // ambiguous names are skipped rather than risking wrong career totals.
          const pRes = await fetch(
            `${cfg.url}/rest/v1/players?full_name=ilike.${encodeURIComponent(playerName)}&select=id,runs,wickets,matches&limit=2`,
            { headers: adminHeaders(cfg), cache: 'no-store' }
          );
          if (pRes.ok) {
            const rows = await pRes.json();
            if (Array.isArray(rows) && rows.length === 1) existing = rows[0];
          }
        }
        if (!existing?.id || seenPlayers.has(existing.id)) continue;
        seenPlayers.add(existing.id);
        const patchRes = await fetch(`${cfg.url}/rest/v1/players?id=eq.${encodeURIComponent(existing.id)}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            runs: Number(existing.runs || 0) + Number(pu.runs || 0),
            wickets: Number(existing.wickets || 0) + Number(pu.wickets || 0),
            matches: Number(existing.matches || 0) + 1,
            updated_at: new Date().toISOString(),
          }),
        });
        if (!patchRes.ok) console.error('[scoring] player stat update failed', patchRes.status);
      } catch (err: unknown) {
        console.error('[scoring] player stat sync failed', err instanceof Error ? err.message : 'unknown');
      }
    }
  }

  return { applied: true, alreadyCompleted: false, resultType: params.resultType };
}

async function enforceActiveScorerLock(
  cfg: { url: string; key: string },
  session: { role: string; sub: string },
  matchId: string,
  suppliedVersion: unknown
): Promise<NextResponse | null> {
  if (session.role === 'admin') return null;
  const ownRes = await fetch(
    `${cfg.url}/rest/v1/match_scoring_ownership?match_id=eq.${encodeURIComponent(matchId)}&select=active_scorer_id,active_scorer_name,ownership_version,status&limit=1`,
    { headers: adminHeaders(cfg), cache: 'no-store' }
  );
  if (!ownRes.ok) return null;
  const rows = (await ownRes.json()) as Array<{
    active_scorer_id?: string;
    active_scorer_name?: string;
    ownership_version?: number;
    status?: string;
  }>;
  const owner = Array.isArray(rows) ? rows[0] : null;
  if (!owner) return null; // Backward-compatible when match has no ownership lock claimed yet
  if (owner.status !== 'active') {
    return NextResponse.json(
      { success: false, error: 'Scoring control is locked for this match.' },
      { status: 409 }
    );
  }
  if (String(owner.active_scorer_id || '') !== String(session.sub || '')) {
    return NextResponse.json(
      {
        success: false,
        error: `Read-only: ${owner.active_scorer_name || 'another scorer'} currently holds active scoring control.`,
        code: 'not_active_scorer',
        activeScorerId: owner.active_scorer_id,
        activeScorerName: owner.active_scorer_name,
        ownershipVersion: owner.ownership_version,
      },
      { status: 409 }
    );
  }
  if (suppliedVersion !== undefined && suppliedVersion !== null && suppliedVersion !== '') {
    const v = Number(suppliedVersion);
    if (!Number.isFinite(v) || Math.trunc(v) !== Number(owner.ownership_version)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Stale scoring ownership token. Refresh match control before scoring.',
          code: 'stale_ownership_version',
          ownershipVersion: owner.ownership_version,
        },
        { status: 409 }
      );
    }
  }
  return null;
}

export async function POST(req: Request) {
  try {
    const auth = await authorizeRequest(req, {
      roles: ['admin', 'organizer', 'scorer'],
    });
    if ('response' in auth) return auth.response;
    const session = auth.session;
    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 500 });
    }
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, error: 'Invalid JSON body' }, { status: 400 });
    }

    const action = String(body.action || '');
    const matchId = String(body.matchId || body.id || '');
    const match = await loadMatch(cfg, matchId);
    if (!match) {
      return NextResponse.json({ success: false, error: 'Match not found' }, { status: 404 });
    }
    if (!(await canScoreMatch(cfg, session, match))) {
      return NextResponse.json({ success: false, error: 'You are not assigned to this match' }, { status: 403 });
    }
    const lockableActions = new Set(['save_snapshot', 'record_toss', 'record_event', 'delete_last_event']);
    if (match.status === 'completed' && lockableActions.has(action)) {
      return NextResponse.json(
        { success: false, error: 'This match is completed; scoring changes are locked.' },
        { status: 409 }
      );
    }

    const headers = adminHeaders(cfg, {
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=representation',
    });

    if (action === 'save_snapshot') {
      const snapshot = body.snapshot;
      if (!isValidSnapshot(snapshot, matchId)) {
        return NextResponse.json({ success: false, error: 'Invalid score snapshot payload' }, { status: 400 });
      }
      const scoringStarted =
        Number(snapshot.total_runs) > 0 || Number(snapshot.total_wickets) > 0 || Number(snapshot.legal_balls) > 0;
      if (scoringStarted && (!match.toss_winner_team_id || !match.toss_decision)) {
        return NextResponse.json(
          { success: false, error: 'Toss must be recorded before scoring begins.' },
          { status: 409 }
        );
      }
      // Server-side multi-device safety: never let a fresh phone in 2nd innings wipe out innings_1_card or target_runs!
      let finalSnapshot: Record<string, any> = snapshot as Record<string, any>;
      if (Number(finalSnapshot.current_innings) >= 2 && (!finalSnapshot.innings_1_card || !finalSnapshot.target_runs || Number(finalSnapshot.target_runs) <= 1)) {
        try {
          const prevRes = await fetch(
            `${cfg.url}/rest/v1/match_score_snapshots?match_id=eq.${encodeURIComponent(matchId)}&select=snapshot&limit=1`,
            { headers: adminHeaders(cfg), cache: 'no-store' }
          );
          if (prevRes.ok) {
            const prevRows = await prevRes.json();
            const prevSnap = Array.isArray(prevRows) && prevRows[0]?.snapshot ? prevRows[0].snapshot : null;
            if (prevSnap && typeof prevSnap === 'object') {
              const merged = { ...finalSnapshot };
              if (!merged.innings_1_card && prevSnap.innings_1_card) {
                merged.innings_1_card = prevSnap.innings_1_card;
              }
              const prevTarget = Number(prevSnap.target_runs || 0);
              const incomingTarget = Number(merged.target_runs || 0);
              const inn1Runs = Number(merged.innings_1_card?.total_runs || 0);
              const safeTarget = incomingTarget > 1 ? incomingTarget : prevTarget > 1 ? prevTarget : inn1Runs > 0 ? inn1Runs + 1 : 0;
              if (safeTarget > 1 && incomingTarget <= 1) {
                const curRuns = Number(merged.total_runs || 0);
                const maxBalls = Number(merged.max_overs || prevSnap.max_overs || 10) * 6;
                const curBalls = Number(merged.legal_balls || 0);
                const runsNeeded = Math.max(0, safeTarget - curRuns);
                const ballsLeft = Math.max(0, maxBalls - curBalls);
                merged.target_runs = safeTarget;
                merged.runs_needed = runsNeeded;
                merged.balls_remaining = ballsLeft;
                merged.required_run_rate = ballsLeft > 0 ? Number(((runsNeeded * 6) / ballsLeft).toFixed(2)) : 0;
              }
              finalSnapshot = merged;
            }
          }
        } catch {
          // Proceed with incoming snapshot if read fails transiently
        }
      }
      const res = await fetch(`${cfg.url}/rest/v1/match_score_snapshots?on_conflict=match_id`, {
        method: 'POST',
        headers,
        body: JSON.stringify([
          {
            match_id: matchId,
            snapshot: finalSnapshot,
            updated_at: new Date().toISOString(),
          },
        ]),
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(res, 'scoring save_snapshot') },
          { status: 502 }
        );
      }
      const snapInnings = Number(snapshot.current_innings) >= 2 ? 2 : 1;
      const needsStatusUpdate =
        scoringStarted &&
        ['scheduled', 'toss', 'toss_pending', 'toss_recorded', 'delayed'].includes(String(match.status || ''));
      const needsInningsUpdate = Number(match.current_innings || 1) !== snapInnings;
      if (needsStatusUpdate || needsInningsUpdate) {
        const matchPatch: Record<string, unknown> = {
          updated_at: new Date().toISOString(),
        };
        if (needsStatusUpdate) matchPatch.status = 'in_progress';
        if (needsInningsUpdate) matchPatch.current_innings = snapInnings;
        const upd = await fetch(`${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(matchId)}`, {
          method: 'PATCH',
          headers: adminHeaders(cfg, { 'Content-Type': 'application/json' }),
          body: JSON.stringify(matchPatch),
        });
        if (!upd.ok) {
          return NextResponse.json(
            { success: false, error: await readSupabaseError(upd, 'scoring match status update') },
            { status: 502 }
          );
        }
      }
      // Fire-and-forget Supabase Realtime Broadcast (<200ms push, zero extra DB polling load)
      try {
        const broadcastController = new AbortController();
        const broadcastTimer = setTimeout(() => broadcastController.abort(), 2000);
        await fetch(`${cfg.url}/realtime/v1/api/broadcast`, {
          method: 'POST',
          headers: adminHeaders(cfg, { 'Content-Type': 'application/json' }),
          signal: broadcastController.signal,
          body: JSON.stringify({
            messages: [
              {
                topic: `match:${matchId}`,
                event: 'score_update',
                payload: finalSnapshot,
              },
              {
                topic: 'live:all',
                event: 'score_update',
                payload: {
                  match_id: matchId,
                  total_runs: finalSnapshot.total_runs,
                  total_wickets: finalSnapshot.total_wickets,
                  legal_balls: finalSnapshot.legal_balls,
                  status: finalSnapshot.status,
                  updated_at: new Date().toISOString(),
                },
              },
            ],
          }),
        }).finally(() => clearTimeout(broadcastTimer));
      } catch {
        // Non-fatal: snapshot is already safely persisted in Postgres.
      }
      return NextResponse.json({ success: true });
    }

    if (action === 'record_toss') {
      let winnerId = String(body.winnerTeamId || '');
      if (!winnerId && body.winnerTeamName) {
        const name = String(body.winnerTeamName).trim().toLowerCase();
        if (name === match.team_a_name?.toLowerCase()) winnerId = match.team_a_id;
        else if (name === match.team_b_name?.toLowerCase()) winnerId = match.team_b_id;
      }
      const decision = String(body.decision || '');
      const outcome = deriveTossOutcome({
        teamAId: match.team_a_id,
        teamBId: match.team_b_id,
        tossWinnerTeamId: winnerId,
        decision: decision as 'bat' | 'bowl',
      });
      if (!outcome.valid) {
        return NextResponse.json({ success: false, error: outcome.error || 'Invalid toss winner or decision' }, { status: 400 });
      }
      const changed =
        Boolean(match.toss_winner_team_id) &&
        (match.toss_winner_team_id !== winnerId || match.toss_decision !== decision);
      const reason = String(body.reason || '').trim().slice(0, 500);
      if (changed && !reason) {
        return NextResponse.json(
          { success: false, error: 'A correction reason is required when changing a recorded toss.' },
          { status: 400 }
        );
      }
      if (changed && session.role !== 'admin') {
        const evRes = await fetch(
          `${cfg.url}/rest/v1/match_ball_events?match_id=eq.${encodeURIComponent(matchId)}&select=id&limit=1`,
          { headers: adminHeaders(cfg), cache: 'no-store' }
        );
        const evRows = evRes.ok ? await evRes.json() : [];
        if (!evRes.ok || (Array.isArray(evRows) && evRows.length > 0)) {
          return NextResponse.json(
            { success: false, error: 'Only administrators can correct the toss after ball events exist' },
            { status: 403 }
          );
        }
      }
      const now = new Date().toISOString();
      const updateRes = await fetch(`${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(matchId)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          toss_winner_team_id: winnerId,
          toss_decision: decision,
          toss_recorded_by: session.username,
          toss_recorded_at: now,
          status: match.status === 'scheduled' ? 'in_progress' : match.status,
          updated_at: now,
        }),
      });
      if (!updateRes.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(updateRes, 'scoring record_toss') },
          { status: 502 }
        );
      }
      if (changed) {
        const auditRes = await fetch(`${cfg.url}/rest/v1/toss_audit_logs`, {
          method: 'POST',
          headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
          body: JSON.stringify({
            match_id: matchId,
            previous_winner_team_id: match.toss_winner_team_id,
            previous_decision: match.toss_decision,
            new_winner_team_id: winnerId,
            new_decision: decision,
            changed_by: session.username,
            reason,
          }),
        });
        if (!auditRes.ok) {
          // Roll back the toss change so a correction can never exist without
          // its audit trail. If rollback fails the request still returns an
          // error so the operator can retry instead of assuming success.
          const rollback = await fetch(`${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(matchId)}`, {
            method: 'PATCH',
            headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
            body: JSON.stringify({
              toss_winner_team_id: match.toss_winner_team_id,
              toss_decision: match.toss_decision,
              updated_at: new Date().toISOString(),
            }),
          });
          return NextResponse.json(
            {
              success: false,
              error: rollback.ok
                ? 'Toss change rolled back because its audit entry could not be saved'
                : 'Toss audit failed and automatic rollback failed; review the match toss record',
            },
            { status: 502 }
          );
        }
      }
      await writeAudit(cfg, session, changed ? 'MATCH_TOSS_CORRECTED' : 'MATCH_TOSS_RECORDED', 'matches', matchId, {
        previousWinnerTeamId: match.toss_winner_team_id || null,
        previousDecision: match.toss_decision || null,
        winnerTeamId: winnerId,
        decision,
        reason: changed ? reason : undefined,
      });
      return NextResponse.json({
        success: true,
        data: {
          winnerTeamId: winnerId,
          decision,
          battingTeamId: outcome.battingTeamId,
          bowlingTeamId: outcome.bowlingTeamId,
          recordedBy: session.username,
          recordedAt: now,
        },
      });
    }

    if (action === 'complete_match' || action === 'record_walkover') {
      let resultType: 'win' | 'tie' | 'no_result' = 'win';
      let forcedNoResultMargin = 'No result';
      if (action === 'complete_match') {
        const requested = String(body.resultType || 'win').trim().toLowerCase();
        if (requested === 'tie') {
          resultType = 'tie';
        } else if (requested === 'abandoned') {
          resultType = 'no_result';
          forcedNoResultMargin = 'Match abandoned';
        } else if (requested === 'cancelled') {
          resultType = 'no_result';
          forcedNoResultMargin = 'Match cancelled';
        } else if (requested === 'no_result') {
          resultType = 'no_result';
          forcedNoResultMargin = String(body.winMargin || 'No result').slice(0, 100);
        }
      }
      if (resultType === 'win') {
        let winnerTeamId = String(body.winnerTeamId || '');
        let loserTeamId = String(body.loserTeamId || '');
        let winMargin = String(body.winMargin || 'Match completed').slice(0, 100);
        if (!winnerTeamId && body.winnerTeamName) {
          const name = String(body.winnerTeamName).trim().toLowerCase();
          winnerTeamId =
            name === match.team_a_name?.toLowerCase()
              ? match.team_a_id
              : name === match.team_b_name?.toLowerCase()
              ? match.team_b_id
              : '';
        }
        if (!loserTeamId && [match.team_a_id, match.team_b_id].includes(winnerTeamId)) {
          loserTeamId = winnerTeamId === match.team_a_id ? match.team_b_id : match.team_a_id;
        }
        if (action === 'record_walkover') {
          winMargin = `Walkover — ${String(body.reason || 'opponent withdrew').slice(0, 60)}`;
        }
        if (![match.team_a_id, match.team_b_id].includes(winnerTeamId) || !loserTeamId) {
          return NextResponse.json({ success: false, error: 'Valid winner and loser teams are required' }, { status: 400 });
        }
        if (loserTeamId === winnerTeamId || ![match.team_a_id, match.team_b_id].includes(loserTeamId)) {
          return NextResponse.json({ success: false, error: 'Loser team is invalid' }, { status: 400 });
        }
        const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
        const result = await applyCompletion(cfg, match, {
          resultType,
          winnerTeamId,
          loserTeamId,
          winMargin,
          winnerRuns: num(body.winnerRuns),
          winnerOversDecimal: num(body.winnerOversDecimal),
          loserRuns: num(body.loserRuns),
          loserOversDecimal: num(body.loserOversDecimal),
          playerUpdates: Array.isArray(body.playerUpdates) ? body.playerUpdates.slice(0, 30) : [],
        });
        await writeAudit(cfg, session, action === 'record_walkover' ? 'MATCH_WALKOVER_RECORDED' : 'MATCH_COMPLETED', 'matches', matchId, {
          resultType,
          winnerTeamId,
          loserTeamId,
          winMargin,
          tournamentId: match.tournament_id,
          alreadyCompleted: result.alreadyCompleted,
        });
        // Auto-complete the tournament once the Final / Grand Final finishes.
        const roundLabel = String(match.round_name || '').trim();
        const isFinalMatch =
          /(grand\s*final|\bfinal\b|\bfinale\b)/i.test(roundLabel) &&
          !/(semi|quarter|round of)/i.test(roundLabel);
        if (isFinalMatch && match.tournament_id && !result.alreadyCompleted) {
          const tDoneRes = await fetch(
            `${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(match.tournament_id)}&status=neq.completed`,
            {
              method: 'PATCH',
              headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
              body: JSON.stringify({ status: 'completed', updated_at: new Date().toISOString() }),
            }
          ).catch(() => null);
          if (tDoneRes?.ok) {
            await writeAudit(cfg, session, 'TOURNAMENT_AUTO_COMPLETED_AFTER_FINAL', 'tournaments', match.tournament_id, {
              finalMatchId: matchId,
              roundName: roundLabel,
              winnerTeamId,
            });
          }
        }
        return NextResponse.json({ success: true, data: result });
      }
      const result = await applyCompletion(cfg, match, {
        resultType,
        winnerTeamId: '',
        loserTeamId: '',
        winMargin: resultType === 'tie' ? 'Match tied' : forcedNoResultMargin,
        winnerRuns: 0,
        winnerOversDecimal: 0,
        loserRuns: 0,
        loserOversDecimal: 0,
        playerUpdates: Array.isArray(body.playerUpdates) ? body.playerUpdates.slice(0, 30) : [],
      });
      await writeAudit(cfg, session, 'MATCH_COMPLETED', 'matches', matchId, {
        resultType,
        tournamentId: match.tournament_id,
        alreadyCompleted: result.alreadyCompleted,
      });
      return NextResponse.json({ success: true, data: result });
    }

    if (action === 'save_stream') {
      const url = String(body.url || '').trim();
      if (url && !/^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(url)) {
        return NextResponse.json({ success: false, error: 'Only YouTube URLs are allowed' }, { status: 400 });
      }
      const settingsRes = await fetch(`${cfg.url}/rest/v1/platform_settings?on_conflict=key`, {
        method: 'POST',
        headers,
        body: JSON.stringify([
          {
            key: `match_stream_${matchId}`,
            value: { url, updated_at: new Date().toISOString() },
            updated_at: new Date().toISOString(),
          },
        ]),
      });
      if (!settingsRes.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(settingsRes, 'scoring save_stream') },
          { status: 502 }
        );
      }
      const matchUpd = await fetch(`${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(matchId)}`, {
        method: 'PATCH',
        headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify({ youtube_live_url: url || null, updated_at: new Date().toISOString() }),
      });
      if (!matchUpd.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(matchUpd, 'scoring save_stream match') },
          { status: 502 }
        );
      }
      return NextResponse.json({ success: true });
    }

    if (action === 'save_setting') {
      const key = String(body.key || '').trim();
      if (!/^match_(motm|stream)_[0-9a-f-]{36}$/i.test(key)) {
        return NextResponse.json({ success: false, error: 'Unsupported scoring setting key' }, { status: 400 });
      }
      const res = await fetch(`${cfg.url}/rest/v1/platform_settings?on_conflict=key`, {
        method: 'POST',
        headers,
        body: JSON.stringify([
          {
            key,
            value: body.value,
            updated_at: new Date().toISOString(),
          },
        ]),
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(res, 'scoring save_setting') },
          { status: 502 }
        );
      }
      return NextResponse.json({ success: true });
    }

    if (action === 'record_event') {
      const lockError = await enforceActiveScorerLock(cfg, session, matchId, body.ownershipVersion);
      if (lockError) return lockError;
      if (!match.toss_winner_team_id || !match.toss_decision) {
        return NextResponse.json(
          { success: false, error: 'Toss must be recorded before scoring events are stored.' },
          { status: 409 }
        );
      }
      const ev = body.event;
      if (!ev || typeof ev !== 'object') {
        return NextResponse.json({ success: false, error: 'Invalid event payload' }, { status: 400 });
      }
      const innings = Math.floor(Number(ev.innings) || 1);
      if (innings < 1 || innings > 2) {
        return NextResponse.json({ success: false, error: 'Innings must be 1 or 2' }, { status: 400 });
      }
      const legalBalls = Math.max(0, Math.floor(Number(ev.legal_balls) || 0));
      const idem = String(ev.idempotency_key || '').trim().slice(0, 180);
      if (!idem || idem.length < 8) {
        return NextResponse.json({ success: false, error: 'Idempotency key is required' }, { status: 400 });
      }
      const extraType = String(ev.extra_type || 'none').trim();
      if (!EXTRA_TYPES.has(extraType)) {
        return NextResponse.json({ success: false, error: 'Unsupported extra type' }, { status: 400 });
      }
      const runsBat = Math.max(0, Math.min(6, Math.floor(Number(ev.runs_bat) || 0)));
      const extraRuns = Math.max(0, Math.floor(Number(ev.extra_runs) || 0));
      const isWicket = Boolean(ev.is_wicket);
      const dismissalType = ev.dismissal_type ? String(ev.dismissal_type) : null;
      if (dismissalType && !DISMISSAL_TYPES.has(dismissalType)) {
        return NextResponse.json({ success: false, error: 'Unsupported dismissal type' }, { status: 400 });
      }
      const playerField = (value: unknown): string | null => {
        if (value === null || value === undefined || value === '') return null;
        const s = String(value);
        if (!UUID_RE.test(s)) return null;
        return s;
      };
      const isLegalDelivery =
        ev.is_legal_delivery !== false && extraType !== 'wide' && extraType !== 'no_ball' && extraType !== 'penalty';
      const eventRes = await fetch(`${cfg.url}/rest/v1/match_ball_events?on_conflict=match_id,idempotency_key`, {
        method: 'POST',
        headers: adminHeaders(cfg, {
          'Content-Type': 'application/json',
          Prefer: 'resolution=ignore-duplicates,return=minimal',
        }),
        body: JSON.stringify([
          {
            match_id: matchId,
            innings,
            over_number: Math.floor(legalBalls / 6),
            ball_number_in_over: (legalBalls % 6) + 1,
            striker_id: playerField(ev.striker_id),
            non_striker_id: playerField(ev.non_striker_id),
            bowler_id: playerField(ev.bowler_id),
            runs_bat: runsBat,
            extra_type: extraType,
            extra_runs: extraRuns,
            is_wicket: isWicket,
            dismissal_type: isWicket ? dismissalType : null,
            dismissed_player_id: playerField(ev.dismissed_player_id),
            assisted_by_player_id: playerField(ev.assisted_by_player_id),
            is_legal_delivery: isLegalDelivery,
            commentary: String(ev.commentary || '').slice(0, 500),
            timestamp: new Date().toISOString(),
            idempotency_key: idem,
          },
        ]),
      });
      if (!eventRes.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(eventRes, 'scoring record_event') },
          { status: 502 }
        );
      }
      if (isWicket) {
        await writeAudit(cfg, session, 'MATCH_WICKET_EVENT_RECORDED', 'matches', matchId, {
          innings,
          legalBalls,
          idempotencyKey: idem,
          dismissalType,
        });
      }
      return NextResponse.json({ success: true, data: { idempotencyKey: idem } });
    }

    if (action === 'delete_last_event') {
      const lockError = await enforceActiveScorerLock(cfg, session, matchId, body.ownershipVersion);
      if (lockError) return lockError;
      const idem = String(body.idempotencyKey || '').trim().slice(0, 180);
      if (idem) {
        const delRes = await fetch(
          `${cfg.url}/rest/v1/match_ball_events?match_id=eq.${encodeURIComponent(matchId)}&idempotency_key=eq.${encodeURIComponent(idem)}`,
          { method: 'DELETE', headers: adminHeaders(cfg, { Prefer: 'return=representation' }) }
        );
        if (!delRes.ok) {
          return NextResponse.json(
            { success: false, error: await readSupabaseError(delRes, 'scoring delete_event') },
            { status: 502 }
          );
        }
        const deleted = await delRes.json().catch(() => []);
        const deletedAny = Array.isArray(deleted) && deleted.length > 0;
        if (deletedAny) {
          await writeAudit(cfg, session, 'MATCH_BALL_EVENT_UNDONE', 'matches', matchId, {
            idempotencyKey: idem,
          });
        }
        return NextResponse.json({ success: true, data: { deleted: deletedAny } });
      }
      const res = await fetch(
        `${cfg.url}/rest/v1/match_ball_events?match_id=eq.${encodeURIComponent(matchId)}&select=id&order=created_at.desc&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(res, 'scoring delete_last_event lookup') },
          { status: 502 }
        );
      }
      const rows = await res.json();
      const eventId = Array.isArray(rows) ? rows[0]?.id : null;
      if (!eventId) {
        return NextResponse.json({ success: true, data: { deleted: false } });
      }
      const delRes = await fetch(`${cfg.url}/rest/v1/match_ball_events?id=eq.${encodeURIComponent(eventId)}`, {
        method: 'DELETE',
        headers: adminHeaders(cfg),
      });
      if (!delRes.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(delRes, 'scoring delete_last_event delete') },
          { status: 502 }
        );
      }
      await writeAudit(cfg, session, 'MATCH_BALL_EVENT_UNDONE', 'matches', matchId, { eventId });
      return NextResponse.json({ success: true, data: { deleted: true } });
    }

    if (action === 'publish_result') {
      if (session.role !== 'admin') {
        if (session.role !== 'organizer' || !match.tournament_id) {
          return NextResponse.json({ success: false, error: 'Only administrators or the tournament organizer can publish official results' }, { status: 403 });
        }
        const ownsTournament = await canManageTournament(cfg, session, String(match.tournament_id));
        if (!ownsTournament) {
          return NextResponse.json({ success: false, error: 'You can only publish results for your own tournaments' }, { status: 403 });
        }
      }
      if (match.status !== 'completed' || (!match.winner_team_id && !match.result_type)) {
        return NextResponse.json({ success: false, error: 'Only a completed match with a recorded result can be published' }, { status: 409 });
      }
      const pubRes = await fetch(`${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(matchId)}`, {
        method: 'PATCH',
        headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=representation' }),
        body: JSON.stringify({ result_published_at: new Date().toISOString(), updated_at: new Date().toISOString() }),
      });
      if (!pubRes.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(pubRes, 'scoring publish_result') },
          { status: 502 }
        );
      }
      await writeAudit(cfg, session, 'MATCH_RESULT_PUBLISHED', 'matches', matchId, {
        winnerTeamId: match.winner_team_id,
        resultType: match.result_type || null,
        winMargin: match.win_margin || null,
        tournamentId: match.tournament_id,
      });
      return NextResponse.json({ success: true, data: { published: true } });
    }

    if (action === 'save_playing_xi') {
      const rawPlayers = Array.isArray(body.players) ? body.players.slice(0, 24) : [];
      if (rawPlayers.length === 0) {
        return NextResponse.json({ success: false, error: 'Playing XI list is required' }, { status: 400 });
      }
      const seen = new Set<string>();
      const rows: Array<Record<string, unknown>> = [];
      for (const item of rawPlayers) {
        const playerId = String(item?.playerId || item?.player_id || '');
        const teamId = String(item?.teamId || item?.team_id || '');
        if (!UUID_RE.test(playerId) || ![match.team_a_id, match.team_b_id].includes(teamId)) {
          return NextResponse.json({ success: false, error: 'Each playing XI player needs a valid player and match team id' }, { status: 400 });
        }
        if (seen.has(playerId)) continue;
        seen.add(playerId);
        rows.push({
          match_id: matchId,
          team_id: teamId,
          player_id: playerId,
          is_in_playing_xi: true,
          is_captain: Boolean(item?.isCaptain || item?.is_captain),
          is_wicketkeeper: Boolean(item?.isWicketkeeper || item?.is_wicketkeeper),
        });
      }
      const checkRes = await fetch(
        `${cfg.url}/rest/v1/players?id=in.(${rows.map((r) => encodeURIComponent(String(r.player_id))).join(',')})&select=id&archived_at=is.null`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!checkRes.ok) throw new Error(await readSupabaseError(checkRes, 'scoring validate playing xi'));
      const found = await checkRes.json();
      if (!Array.isArray(found) || found.length !== rows.length) {
        return NextResponse.json({ success: false, error: 'One or more players were not found' }, { status: 400 });
      }
      const delRes = await fetch(
        `${cfg.url}/rest/v1/match_squads?match_id=eq.${encodeURIComponent(matchId)}`,
        { method: 'DELETE', headers: adminHeaders(cfg) }
      );
      if (!delRes.ok) throw new Error(await readSupabaseError(delRes, 'scoring clear playing xi'));
      const insRes = await fetch(`${cfg.url}/rest/v1/match_squads`, {
        method: 'POST',
        headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify(rows),
      });
      if (!insRes.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(insRes, 'scoring save playing xi') },
          { status: 502 }
        );
      }
      await writeAudit(cfg, session, 'MATCH_PLAYING_XI_SAVED', 'matches', matchId, { count: rows.length });
      return NextResponse.json({ success: true, data: { count: rows.length } });
    }

    if (action === 'nominate_motm') {
      // Allow shortlist nomination from active/complete matches; cancelled/abandoned cannot receive awards.
      if (['cancelled', 'abandoned'].includes(String(match.status || ''))) {
        return NextResponse.json({ success: false, error: 'Awards cannot be nominated for cancelled/abandoned matches' }, { status: 409 });
      }
      const playerId = String(body.playerId || '').trim();
      if (!UUID_RE.test(playerId)) {
        return NextResponse.json({ success: false, error: 'Valid playerId is required' }, { status: 400 });
      }
      const playerRes = await fetch(
        `${cfg.url}/rest/v1/players?id=eq.${encodeURIComponent(playerId)}&select=id,full_name&archived_at=is.null&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      const playerRows = playerRes.ok ? await playerRes.json() : [];
      const player = Array.isArray(playerRows) ? playerRows[0] : null;
      if (!player?.id) {
        return NextResponse.json({ success: false, error: 'Player not found' }, { status: 404 });
      }
      const existingRes = await fetch(
        `${cfg.url}/rest/v1/awards?match_id=eq.${encodeURIComponent(matchId)}&category=eq.player_of_the_match&player_id=eq.${encodeURIComponent(playerId)}&status=in.(shortlist,confirmed)&select=id,status&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      const existingRows = existingRes.ok ? await existingRes.json() : [];
      const existing = Array.isArray(existingRows) ? existingRows[0] : null;
      const payload = {
        tournament_id: match.tournament_id,
        match_id: matchId,
        category: 'player_of_the_match',
        player_id: playerId,
        team_id: UUID_RE.test(String(body.teamId || '')) ? String(body.teamId) : null,
        status: 'shortlist',
        score: Number.isFinite(Number(body.score)) ? Number(body.score) : null,
        summary: String(body.summary || '').slice(0, 300),
        stats: body.stats && typeof body.stats === 'object' ? body.stats : {},
        shortlist: Array.isArray(body.shortlist) ? body.shortlist.slice(0, 10) : [],
        nominated_by: session.username,
        updated_at: new Date().toISOString(),
      };
      if (existing?.id) {
        if (existing.status === 'confirmed') {
          return NextResponse.json({ success: false, error: 'Player already has a confirmed award; revoke it before re-nominating' }, { status: 409 });
        }
        const updRes = await fetch(`${cfg.url}/rest/v1/awards?id=eq.${encodeURIComponent(existing.id)}`, {
          method: 'PATCH',
          headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
          body: JSON.stringify(payload),
        });
        if (!updRes.ok) {
          return NextResponse.json({ success: false, error: await readSupabaseError(updRes, 'scoring nominate_motm update') }, { status: 502 });
        }
        return NextResponse.json({ success: true, data: { id: existing.id, status: 'shortlist' } });
      }
      const insRes = await fetch(`${cfg.url}/rest/v1/awards`, {
        method: 'POST',
        headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=representation' }),
        body: JSON.stringify({ ...payload, created_at: new Date().toISOString() }),
      });
      if (!insRes.ok) {
        return NextResponse.json({ success: false, error: await readSupabaseError(insRes, 'scoring nominate_motm') }, { status: 502 });
      }
      const createdRows = await insRes.json();
      const created = Array.isArray(createdRows) ? createdRows[0] : createdRows;
      return NextResponse.json({ success: true, data: { id: created?.id, status: 'shortlist' } });
    }

    if (action === 'confirm_motm') {
      if (!canIssueMatchAward(match.status)) {
        return NextResponse.json({ success: false, error: 'Man of the Match can only be confirmed after the match is completed' }, { status: 409 });
      }
      const playerId = String(body.playerId || '').trim();
      if (!UUID_RE.test(playerId)) {
        return NextResponse.json({ success: false, error: 'Valid playerId is required' }, { status: 400 });
      }
      const playerRes = await fetch(
        `${cfg.url}/rest/v1/players?id=eq.${encodeURIComponent(playerId)}&select=id,full_name&archived_at=is.null&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      const playerRows = playerRes.ok ? await playerRes.json() : [];
      const player = Array.isArray(playerRows) ? playerRows[0] : null;
      if (!player?.id) {
        return NextResponse.json({ success: false, error: 'Player not found' }, { status: 404 });
      }
      let shortlist = Array.isArray(body.shortlist) ? body.shortlist.slice(0, 10) : [];
      if (shortlist.length === 0) {
        const slRes = await fetch(
          `${cfg.url}/rest/v1/awards?match_id=eq.${encodeURIComponent(matchId)}&category=eq.player_of_the_match&status=eq.shortlist&select=player_id,score,summary,stats&limit=10`,
          { headers: adminHeaders(cfg), cache: 'no-store' }
        );
        if (slRes.ok) {
          const slRows = await slRes.json();
          shortlist = Array.isArray(slRows)
            ? slRows.map((r: any) => ({
                player_id: r.player_id,
                score: r.score,
                summary: r.summary,
                stats: r.stats,
              }))
            : [];
        }
      }
      const revokeRes = await fetch(
        `${cfg.url}/rest/v1/awards?match_id=eq.${encodeURIComponent(matchId)}&category=eq.player_of_the_match&status=eq.confirmed`,
        {
          method: 'PATCH',
          headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
          body: JSON.stringify({ status: 'revoked', updated_at: new Date().toISOString() }),
        }
      );
      if (!revokeRes.ok) {
        return NextResponse.json({ success: false, error: await readSupabaseError(revokeRes, 'scoring confirm_motm revoke') }, { status: 502 });
      }
      const now = new Date().toISOString();
      const awardRes = await fetch(`${cfg.url}/rest/v1/awards`, {
        method: 'POST',
        headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=representation' }),
        body: JSON.stringify({
          tournament_id: match.tournament_id,
          match_id: matchId,
          category: 'player_of_the_match',
          player_id: playerId,
          team_id: UUID_RE.test(String(body.teamId || '')) ? String(body.teamId) : null,
          status: 'confirmed',
          summary: String(body.summary || '').slice(0, 300),
          stats: body.stats && typeof body.stats === 'object' ? body.stats : {},
          shortlist,
          reason: String(body.reason || '').slice(0, 300),
          nominated_by: session.username,
          confirmed_by: session.username,
          confirmed_at: now,
          created_at: now,
          updated_at: now,
        }),
      });
      if (!awardRes.ok) {
        return NextResponse.json({ success: false, error: await readSupabaseError(awardRes, 'scoring confirm_motm') }, { status: 502 });
      }
      const matchUpd = await fetch(`${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(matchId)}`, {
        method: 'PATCH',
        headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify({ player_of_the_match_id: playerId, updated_at: now }),
      });
      if (!matchUpd.ok) {
        return NextResponse.json({ success: false, error: await readSupabaseError(matchUpd, 'scoring confirm_motm match') }, { status: 502 });
      }
      await writeAudit(cfg, session, 'MATCH_MOTM_CONFIRMED', 'matches', matchId, {
        playerId,
        playerName: player.full_name || '',
        shortlistCount: shortlist.length,
      });
      return NextResponse.json({ success: true, data: { matchId, playerId, confirmedBy: session.username, confirmedAt: now } });
    }

    if (action === 'compute_series_awards') {
      const tournamentId = String(body.tournamentId || match.tournament_id || '').trim();
      if (!UUID_RE.test(tournamentId) || tournamentId !== match.tournament_id) {
        return NextResponse.json({ success: false, error: 'Tournament mismatch' }, { status: 400 });
      }
      const matchesRes = await fetch(
        `${cfg.url}/rest/v1/matches?tournament_id=eq.${encodeURIComponent(tournamentId)}&select=id&archived_at=is.null`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!matchesRes.ok) throw new Error(await readSupabaseError(matchesRes, 'scoring compute_series_awards matches'));
      const matchRows = (await matchesRes.json()) as Array<{ id: string }>;
      const matchIds = (Array.isArray(matchRows) ? matchRows : []).map((m) => String(m.id)).filter(Boolean);
      if (matchIds.length === 0) {
        return NextResponse.json({ success: true, data: { categories: [], tournamentId } });
      }
      const statsRes = await fetch(
        `${cfg.url}/rest/v1/player_match_stats?match_id=in.(${matchIds.map((id) => encodeURIComponent(id)).join(',')})&select=match_id,player_id,team_id,runs_scored,balls_faced,fours,sixes,overs_bowled,maidens,runs_conceded,wickets,catches,run_outs,stumpings&limit=5000`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!statsRes.ok) throw new Error(await readSupabaseError(statsRes, 'scoring compute_series_awards stats'));
      const statRows = (await statsRes.json()) as Array<Record<string, any>>;
      const aggregated = new Map<string, SeriesPlayerStats & { matchIds: Set<string> }>();
      for (const row of Array.isArray(statRows) ? statRows : []) {
        const playerId = String(row.player_id || '');
        if (!UUID_RE.test(playerId)) continue;
        const prev =
          aggregated.get(playerId) ||
          ({
            playerId,
            playerName: '',
            teamId: String(row.team_id || ''),
            teamName: '',
            matches: 0,
            innings: 0,
            runs: 0,
            ballsFaced: 0,
            highestScore: 0,
            fifties: 0,
            hundreds: 0,
            fours: 0,
            sixes: 0,
            wickets: 0,
            ballsBowled: 0,
            runsConceded: 0,
            maidens: 0,
            catches: 0,
            runOuts: 0,
            stumpings: 0,
            playerOfMatch: 0,
            matchIds: new Set<string>(),
          } as SeriesPlayerStats & { matchIds: Set<string> });
        const matchKey = String(row.match_id || '');
        if (matchKey && !prev.matchIds.has(matchKey)) {
          prev.matchIds.add(matchKey);
          prev.matches += 1;
        }
        const runs = Number(row.runs_scored || 0);
        prev.innings += 1;
        prev.runs += runs;
        prev.ballsFaced += Number(row.balls_faced || 0);
        prev.highestScore = Math.max(prev.highestScore, runs);
        if (runs >= 100) prev.hundreds += 1;
        else if (runs >= 50) prev.fifties += 1;
        prev.fours += Number(row.fours || 0);
        prev.sixes += Number(row.sixes || 0);
        prev.wickets += Number(row.wickets || 0);
        const ovRaw = Number(row.overs_bowled || 0);
        const ovWhole = Math.trunc(ovRaw);
        const ovBalls = Math.round((ovRaw - ovWhole) * 10);
        prev.ballsBowled += ovWhole * 6 + Math.max(0, Math.min(5, ovBalls));
        prev.runsConceded += Number(row.runs_conceded || 0);
        prev.maidens = Number(prev.maidens || 0) + Number(row.maidens || 0);
        prev.catches += Number(row.catches || 0);
        prev.runOuts += Number(row.run_outs || 0);
        prev.stumpings += Number(row.stumpings || 0);
        if (row.team_id) prev.teamId = String(row.team_id);
        aggregated.set(playerId, prev);
      }
      const playerIds = [...aggregated.keys()];
      if (playerIds.length > 0) {
        const namesRes = await fetch(
          `${cfg.url}/rest/v1/players?id=in.(${playerIds.map((id) => encodeURIComponent(id)).join(',')})&select=id,full_name&limit=500`,
          { headers: adminHeaders(cfg), cache: 'no-store' }
        );
        if (namesRes.ok) {
          const names = await namesRes.json();
          if (Array.isArray(names)) {
            for (const p of names) {
              const entry = aggregated.get(String(p.id));
              if (entry) entry.playerName = String(p.full_name || 'Player');
            }
          }
        }
        const motmRes = await fetch(
          `${cfg.url}/rest/v1/matches?tournament_id=eq.${encodeURIComponent(tournamentId)}&player_of_the_match_id=not.is.null&select=player_of_the_match_id`,
          { headers: adminHeaders(cfg), cache: 'no-store' }
        );
        if (motmRes.ok) {
          const motmRows = await motmRes.json();
          if (Array.isArray(motmRows)) {
            for (const m of motmRows) {
              const entry = aggregated.get(String(m.player_of_the_match_id));
              if (entry) entry.playerOfMatch = Number(entry.playerOfMatch || 0) + 1;
            }
          }
        }
      }
      const statsList = [...aggregated.values()].map(({ matchIds: _m, ...rest }) => rest);
      const categories = computeSeriesAwardShortlists(statsList);
      return NextResponse.json({ success: true, data: { tournamentId, categories } });
    }

    if (action === 'confirm_series_award') {
      if (session.role !== 'admin') {
        return NextResponse.json({ success: false, error: 'Only administrators can confirm series awards' }, { status: 403 });
      }
      const category = String(body.category || '');
      if (!['player_of_series', 'best_batter', 'best_bowler', 'best_allrounder', 'best_wicketkeeper'].includes(category)) {
        return NextResponse.json({ success: false, error: 'Unsupported series award category' }, { status: 400 });
      }
      const playerId = String(body.playerId || '').trim();
      if (!UUID_RE.test(playerId)) {
        return NextResponse.json({ success: false, error: 'Valid playerId is required' }, { status: 400 });
      }
      const tRes = await fetch(
        `${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(match.tournament_id)}&select=id,status,name&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!tRes.ok) throw new Error(await readSupabaseError(tRes, 'scoring confirm_series_award tournament'));
      const tRows = await tRes.json();
      const tournament = Array.isArray(tRows) ? tRows[0] : null;
      if (!tournament) {
        return NextResponse.json({ success: false, error: 'Tournament not found' }, { status: 404 });
      }
      if (!canIssueSeriesAward(tournament.status)) {
        return NextResponse.json({ success: false, error: 'Series awards can only be confirmed for a completed tournament' }, { status: 409 });
      }
      const pRes = await fetch(
        `${cfg.url}/rest/v1/players?id=eq.${encodeURIComponent(playerId)}&select=id,full_name&archived_at=is.null&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      const pRows = pRes.ok ? await pRes.json() : [];
      const player = Array.isArray(pRows) ? pRows[0] : null;
      if (!player?.id) {
        return NextResponse.json({ success: false, error: 'Player not found' }, { status: 404 });
      }
      const revokeRes = await fetch(
        `${cfg.url}/rest/v1/awards?tournament_id=eq.${encodeURIComponent(match.tournament_id)}&category=eq.${encodeURIComponent(category)}&match_id=is.null&status=eq.confirmed`,
        {
          method: 'PATCH',
          headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
          body: JSON.stringify({ status: 'revoked', updated_at: new Date().toISOString() }),
        }
      );
      if (!revokeRes.ok) {
        return NextResponse.json({ success: false, error: await readSupabaseError(revokeRes, 'scoring confirm_series_award revoke') }, { status: 502 });
      }
      const now = new Date().toISOString();
      const awardRes = await fetch(`${cfg.url}/rest/v1/awards`, {
        method: 'POST',
        headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=representation' }),
        body: JSON.stringify({
          tournament_id: match.tournament_id,
          match_id: null,
          category,
          player_id: playerId,
          status: 'confirmed',
          summary: String(body.summary || '').slice(0, 300),
          stats: body.stats && typeof body.stats === 'object' ? body.stats : {},
          shortlist: Array.isArray(body.shortlist) ? body.shortlist.slice(0, 10) : [],
          reason: String(body.reason || '').slice(0, 300),
          nominated_by: session.username,
          confirmed_by: session.username,
          confirmed_at: now,
          created_at: now,
          updated_at: now,
        }),
      });
      if (!awardRes.ok) {
        return NextResponse.json({ success: false, error: await readSupabaseError(awardRes, 'scoring confirm_series_award') }, { status: 502 });
      }
      const createdRows = await awardRes.json();
      const created = Array.isArray(createdRows) ? createdRows[0] : createdRows;
      await writeAudit(cfg, session, 'SERIES_AWARD_CONFIRMED', 'tournaments', match.tournament_id, {
        category,
        playerId,
        playerName: player.full_name || '',
        awardId: created?.id || null,
      });
      return NextResponse.json({ success: true, data: { awardId: created?.id || null, category, playerId } });
    }

    if (action === 'revoke_award') {
      if (session.role !== 'admin') {
        return NextResponse.json({ success: false, error: 'Only administrators can revoke awards' }, { status: 403 });
      }
      const awardId = String(body.awardId || '').trim();
      if (!UUID_RE.test(awardId)) {
        return NextResponse.json({ success: false, error: 'Valid awardId is required' }, { status: 400 });
      }
      const aRes = await fetch(
        `${cfg.url}/rest/v1/awards?id=eq.${encodeURIComponent(awardId)}&select=id,tournament_id,match_id,category,status&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      const aRows = aRes.ok ? await aRes.json() : [];
      const award = Array.isArray(aRows) ? aRows[0] : null;
      if (!award) {
        return NextResponse.json({ success: false, error: 'Award not found' }, { status: 404 });
      }
      if (award.tournament_id !== match.tournament_id) {
        return NextResponse.json({ success: false, error: 'Award does not belong to this tournament' }, { status: 403 });
      }
      const upd = await fetch(`${cfg.url}/rest/v1/awards?id=eq.${encodeURIComponent(awardId)}`, {
        method: 'PATCH',
        headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify({ status: 'revoked', updated_at: new Date().toISOString() }),
      });
      if (!upd.ok) {
        return NextResponse.json({ success: false, error: await readSupabaseError(upd, 'scoring revoke_award') }, { status: 502 });
      }
      if (award.category === 'player_of_the_match' && award.match_id) {
        const mUpd = await fetch(`${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(String(award.match_id))}`, {
          method: 'PATCH',
          headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
          body: JSON.stringify({ player_of_the_match_id: null, updated_at: new Date().toISOString() }),
        });
        if (!mUpd.ok) console.error('[scoring] revoke_award match clear failed', mUpd.status);
      }
      await writeAudit(cfg, session, 'AWARD_REVOKED', 'awards', awardId, {
        category: award.category,
        matchId: award.match_id || null,
        tournamentId: award.tournament_id,
      });
      return NextResponse.json({ success: true, data: { revoked: true } });
    }

    return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '';
    console.error('[scoring]', message || 'Unexpected error');
    return serverError('scoring', err);
  }
}
