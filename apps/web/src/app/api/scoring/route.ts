import { NextResponse } from 'next/server';
import { adminHeaders, authorizeRequest, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../lib/apiAuth';
import { canPerformAction } from '@cricketmitra/shared';
import { computeUpdatedStandingRow } from '../../../shared/scoring/cricketEngine';
import type { StandingsRow } from '../../../shared/types/index';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface MatchRow {
  id: string;
  tournament_id: string;
  team_a_id: string;
  team_b_id: string;
  team_a_name?: string;
  team_b_name?: string;
  scorer_id?: string | null;
  status?: string;
  toss_winner_team_id?: string | null;
  toss_decision?: 'bat' | 'bowl' | null;
  winner_team_id?: string | null;
  win_margin?: string | null;
}

async function loadMatch(cfg: { url: string; key: string }, id: string): Promise<MatchRow | null> {
  if (!UUID_RE.test(id)) return null;
  const res = await fetch(
    `${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(id)}&select=id,tournament_id,team_a_id,team_b_id,scorer_id,status,toss_winner_team_id,toss_decision,winner_team_id,win_margin&limit=1`,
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

function canScoreMatch(session: { role: string; sub: string }, match: MatchRow): boolean {
  if (session.role === 'admin') return true;
  // Scorers must be explicitly assigned to the match. Unassigned matches fail closed.
  return canPerformAction(session.role, 'score_ball', {
    actorId: session.sub,
    assignedScorerId: match.scorer_id || null,
  });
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

async function applyCompletion(
  cfg: { url: string; key: string },
  match: MatchRow,
  params: {
    winnerTeamId: string;
    loserTeamId: string;
    winMargin: string;
    winnerRuns: number;
    winnerOversDecimal: number;
    loserRuns: number;
    loserOversDecimal: number;
    playerUpdates?: Array<{ playerName: string; runs?: number; balls?: number; wickets?: number }>;
  }
): Promise<{ applied: boolean; alreadyCompleted: boolean }> {
  const headers = adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=representation' });

  const originalMatchStatus = match.status || 'scheduled';
  if (match.winner_team_id && match.status === 'completed') {
    return { applied: true, alreadyCompleted: true };
  }

  const updatedStandings: Array<{ teamId: string; original: StandingsRow }> = [];
  let matchPatched = false;
  try {
    const matchRes = await fetch(`${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(match.id)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        status: 'completed',
        winner_team_id: params.winnerTeamId,
        win_margin: params.winMargin.slice(0, 100),
        result_published_at: null,
        updated_at: new Date().toISOString(),
      }),
    });
    if (!matchRes.ok) throw new Error(await readSupabaseError(matchRes, 'scoring complete match'));
    matchPatched = true;

    if (match.tournament_id) {
      const statsRes = await fetch(
        `${cfg.url}/rest/v1/team_tournament_stats?tournament_id=eq.${encodeURIComponent(match.tournament_id)}&select=*&team_id=in.(${encodeURIComponent(params.winnerTeamId)},${encodeURIComponent(params.loserTeamId)})`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!statsRes.ok) throw new Error(await readSupabaseError(statsRes, 'scoring stats fetch'));
      const rows = (await statsRes.json()) as StandingsRow[];
      for (const row of Array.isArray(rows) ? rows : []) {
        const isWinner = row.team_id === params.winnerTeamId;
        const updated = computeUpdatedStandingRow(row, {
          won: isWinner,
          runsScored: isWinner ? params.winnerRuns : params.loserRuns,
          oversFacedDecimal: isWinner ? params.winnerOversDecimal : params.loserOversDecimal,
          runsConceded: isWinner ? params.loserRuns : params.winnerRuns,
          oversBowledDecimal: isWinner ? params.loserOversDecimal : params.winnerOversDecimal,
        });
        const updRes = await fetch(
          `${cfg.url}/rest/v1/team_tournament_stats?tournament_id=eq.${encodeURIComponent(match.tournament_id ?? '')}&team_id=eq.${encodeURIComponent(row.team_id)}`,
          {
            method: 'PATCH',
            headers,
            body: JSON.stringify({
              played: updated.played,
              won: updated.won,
              lost: updated.lost,
              points: updated.points,
              runs_scored: updated.runs_scored,
              overs_faced: updated.overs_faced,
              runs_conceded: updated.runs_conceded,
              overs_bowled: updated.overs_bowled,
              net_run_rate: updated.net_run_rate,
            }),
          }
        );
        if (!updRes.ok) throw new Error(await readSupabaseError(updRes, 'scoring stats update'));
        updatedStandings.push({ teamId: row.team_id, original: { ...row } });
      }
    }
  } catch (completionErr: unknown) {
    // Best-effort compensating updates reduce the window for partial results
    // until a single Postgres RPC can wrap the whole completion transaction.
    for (const item of updatedStandings) {
      try {
        const restoreRes = await fetch(
          `${cfg.url}/rest/v1/team_tournament_stats?tournament_id=eq.${encodeURIComponent(match.tournament_id ?? '')}&team_id=eq.${encodeURIComponent(item.teamId)}`,
          {
            method: 'PATCH',
            headers,
            body: JSON.stringify({
              played: item.original.played,
              won: item.original.won,
              lost: item.original.lost,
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

  for (const pu of params.playerUpdates || []) {
    if (!pu.playerName || !pu.playerName.trim()) continue;
    try {
      const pRes = await fetch(
        `${cfg.url}/rest/v1/players?full_name=ilike.${encodeURIComponent(pu.playerName.trim())}&select=id,runs,wickets,matches&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!pRes.ok) {
        console.error('[scoring] player stat lookup failed', pRes.status);
        continue;
      }
      const rows = await pRes.json();
      const existing = Array.isArray(rows) ? rows[0] : null;
      if (!existing?.id) continue;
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

  return { applied: true, alreadyCompleted: false };
}

export async function POST(req: Request) {
  try {
    const auth = await authorizeRequest(req, {
      roles: ['admin', 'scorer'],
      permissions: ['score_assigned_matches'],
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
    if (!canScoreMatch(session, match)) {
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
      const res = await fetch(`${cfg.url}/rest/v1/match_score_snapshots?on_conflict=match_id`, {
        method: 'POST',
        headers,
        body: JSON.stringify([
          {
            match_id: matchId,
            snapshot,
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
      if (match.status === 'scheduled' && scoringStarted) {
        const upd = await fetch(`${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(matchId)}`, {
          method: 'PATCH',
          headers: adminHeaders(cfg, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({ status: 'in_progress', updated_at: new Date().toISOString() }),
        });
        if (!upd.ok) {
          return NextResponse.json(
            { success: false, error: await readSupabaseError(upd, 'scoring match status update') },
            { status: 502 }
          );
        }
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
      if (![match.team_a_id, match.team_b_id].includes(winnerId) || !['bat', 'bowl'].includes(decision)) {
        return NextResponse.json({ success: false, error: 'Invalid toss winner or decision' }, { status: 400 });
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
        data: { winnerTeamId: winnerId, decision, recordedBy: session.username, recordedAt: now },
      });
    }

    if (action === 'complete_match' || action === 'record_walkover') {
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
      if (action === 'record_walkover') {
        loserTeamId = winnerTeamId === match.team_a_id ? match.team_b_id : match.team_a_id;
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
        winnerTeamId,
        loserTeamId,
        winMargin,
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
      const innings = Math.max(1, Math.floor(Number(ev.innings) || 1));
      const legalBalls = Math.max(0, Math.floor(Number(ev.legal_balls) || 0));
      const idem = String(ev.idempotency_key || '').trim().slice(0, 180);
      if (!idem || idem.length < 8) {
        return NextResponse.json({ success: false, error: 'Idempotency key is required' }, { status: 400 });
      }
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
            runs_bat: Math.max(0, Math.floor(Number(ev.runs_bat) || 0)),
            extra_type: String(ev.extra_type || 'none').slice(0, 30),
            extra_runs: Math.max(0, Math.floor(Number(ev.extra_runs) || 0)),
            is_wicket: Boolean(ev.is_wicket),
            is_legal_delivery: ev.is_legal_delivery !== false,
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
      return NextResponse.json({ success: true });
    }

    if (action === 'delete_last_event') {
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
        return NextResponse.json({ success: false, error: 'Only administrators can publish official results' }, { status: 403 });
      }
      if (match.status !== 'completed' || !match.winner_team_id) {
        return NextResponse.json({ success: false, error: 'Only a completed match with a recorded winner can be published' }, { status: 409 });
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
        winMargin: match.win_margin || null,
        tournamentId: match.tournament_id,
      });
      return NextResponse.json({ success: true, data: { published: true } });
    }

    return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : '';
    console.error('[scoring]', message || 'Unexpected error');
    return serverError('scoring', err);
  }
}
