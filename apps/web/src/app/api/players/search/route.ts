import { NextResponse } from 'next/server';
import { adminHeaders, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../../lib/apiAuth';

const recent = new Map<string, number[]>();

function rateLimitOk(ip: string): boolean {
  const now = Date.now();
  const list = (recent.get(ip) || []).filter((t) => now - t < 60 * 1000);
  if (list.length >= 60) {
    recent.set(ip, list);
    return false;
  }
  list.push(now);
  recent.set(ip, list);
  if (recent.size > 5000) recent.clear();
  return true;
}

function sanitizePlayer(row: any) {
  return {
    id: String(row.id),
    user_id: null,
    full_name: String(row.full_name || ''),
    slug: String(row.slug || row.id),
    profile_photo_url: null,
    batting_style: row.batting_style || 'Right-hand bat',
    bowling_style: row.bowling_style || 'None',
    playing_role: row.playing_role || 'Batsman',
    city: row.city || '',
    matches: Number(row.matches || 0),
    innings: Number(row.innings || 0),
    runs: Number(row.runs || 0),
    highest_score: Number(row.highest_score || 0),
    highest_score_not_out: false,
    batting_average: Number(row.batting_average || 0),
    batting_strike_rate: Number(row.batting_strike_rate || 0),
    fifties: Number(row.fifties || 0),
    hundreds: Number(row.hundreds || 0),
    fours: Number(row.fours || 0),
    sixes: Number(row.sixes || 0),
    wickets: Number(row.wickets || 0),
    overs_bowled: Number(row.overs_bowled || 0),
    runs_conceded: Number(row.runs_conceded || 0),
    bowling_average: Number(row.bowling_average || 0),
    bowling_economy: Number(row.bowling_economy || 0),
    best_bowling_figures: row.best_bowling_figures || '0/0',
    catches: Number(row.catches || 0),
    run_outs: Number(row.run_outs || 0),
    stumpings: Number(row.stumpings || 0),
    teams_played_for: Array.isArray(row.teams_played_for) ? row.teams_played_for : [],
    venues_played_at: Array.isArray(row.venues_played_at) ? row.venues_played_at : [],
    recent_matches: [],
    created_at: row.created_at || new Date().toISOString(),
    updated_at: row.updated_at || new Date().toISOString(),
  };
}

export async function GET(req: Request) {
  try {
    const ip = (req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
    if (!rateLimitOk(ip)) {
      return NextResponse.json({ success: false, error: 'Too many requests' }, { status: 429 });
    }
    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 500 });
    }
    const url = new URL(req.url);
    const rawQ = (url.searchParams.get('q') || '').trim().slice(0, 80);
    const select = 'id,full_name,slug,batting_style,bowling_style,playing_role,city,matches,innings,runs,highest_score,batting_average,batting_strike_rate,fifties,hundreds,fours,sixes,wickets,overs_bowled,runs_conceded,bowling_average,bowling_economy,best_bowling_figures,catches,run_outs,stumpings,teams_played_for,venues_played_at,created_at,updated_at';
    let query = `${cfg.url}/rest/v1/players?select=${select}&archived_at=is.null&limit=15`;
    if (rawQ) {
      const safe = encodeURIComponent(rawQ.replace(/[(),*]/g, ' ').trim());
      if (!safe) return NextResponse.json({ success: true, data: [] });
      query = `${cfg.url}/rest/v1/players?select=${select}&archived_at=is.null&or=(full_name.ilike.*${safe}*,city.ilike.*${safe}*)&limit=15`;
    } else {
      query += '&order=runs.desc';
    }
    const res = await fetch(query, { headers: adminHeaders(cfg), cache: 'no-store' });
    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: await readSupabaseError(res, 'players search') },
        { status: 502 }
      );
    }
    const rows = await res.json();
    return NextResponse.json({
      success: true,
      data: Array.isArray(rows) ? rows.map(sanitizePlayer) : [],
    });
  } catch (err: unknown) {
    return serverError('players search', err);
  }
}
