import { NextResponse } from 'next/server';
import { adminHeaders, getSupabaseAdminConfig, readSupabaseError, serverError, authorizeRequest } from '../../../../lib/apiAuth';
import { canManageTournament } from '../../../../lib/tournamentOwnership';
import { getSiteUrl } from '../../../../lib/siteConfig';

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
    const title = String(body?.title || 'CricketMitra Live Match').trim().slice(0, 95);
    const startedByEmail = session.username.toLowerCase();
    const startedByRole = session.role;
    const tournamentNameInput = String(body?.tournamentName || '').trim().slice(0, 120);

    if (!matchId || !/^[A-Za-z0-9_-]{6,}$/.test(matchId)) {
      return NextResponse.json({ success: false, error: 'A valid matchId is required' }, { status: 400 });
    }

    const clientId = process.env.GOOGLE_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET || process.env.YOUTUBE_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return NextResponse.json(
        {
          success: false,
          needsSetup: true,
          error: 'Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Vercel to enable 1-tap YouTube Live.',
        },
        { status: 503 }
      );
    }

    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 500 });
    }

    const headers = adminHeaders(cfg, { 'Content-Type': 'application/json' });

    // Verify match exists and caller may broadcast it.
    const matchCheck = await fetch(
      `${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(matchId)}&select=id,scorer_id,tournament_id,status&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!matchCheck.ok) {
      return NextResponse.json({ success: false, error: await readSupabaseError(matchCheck, 'youtube/broadcast match') }, { status: 502 });
    }
    const matchRows = await matchCheck.json();
    const matchRow = Array.isArray(matchRows) ? matchRows[0] : null;
    if (!matchRow) {
      return NextResponse.json({ success: false, error: 'Match not found' }, { status: 404 });
    }
    const matchStatus = String(matchRow.status || '').toLowerCase();
    if (['completed', 'abandoned', 'no_result', 'cancelled'].includes(matchStatus)) {
      return NextResponse.json(
        { success: false, error: 'Cannot start YouTube Live for a completed or closed match.' },
        { status: 400 }
      );
    }
    if (startedByRole === 'organizer') {
      const ownsTournament = await canManageTournament(cfg, session, String(matchRow.tournament_id || ''));
      if (!ownsTournament) {
        return NextResponse.json({ success: false, error: 'You can only broadcast matches in your tournaments' }, { status: 403 });
      }
    }
    if (startedByRole === 'scorer' && matchRow.scorer_id !== session.sub) {
      return NextResponse.json({ success: false, error: 'You can only broadcast assigned matches' }, { status: 403 });
    }

    // Check Admin-controlled YouTube Live allowlist for non-admin users (default: DENY).
    if (startedByRole !== 'admin') {
      if (startedByRole !== 'organizer' || !startedByEmail) {
        return NextResponse.json(
          { success: false, error: 'YouTube Live broadcast is only available for Admin and explicitly allowed organizers.' },
          { status: 403 }
        );
      }
      const permRes = await fetch(
        `${cfg.url}/rest/v1/platform_settings?key=eq.youtube_allowed_organizers&select=value&limit=1`,
        { headers, cache: 'no-store' }
      );
      if (!permRes.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(permRes, 'youtube/broadcast permissions') },
          { status: 502 }
        );
      }
      const permRows = await permRes.json();
      const allowedList: string[] = Array.isArray(permRows) && Array.isArray(permRows[0]?.value?.allowed)
        ? permRows[0].value.allowed.map((x: any) => String(x).toLowerCase())
        : [];
      if (!allowedList.includes(startedByEmail)) {
        return NextResponse.json(
          {
            success: false,
            error: 'YouTube Live is disabled for your account by default. Ask Admin to allow YouTube Live access.',
          },
          { status: 403 }
        );
      }
    }

    const tokRowRes = await fetch(
      `${cfg.url}/rest/v1/platform_settings?key=eq.youtube_oauth_tokens&select=value&limit=1`,
      { headers, cache: 'no-store' }
    );
    if (!tokRowRes.ok) {
      return NextResponse.json(
        { success: false, error: await readSupabaseError(tokRowRes, 'youtube/broadcast token lookup') },
        { status: 502 }
      );
    }
    const tokRows = await tokRowRes.json();
    const refreshToken = Array.isArray(tokRows) && tokRows[0]?.value?.refresh_token;
    if (!refreshToken) {
      return NextResponse.json(
        {
          success: false,
          needsConnect: true,
          connectUrl: `${getSiteUrl()}/api/youtube/auth`,
          error: 'YouTube channel not connected yet. Only Admin can connect the official YouTube channel.',
        },
        { status: 401 }
      );
    }

    // Fetch match & tournament info for auto-description and stage/year in title
    let tournamentName = tournamentNameInput;
    let venueName = '';
    let roundName = '';
    let matchYear = String(new Date().getFullYear());
    try {
      const mRes = await fetch(
        `${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(matchId)}&select=venue,round_name,match_date,tournament_id&limit=1`,
        { headers, cache: 'no-store' }
      );
      const mRows = mRes.ok ? await mRes.json() : [];
      if (Array.isArray(mRows) && mRows[0]) {
        venueName = String(mRows[0].venue || '').trim();
        roundName = String(mRows[0].round_name || '').trim();
        if (mRows[0].match_date) {
          const parsedYear = new Date(String(mRows[0].match_date)).getFullYear();
          if (Number.isFinite(parsedYear) && parsedYear >= 2020) {
            matchYear = String(parsedYear);
          }
        }
        if (!tournamentName && mRows[0].tournament_id) {
          const tRes = await fetch(
            `${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(mRows[0].tournament_id)}&select=name&limit=1`,
            { headers, cache: 'no-store' }
          );
          const tRows = tRes.ok ? await tRes.json() : [];
          if (Array.isArray(tRows) && tRows[0]?.name) {
            tournamentName = String(tRows[0].name).trim();
          }
        }
      }
    } catch (metadataErr: unknown) {
      console.warn('[youtube/broadcast] metadata enrichment failed', metadataErr instanceof Error ? metadataErr.message : 'unknown');
    }

    const siteUrl = getSiteUrl();
    const baseTitle = title.replace(' • Live Cricket', '').trim();
    const stagePart = roundName && !baseTitle.toLowerCase().includes(roundName.toLowerCase())
      ? `${roundName} ${matchYear}`
      : matchYear;
    const fullTitle = [baseTitle, stagePart, tournamentName].filter(Boolean).join(' | ').slice(0, 98);
    const description = [
      `Watch ${baseTitle} LIVE on CricketMitra!`,
      roundName ? `Stage: ${roundName} (${matchYear})` : `Season: ${matchYear}`,
      tournamentName ? `Tournament: ${tournamentName}` : '',
      venueName ? `Venue: ${venueName}` : '',
      '',
      `Live Ball-by-Ball Scorecard: ${siteUrl}/match/${matchId}`,
      '',
      '#CricketMitra #LiveCricket #LocalCricket #TennisBallCricket',
    ]
      .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
      .join('\n');

    // 1. Exchange refresh_token for access_token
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
      return NextResponse.json({ success: false, error: 'YouTube token expired. Admin must reconnect YouTube channel.' }, { status: 401 });
    }

    const ytHeaders = {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    };

    // 2. Create YouTube Live Broadcast
    const broadcastRes = await fetch(
      'https://www.googleapis.com/youtube/v3/liveBroadcasts?part=snippet,status,contentDetails',
      {
        method: 'POST',
        headers: ytHeaders,
        body: JSON.stringify({
          snippet: {
            title: fullTitle,
            description,
            scheduledStartTime: new Date().toISOString(),
          },
          status: {
            privacyStatus: 'public',
            selfDeclaredMadeForKids: false,
          },
          contentDetails: {
            enableAutoStart: true,
            enableAutoStop: true,
          },
        }),
      }
    );
    const broadcast = await broadcastRes.json();
    if (!broadcastRes.ok || !broadcast.id) {
      return NextResponse.json(
        { success: false, error: 'Failed to create YouTube broadcast' },
        { status: 502 }
      );
    }

    // 3. Create YouTube Live Stream (RTMP)
    const streamRes = await fetch(
      'https://www.googleapis.com/youtube/v3/liveStreams?part=snippet,cdn,status',
      {
        method: 'POST',
        headers: ytHeaders,
        body: JSON.stringify({
          snippet: { title: `${fullTitle} Stream`.slice(0, 95) },
          cdn: {
            frameRate: 'variable',
            ingestionType: 'rtmp',
            resolution: 'variable',
          },
        }),
      }
    );
    const stream = await streamRes.json();
    if (!streamRes.ok || !stream.id) {
      return NextResponse.json(
        { success: false, error: 'Failed to create YouTube RTMP stream' },
        { status: 502 }
      );
    }

    async function cleanupYoutubeResources() {
      try {
        const cleanupResults = await Promise.allSettled([
          fetch(
            `https://www.googleapis.com/youtube/v3/liveBroadcasts?id=${encodeURIComponent(broadcast.id)}`,
            { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } }
          ),
          fetch(
            `https://www.googleapis.com/youtube/v3/liveStreams?id=${encodeURIComponent(stream.id)}`,
            { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } }
          ),
        ]);
        for (const result of cleanupResults) {
          if (result.status === 'rejected') {
            console.error('[youtube/broadcast] cleanup request failed', result.reason instanceof Error ? result.reason.message : 'unknown');
          } else if (!result.value.ok) {
            console.error('[youtube/broadcast] cleanup request status', result.value.status);
          }
        }
      } catch (cleanupErr: unknown) {
        console.error('[youtube/broadcast] cleanup failed', cleanupErr instanceof Error ? cleanupErr.message : 'unknown');
      }
    }

    // 4. Bind Broadcast <-> Stream
    const bindRes = await fetch(
      `https://www.googleapis.com/youtube/v3/liveBroadcasts/bind?id=${encodeURIComponent(broadcast.id)}&part=id,contentDetails&streamId=${encodeURIComponent(stream.id)}`,
      { method: 'POST', headers: ytHeaders }
    );
    if (!bindRes.ok) {
      console.error('[youtube/broadcast] bind failed', bindRes.status);
      await cleanupYoutubeResources();
      return NextResponse.json(
        { success: false, error: 'Failed to bind YouTube broadcast to the RTMP stream.' },
        { status: 502 }
      );
    }

    const ingestion = stream.cdn?.ingestionInfo || {};
    const watchUrl = `https://www.youtube.com/watch?v=${broadcast.id}`;
    const rtmpUrl = ingestion.ingestionAddress || 'rtmp://a.rtmp.youtube.com/live2';
    const streamKey = ingestion.streamName || '';

    // 5. Auto-save watchUrl on the match row & record audit log
    let matchSaveRes: Response | null = null;
    let matchSaveError: unknown = null;
    try {
      matchSaveRes = await fetch(`${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(matchId)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          youtube_live_url: watchUrl,
          youtube_stream_url: watchUrl,
          updated_at: new Date().toISOString(),
        }),
      });
    } catch (err: unknown) {
      matchSaveError = err;
    }

    if (matchSaveError || !matchSaveRes || !matchSaveRes.ok) {
      if (matchSaveRes && !matchSaveRes.ok) {
        await readSupabaseError(matchSaveRes, 'youtube/broadcast save match url');
      } else {
        console.error(
          '[youtube/broadcast] save match url failed',
          matchSaveError instanceof Error ? matchSaveError.message : 'unknown'
        );
      }
      await cleanupYoutubeResources();
      return NextResponse.json(
        { success: false, error: 'Could not link the YouTube broadcast to this match. Broadcast resources were cleaned up.' },
        { status: 502 }
      );
    }

    let auditRes: Response | null = null;
    try {
      auditRes = await fetch(`${cfg.url}/rest/v1/audit_logs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'YOUTUBE_BROADCAST_STARTED',
          entity_type: 'match',
          entity_id: matchId,
          details: {
            broadcastId: broadcast.id,
            watchUrl,
            startedBy: startedByEmail || session.username || startedByRole || 'official',
          },
        }),
      });
    } catch (auditErr: unknown) {
      console.error('[youtube/broadcast] audit log failed', auditErr instanceof Error ? auditErr.message : 'unknown');
    }
    if (auditRes && !auditRes.ok) {
      console.error('[youtube/broadcast] audit log failed', auditRes.status);
    }
    const auditLogged = Boolean(auditRes && auditRes.ok);

    return NextResponse.json({
      success: true,
      broadcastId: broadcast.id,
      watchUrl,
      rtmpUrl,
      streamKey,
      auditLogged,
      ...(auditLogged ? {} : { warning: 'Broadcast started, but the audit log entry could not be saved.' }),
    });
  } catch (err: unknown) {
    return serverError('youtube/broadcast', err);
  }
}
