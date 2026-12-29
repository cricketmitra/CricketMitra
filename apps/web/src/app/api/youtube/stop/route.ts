import { NextResponse } from 'next/server';
import { adminHeaders, getSupabaseAdminConfig, readSupabaseError, serverError, authorizeRequest } from '../../../../lib/apiAuth';
import { canManageTournament } from '../../../../lib/tournamentOwnership';

function extractVideoId(url?: string | null): string {
  if (!url) return '';
  const match = url.match(/(?:v=|\/live\/|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  return match ? match[1] : '';
}

export async function POST(req: Request) {
  try {
    const auth = await authorizeRequest(req, { roles: ['admin', 'organizer'] });
    if ('response' in auth) return auth.response;
    const session = auth.session;
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, error: 'Invalid JSON body' }, { status: 400 });
    }
    const matchId = String(body?.matchId || '').trim();
    let broadcastId = String(body?.broadcastId || '').trim();
    if (broadcastId && !/^[A-Za-z0-9_-]{6,}$/.test(broadcastId)) {
      return NextResponse.json({ success: false, error: 'Invalid broadcastId' }, { status: 400 });
    }
    if (!matchId && !broadcastId) {
      return NextResponse.json({ success: false, error: 'matchId or broadcastId required' }, { status: 400 });
    }
    const cfg = getSupabaseAdminConfig();
    if (!cfg) return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 500 });
    const headers = adminHeaders(cfg, { 'Content-Type': 'application/json' });

    if (session.role !== 'admin') {
      const email = String(session.username || '').toLowerCase().trim();
      const permRes = await fetch(
        `${cfg.url}/rest/v1/platform_settings?key=eq.youtube_allowed_organizers&select=value&limit=1`,
        { headers, cache: 'no-store' }
      );
      if (!permRes.ok) {
        return NextResponse.json({ success: false, error: await readSupabaseError(permRes, 'youtube/stop permissions') }, { status: 502 });
      }
      const permRows = await permRes.json();
      const allowedList: string[] = Array.isArray(permRows) && Array.isArray(permRows[0]?.value?.allowed)
        ? permRows[0].value.allowed.map((x: unknown) => String(x).toLowerCase())
        : [];
      if (!email || !allowedList.includes(email)) {
        return NextResponse.json({ success: false, error: 'YouTube Live access is not enabled for your account.' }, { status: 403 });
      }
    }

    if (matchId) {
      const mRes = await fetch(
        `${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(matchId)}&select=youtube_live_url,youtube_stream_url,scorer_id,tournament_id&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!mRes.ok) return NextResponse.json({ success: false, error: await readSupabaseError(mRes, 'youtube/stop match') }, { status: 502 });
      const mRows = await mRes.json();
      const matchRow = Array.isArray(mRows) ? mRows[0] : null;
      if (!matchRow) return NextResponse.json({ success: false, error: 'Match not found' }, { status: 404 });
      if (session.role !== 'admin') {
        if (session.role === 'organizer') {
          const ownsTournament = await canManageTournament(cfg, session, String(matchRow.tournament_id || ''));
          if (!ownsTournament) {
            return NextResponse.json({ success: false, error: 'You can only stop broadcasts for your tournaments' }, { status: 403 });
          }
        }
      }
      if (!broadcastId) {
        broadcastId = extractVideoId(matchRow.youtube_live_url || matchRow.youtube_stream_url);
      }
    } else if (session.role !== 'admin') {
      // Non-admins must prove ownership of the match linked to this broadcastId
      const lookupRes = await fetch(
        `${cfg.url}/rest/v1/matches?or=(youtube_live_url.ilike.*${encodeURIComponent(broadcastId)}*,youtube_stream_url.ilike.*${encodeURIComponent(broadcastId)}*)&select=tournament_id&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!lookupRes.ok) {
        return NextResponse.json({ success: false, error: await readSupabaseError(lookupRes, 'youtube/stop lookup') }, { status: 502 });
      }
      const lookupRows = await lookupRes.json();
      const ownerMatch = Array.isArray(lookupRows) ? lookupRows[0] : null;
      if (!ownerMatch) {
        return NextResponse.json({ success: false, error: 'Broadcast is not linked to any match you manage' }, { status: 403 });
      }
      const ownsTournament = await canManageTournament(cfg, session, String(ownerMatch.tournament_id || ''));
      if (!ownsTournament) {
        return NextResponse.json({ success: false, error: 'You can only stop broadcasts for your tournaments' }, { status: 403 });
      }
    }

    if (!broadcastId) {
      return NextResponse.json({ success: false, skipped: true, error: 'No active YouTube broadcast ID found for match.' }, { status: 404 });
    }

    const clientId = process.env.GOOGLE_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET || process.env.YOUTUBE_CLIENT_SECRET;
    const tokRowRes = await fetch(
      `${cfg.url}/rest/v1/platform_settings?key=eq.youtube_oauth_tokens&select=value&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!tokRowRes.ok) return NextResponse.json({ success: false, error: await readSupabaseError(tokRowRes, 'youtube/stop token') }, { status: 502 });
    const tokRows = await tokRowRes.json();
    const refreshToken = Array.isArray(tokRows) && tokRows[0]?.value?.refresh_token;

    if (!clientId || !clientSecret || !refreshToken) {
      return NextResponse.json({ success: false, error: 'YouTube OAuth not configured or connected.' }, { status: 400 });
    }

    const refreshRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }).toString(),
    });
    const refreshData = await refreshRes.json();
    const accessToken = refreshData.access_token;
    if (!refreshRes.ok || !accessToken) {
      return NextResponse.json({ success: false, error: 'YouTube token expired.' }, { status: 401 });
    }

    const transitionRes = await fetch(
      `https://www.googleapis.com/youtube/v3/liveBroadcasts/transition?broadcastStatus=complete&id=${encodeURIComponent(broadcastId)}&part=id,status`,
      { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` } }
    );
    const transitionData = await transitionRes.json().catch(() => ({}));

    let auditLogged = true;
    try {
      const auditRes = await fetch(`${cfg.url}/rest/v1/audit_logs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'YOUTUBE_BROADCAST_STOPPED',
          entity_type: 'match',
          entity_id: matchId || broadcastId,
          details: {
            broadcastId,
            stoppedBy: session.username,
            role: session.role,
            status: transitionRes.ok ? 'complete' : 'attempted',
          },
        }),
      });
      if (!auditRes.ok) {
        auditLogged = false;
        console.error('[youtube/stop] audit log failed', auditRes.status);
      }
    } catch (auditErr: unknown) {
      auditLogged = false;
      console.error('[youtube/stop] audit log failed', auditErr instanceof Error ? auditErr.message : 'unknown');
    }

    if (!transitionRes.ok) {
      return NextResponse.json(
        { success: false, broadcastId, transitionOk: false, auditLogged, error: 'YouTube did not confirm broadcast completion.' },
        { status: 502 }
      );
    }
    return NextResponse.json({
      success: true,
      broadcastId,
      transitionOk: true,
      auditLogged,
      ...(auditLogged ? {} : { warning: 'Stream ended on YouTube, but the audit log entry could not be saved.' }),
      message: 'YouTube Live stream ended.',
    });
  } catch (err: unknown) {
    return serverError('youtube/stop', err);
  }
}
