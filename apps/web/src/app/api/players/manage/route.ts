import { NextRequest, NextResponse } from 'next/server';
import { adminHeaders, authorizeRequest, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../../lib/apiAuth';
import { canManageTournament } from '../../../../lib/tournamentOwnership';

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function digitsTail(value: unknown): string {
  return String(value ?? '').replace(/\D/g, '').slice(-10);
}

async function audit(
  cfg: { url: string; key: string },
  session: { username: string; role: string },
  action: string,
  playerId: string,
  details: Record<string, unknown>
) {
  try {
    await fetch(`${cfg.url}/rest/v1/audit_logs`, {
      method: 'POST',
      headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify({
        action,
        entity_type: 'players',
        entity_id: playerId,
        details: { actor: session.username, role: session.role, ...details },
      }),
    });
  } catch (err) {
    console.error('[players/manage] audit failed', action, err instanceof Error ? err.message : 'unknown');
  }
}

async function listRows(
  cfg: { url: string; key: string },
  path: string
): Promise<any[]> {
  const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
    headers: adminHeaders(cfg),
    cache: 'no-store',
  });
  if (!res.ok) return [];
  const rows = await res.json();
  return Array.isArray(rows) ? rows : [];
}

async function playerReferences(
  cfg: { url: string; key: string },
  playerId: string
): Promise<{
  matchStats: number;
  teamLinks: number;
  historyLinks: number;
  ballEvents: number;
  registrations: number;
  captaincies: number;
  playerOfMatchAwards: number;
  mergedFrom: number;
}> {
  const [stats, links, history, balls, regs, mergedFrom] = await Promise.all([
    listRows(cfg, `player_match_stats?player_id=eq.${encodeURIComponent(playerId)}&select=id`),
    listRows(cfg, `team_players?player_id=eq.${encodeURIComponent(playerId)}&select=id`),
    listRows(cfg, `player_team_history?player_id=eq.${encodeURIComponent(playerId)}&select=id`),
    listRows(
      cfg,
      `match_ball_events?or=(striker_id.eq.${encodeURIComponent(playerId)},non_striker_id.eq.${encodeURIComponent(playerId)},bowler_id.eq.${encodeURIComponent(playerId)},dismissed_player_id.eq.${encodeURIComponent(playerId)},assisted_by_player_id.eq.${encodeURIComponent(playerId)})&select=id&limit=1000`
    ),
    listRows(cfg, `players?id=eq.${encodeURIComponent(playerId)}&select=phone&limit=1`),
    listRows(cfg, `players?merged_into_player_id=eq.${encodeURIComponent(playerId)}&select=id&limit=50`),
  ]);
  const phone = digitsTail(regs[0]?.phone);
  const [matchedRegs, captaincies, awards] = await Promise.all([
    phone.length === 10
      ? listRows(
          cfg,
          `tournament_registrations?captain_phone=ilike.*${encodeURIComponent(phone)}*&select=id&limit=200`
        )
      : Promise.resolve([]),
    listRows(cfg, `teams?captain_id=eq.${encodeURIComponent(playerId)}&select=id&limit=50`),
    listRows(cfg, `matches?player_of_the_match_id=eq.${encodeURIComponent(playerId)}&select=id&limit=50`),
  ]);
  return {
    matchStats: stats.length,
    teamLinks: links.length,
    historyLinks: history.length,
    ballEvents: balls.length,
    registrations: matchedRegs.length,
    captaincies: captaincies.length,
    playerOfMatchAwards: awards.length,
    mergedFrom: mergedFrom.length,
  };
}

function statsFromPlayer(row: Record<string, any>) {
  return {
    matches: num(row.matches),
    innings: num(row.innings),
    runs: num(row.runs),
    highestScore: num(row.highest_score),
    highestScoreNotOut: row.highest_score_not_out === true,
    battingAverage: num(row.batting_average),
    strikeRate: num(row.batting_strike_rate),
    fifties: num(row.fifties),
    hundreds: num(row.hundreds),
    fours: num(row.fours),
    sixes: num(row.sixes),
    wickets: num(row.wickets),
    oversBowled: num(row.overs_bowled),
    runsConceded: num(row.runs_conceded),
    bowlingAverage: num(row.bowling_average),
    economy: num(row.bowling_economy),
    bestBowling: String(row.best_bowling_figures ?? '0/0'),
    catches: num(row.catches),
    runOuts: num(row.run_outs),
    stumpings: num(row.stumpings),
  };
}

/**
 * Centralized player lifetime record management.
 * GET returns stored lifetime stats plus computed aggregates from real match
 * stats/ball logs; POST performs lifecycle actions with audit logging.
 */
export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeRequest(req, {
      roles: ['admin', 'organizer', 'team_manager', 'scorer', 'player'],
    });
    if ('response' in auth) return auth.response;
    const session = auth.session;
    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json({ success: false, error: 'Supabase not configured' }, { status: 500 });
    }
    const url = new URL(req.url);
    const id = url.searchParams.get('id');
    const search = (url.searchParams.get('search') || '').trim().slice(0, 80);
    const role = String(session.role || '').toLowerCase();
    const includeArchived = url.searchParams.get('includeArchived') === 'true' && role === 'admin';

    if (id) {
      const rows = await listRows(cfg, `players?id=eq.${encodeURIComponent(id)}&select=*&limit=1`);
      const player = rows[0];
      if (!player) {
        return NextResponse.json({ success: false, error: 'Player not found' }, { status: 404 });
      }
      if (role === 'player' && player.user_id !== session.sub) {
        return NextResponse.json(
          { success: false, error: 'You can only view your own player profile' },
          { status: 403 }
        );
      }
      const [matchStats, teamLinks, history, references] = await Promise.all([
        listRows(cfg, `player_match_stats?player_id=eq.${encodeURIComponent(id)}&select=*&limit=500`),
        listRows(cfg, `team_players?player_id=eq.${encodeURIComponent(id)}&select=team_id,role,is_captain,is_vice_captain,jersey_number,joined_at`),
        listRows(cfg, `player_team_history?player_id=eq.${encodeURIComponent(id)}&select=team_id,tournament_id,year,role`),
        playerReferences(cfg, id),
      ]);
      const teamIds = Array.from(
        new Set(
          [...teamLinks, ...history]
            .map((row: any) => String(row.team_id || ''))
            .filter(Boolean)
        )
      );
      const teams =
        teamIds.length > 0
          ? await listRows(
              cfg,
              `teams?id=in.(${teamIds.map((t) => encodeURIComponent(t)).join(',')})&select=id,name,short_name,archived_at`
            )
          : [];
      const computed = {
        matches: new Set(matchStats.map((row: any) => String(row.match_id || '')).filter(Boolean)).size,
        runs: matchStats.reduce((sum: number, row: any) => sum + num(row.runs_scored), 0),
        ballsFaced: matchStats.reduce((sum: number, row: any) => sum + num(row.balls_faced), 0),
        fours: matchStats.reduce((sum: number, row: any) => sum + num(row.fours), 0),
        sixes: matchStats.reduce((sum: number, row: any) => sum + num(row.sixes), 0),
        wickets: matchStats.reduce((sum: number, row: any) => sum + num(row.wickets), 0),
        oversBowled: matchStats.reduce((sum: number, row: any) => sum + num(row.overs_bowled), 0),
        runsConceded: matchStats.reduce((sum: number, row: any) => sum + num(row.runs_conceded), 0),
        catches: matchStats.reduce((sum: number, row: any) => sum + num(row.catches), 0),
        runOuts: matchStats.reduce((sum: number, row: any) => sum + num(row.run_outs), 0),
        stumpings: matchStats.reduce((sum: number, row: any) => sum + num(row.stumpings), 0),
        fifities: matchStats.filter((row: any) => num(row.runs_scored) >= 50 && num(row.runs_scored) < 100).length,
        hundreds: matchStats.filter((row: any) => num(row.runs_scored) >= 100).length,
      };
      const stored = statsFromPlayer(player);
      return NextResponse.json({
        success: true,
        data: {
          player: {
            id: player.id,
            fullName: player.full_name,
            slug: player.slug,
            phone: player.phone ?? '',
            city: player.city ?? '',
            playingRole: player.playing_role ?? '',
            battingStyle: player.batting_style ?? '',
            bowlingStyle: player.bowling_style ?? '',
            profilePhotoUrl: player.profile_photo_url ?? null,
            status: player.status ?? 'active',
            archivedAt: player.archived_at ?? null,
            mergedIntoPlayerId: player.merged_into_player_id ?? null,
            createdByAccountId: player.created_by_account_id ?? null,
            createdAt: player.created_at ?? null,
          },
          stored,
          computed,
          lifetime: {
            ...stored,
            matches: Math.max(stored.matches, computed.matches),
            runs: Math.max(stored.runs, computed.runs),
            fours: Math.max(stored.fours, computed.fours),
            sixes: Math.max(stored.sixes, computed.sixes),
            wickets: Math.max(stored.wickets, computed.wickets),
            catches: Math.max(stored.catches, computed.catches),
          },
          teams,
          teamLinks,
          history,
          references,
        },
      });
    }

    const filters = [`select=*`, 'order=full_name.asc', 'limit=250'];
    if (!includeArchived) filters.push('archived_at=is.null');
    if (role === 'player') {
      filters.push(`user_id=eq.${encodeURIComponent(session.sub)}`);
    }
    if (search) {
      const safe = search.replace(/[(),*%\\]/g, '');
      filters.push(`full_name=ilike.*${encodeURIComponent(safe)}*`);
    }
    const res = await fetch(`${cfg.url}/rest/v1/players?${filters.join('&')}`, {
      headers: adminHeaders(cfg),
      cache: 'no-store',
    });
    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: await readSupabaseError(res, 'players/manage list') },
        { status: 502 }
      );
    }
    const rows = await res.json();
    return NextResponse.json({ success: true, data: Array.isArray(rows) ? rows : [] });
  } catch (err) {
    return serverError('players/manage GET', err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await authorizeRequest(req, {
      roles: ['admin', 'organizer'],
    });
    if ('response' in auth) return auth.response;
    const session = auth.session;
    const role = String(session.role || '').toLowerCase();
    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json({ success: false, error: 'Supabase not configured' }, { status: 500 });
    }
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, error: 'Invalid JSON body' }, { status: 400 });
    }
    const action = String(body.action || '');
    const id = String(body.id || '').trim();
    const reason = String(body.reason || '').trim().slice(0, 300);
    const headers = adminHeaders(cfg, {
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    });

    const fetchPlayer = async (playerId: string) => {
      const rows = await listRows(cfg, `players?id=eq.${encodeURIComponent(playerId)}&select=*&limit=1`);
      return rows[0] || null;
    };

    const organizerCanManage = async (player: Record<string, any>): Promise<boolean> => {
      if (role === 'admin') return true;
      if (role !== 'organizer') return false;
      if (player.created_by_account_id && player.created_by_account_id === session.sub) return true;
      const links = await listRows(
        cfg,
        `team_players?player_id=eq.${encodeURIComponent(String(player.id))}&select=team_id&limit=50`
      );
      const teamIds = links.map((link: any) => String(link.team_id || '')).filter(Boolean);
      if (teamIds.length === 0) return false;
      const teams = await listRows(
        cfg,
        `teams?id=in.(${teamIds.map((t) => encodeURIComponent(t)).join(',')})&select=name&limit=50`
      );
      for (const team of teams) {
        if (!team?.name) continue;
        const regs = await listRows(
          cfg,
          `tournament_registrations?team_name=eq.${encodeURIComponent(String(team.name))}&select=tournament_id&limit=50`
        );
        for (const reg of regs) {
          if (reg?.tournament_id && (await canManageTournament(cfg, session, String(reg.tournament_id)))) {
            return true;
          }
        }
      }
      return false;
    };

    if (action === 'merge') {
      if (role !== 'admin') {
        return NextResponse.json({ success: false, error: 'Only admins can merge duplicate players' }, { status: 403 });
      }
      const sourceId = String(body.sourceId || '').trim();
      const targetId = String(body.targetId || '').trim();
      if (!sourceId || !targetId || sourceId === targetId) {
        return NextResponse.json({ success: false, error: 'Distinct sourceId and targetId are required' }, { status: 400 });
      }
      const source = await fetchPlayer(sourceId);
      const target = await fetchPlayer(targetId);
      if (!source || !target) {
        return NextResponse.json({ success: false, error: 'Source or target player not found' }, { status: 404 });
      }
      if (source.merged_into_player_id) {
        return NextResponse.json({ success: false, error: 'Source player is already merged' }, { status: 409 });
      }
      const mergedStats = {
        matches: num(target.matches) + num(source.matches),
        innings: num(target.innings) + num(source.innings),
        runs: num(target.runs) + num(source.runs),
        highest_score: Math.max(num(target.highest_score), num(source.highest_score)),
        highest_score_not_out:
          num(source.highest_score) > num(target.highest_score)
            ? source.highest_score_not_out === true
            : target.highest_score_not_out === true,
        fifties: num(target.fifties) + num(source.fifties),
        hundreds: num(target.hundreds) + num(source.hundreds),
        fours: num(target.fours) + num(source.fours),
        sixes: num(target.sixes) + num(source.sixes),
        wickets: num(target.wickets) + num(source.wickets),
        overs_bowled: (() => {
          const toBalls = (ov: number) => Math.trunc(ov) * 6 + Math.max(0, Math.min(5, Math.round((ov - Math.trunc(ov)) * 10)));
          const totalBalls = toBalls(num(target.overs_bowled)) + toBalls(num(source.overs_bowled));
          return Number(`${Math.floor(totalBalls / 6)}.${totalBalls % 6}`);
        })(),
        runs_conceded: num(target.runs_conceded) + num(source.runs_conceded),
        catches: num(target.catches) + num(source.catches),
        run_outs: num(target.run_outs) + num(source.run_outs),
        stumpings: num(target.stumpings) + num(source.stumpings),
        updated_at: new Date().toISOString(),
      };
      // Roster history moves to the surviving profile; historical scorecards and
      // match ball events are never rewritten. The source profile is retained as
      // an archived pointer for audit and reference integrity.
      const sourceTeamLinks = await listRows(
        cfg,
        `team_players?player_id=eq.${encodeURIComponent(sourceId)}&select=id,team_id`
      );
      const targetTeamIds = new Set(
        (
          await listRows(cfg, `team_players?player_id=eq.${encodeURIComponent(targetId)}&select=team_id`)
        ).map((row: any) => String(row.team_id || ''))
      );
      for (const link of sourceTeamLinks) {
        if (link.team_id && targetTeamIds.has(String(link.team_id))) {
          await fetch(`${cfg.url}/rest/v1/team_players?id=eq.${encodeURIComponent(String(link.id))}`, {
            method: 'DELETE',
            headers: adminHeaders(cfg),
          });
        } else if (link.id) {
          await fetch(`${cfg.url}/rest/v1/team_players?id=eq.${encodeURIComponent(String(link.id))}`, {
            method: 'PATCH',
            headers,
            body: JSON.stringify({ player_id: targetId }),
          });
        }
      }
      await fetch(`${cfg.url}/rest/v1/player_team_history?player_id=eq.${encodeURIComponent(sourceId)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ player_id: targetId }),
      });
      const targetRes = await fetch(`${cfg.url}/rest/v1/players?id=eq.${encodeURIComponent(targetId)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(mergedStats),
      });
      if (!targetRes.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(targetRes, 'players/manage merge target') },
          { status: 502 }
        );
      }
      const sourceRes = await fetch(`${cfg.url}/rest/v1/players?id=eq.${encodeURIComponent(sourceId)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          merged_into_player_id: targetId,
          status: 'inactive',
          archived_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }),
      });
      if (!sourceRes.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(sourceRes, 'players/manage merge source') },
          { status: 502 }
        );
      }
      await audit(cfg, session, 'PLAYER_MERGED', sourceId, {
        targetPlayerId: targetId,
        sourceName: source.full_name,
        targetName: target.full_name,
        reason,
      });
      return NextResponse.json({ success: true, mergedInto: targetId });
    }

    if (!id) {
      return NextResponse.json({ success: false, error: 'Player id is required' }, { status: 400 });
    }
    const player = await fetchPlayer(id);
    if (!player) {
      return NextResponse.json({ success: false, error: 'Player not found' }, { status: 404 });
    }

    if (action === 'delete_permanent' || action === 'anonymize') {
      if (role !== 'admin') {
        return NextResponse.json(
          { success: false, error: 'Permanent delete/anonymize is restricted to administrators' },
          { status: 403 }
        );
      }
      const refs = await playerReferences(cfg, id);
      const totalRefs =
        refs.matchStats +
        refs.teamLinks +
        refs.historyLinks +
        refs.ballEvents +
        refs.registrations +
        refs.captaincies +
        refs.playerOfMatchAwards +
        refs.mergedFrom;
      if (action === 'delete_permanent') {
        if (totalRefs > 0) {
          return NextResponse.json(
            {
              success: false,
              error: 'Player has historical references; archive, merge or anonymize instead of permanent delete.',
              references: refs,
            },
            { status: 409 }
          );
        }
        const delRes = await fetch(`${cfg.url}/rest/v1/players?id=eq.${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: adminHeaders(cfg),
        });
        if (!delRes.ok) {
          return NextResponse.json(
            { success: false, error: await readSupabaseError(delRes, 'players/manage delete') },
            { status: 502 }
          );
        }
        await audit(cfg, session, 'PLAYER_PERMANENTLY_DELETED', id, {
          snapshot: {
            fullName: player.full_name,
            stats: statsFromPlayer(player),
          },
          references: refs,
          reason,
        });
        return NextResponse.json({ success: true, deleted: true });
      }
      const anonSlug = `anonymized-${id.slice(0, 8)}-${Date.now().toString(36)}`;
      const anonRes = await fetch(`${cfg.url}/rest/v1/players?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          full_name: 'Anonymous Player',
          slug: anonSlug,
          phone: null,
          profile_photo_url: null,
          city: '',
          status: 'inactive',
          archived_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }),
      });
      if (!anonRes.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(anonRes, 'players/manage anonymize') },
          { status: 502 }
        );
      }
      await audit(cfg, session, 'PLAYER_ANONYMIZED', id, {
        reason,
        aggregateStatsPreserved: statsFromPlayer(player),
        references: refs,
      });
      return NextResponse.json({ success: true, anonymized: true });
    }

    if (!(await organizerCanManage(player))) {
      return NextResponse.json(
        { success: false, error: 'You can only manage players you created or linked to your tournaments' },
        { status: 403 }
      );
    }

    const now = new Date().toISOString();
    let patch: Record<string, unknown> | null = null;
    let auditAction = '';
    if (action === 'archive') {
      patch = { archived_at: now, status: 'inactive', updated_at: now };
      auditAction = 'PLAYER_ARCHIVED';
    } else if (action === 'restore') {
      patch = { archived_at: null, status: 'active', updated_at: now };
      auditAction = 'PLAYER_RESTORED';
    } else if (action === 'deactivate') {
      patch = { status: 'inactive', updated_at: now };
      auditAction = 'PLAYER_DEACTIVATED';
    } else if (action === 'activate') {
      patch = { status: 'active', archived_at: null, updated_at: now };
      auditAction = 'PLAYER_ACTIVATED';
    }
    if (!patch) {
      return NextResponse.json(
        { success: false, error: 'Unsupported action. Use activate, deactivate, archive, restore, merge, anonymize or delete_permanent.' },
        { status: 400 }
      );
    }
    const res = await fetch(`${cfg.url}/rest/v1/players?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: await readSupabaseError(res, 'players/manage lifecycle') },
        { status: 502 }
      );
    }
    await audit(cfg, session, auditAction, id, {
      playerName: player.full_name,
      reason,
    });
    return NextResponse.json({ success: true, data: player });
  } catch (err) {
    return serverError('players/manage POST', err);
  }
}
