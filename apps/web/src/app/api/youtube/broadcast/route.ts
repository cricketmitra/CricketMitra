import { NextResponse } from 'next/server';

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url, key };
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const matchId = String(body?.matchId || '').trim();
    const title = String(body?.title || 'CricketMitra Live Match').trim().slice(0, 95);
    const startedByEmail = String(body?.startedByEmail || '').trim().toLowerCase();
    const startedByRole = String(body?.startedByRole || '').trim().toLowerCase();
    const tournamentNameInput = String(body?.tournamentName || '').trim();

    if (!matchId) {
      return NextResponse.json({ success: false, error: 'matchId is required' }, { status: 400 });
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

    const cfg = getSupabaseConfig();
    if (!cfg) {
      return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 500 });
    }

    const headers = {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
    };

    // Check Admin-controlled YouTube Live permission for non-admin users
    if (startedByRole !== 'admin' && startedByEmail) {
      const permRes = await fetch(
        `${cfg.url}/rest/v1/platform_settings?key=eq.youtube_blocked_organizers&select=value&limit=1`,
        { headers, cache: 'no-store' }
      );
      const permRows = permRes.ok ? await permRes.json() : [];
      const blockedList: string[] = Array.isArray(permRows) && Array.isArray(permRows[0]?.value?.blocked)
        ? permRows[0].value.blocked.map((x: any) => String(x).toLowerCase())
        : [];
      if (blockedList.includes(startedByEmail)) {
        return NextResponse.json(
          {
            success: false,
            error: 'Your YouTube Live broadcast permission is currently disabled by Admin.',
          },
          { status: 403 }
        );
      }
    }

    const tokRowRes = await fetch(
      `${cfg.url}/rest/v1/platform_settings?key=eq.youtube_oauth_tokens&select=value&limit=1`,
      { headers, cache: 'no-store' }
    );
    const tokRows = tokRowRes.ok ? await tokRowRes.json() : [];
    const refreshToken = Array.isArray(tokRows) && tokRows[0]?.value?.refresh_token;
    if (!refreshToken) {
      return NextResponse.json(
        {
          success: false,
          needsConnect: true,
          connectUrl: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://cricketmitra.vercel.app'}/api/youtube/auth`,
          error: 'YouTube channel not connected yet. Only Admin can connect the official YouTube channel.',
        },
        { status: 401 }
      );
    }

    // Fetch match & tournament info for auto-description
    let tournamentName = tournamentNameInput;
    let venueName = '';
    try {
      const mRes = await fetch(
        `${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(matchId)}&select=venue,tournament_id&limit=1`,
        { headers, cache: 'no-store' }
      );
      const mRows = mRes.ok ? await mRes.json() : [];
      if (Array.isArray(mRows) && mRows[0]) {
        venueName = String(mRows[0].venue || '').trim();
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
    } catch {
      // Ignore metadata enrichment failure
    }

    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://cricketmitra.vercel.app').split(',')[0].trim();
    const fullTitle = tournamentName
      ? `${title.replace(' • Live Cricket', '')} | ${tournamentName}`.slice(0, 95)
      : title;
    const description = [
      `Watch ${title} LIVE on CricketMitra!`,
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
        { success: false, error: broadcast?.error?.message || 'Failed to create YouTube broadcast' },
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
            frameRate: '30fps',
            ingestionType: 'rtmp',
            resolution: '1080p',
          },
        }),
      }
    );
    const stream = await streamRes.json();
    if (!streamRes.ok || !stream.id) {
      return NextResponse.json(
        { success: false, error: stream?.error?.message || 'Failed to create YouTube RTMP stream' },
        { status: 502 }
      );
    }

    // 4. Bind Broadcast <-> Stream
    await fetch(
      `https://www.googleapis.com/youtube/v3/liveBroadcasts/bind?id=${encodeURIComponent(broadcast.id)}&part=id,contentDetails&streamId=${encodeURIComponent(stream.id)}`,
      { method: 'POST', headers: ytHeaders }
    );

    const ingestion = stream.cdn?.ingestionInfo || {};
    const watchUrl = `https://www.youtube.com/watch?v=${broadcast.id}`;
    const rtmpUrl = ingestion.ingestionAddress || 'rtmp://a.rtmp.youtube.com/live2';
    const streamKey = ingestion.streamName || '';

    // 5. Auto-save watchUrl on the match row & record audit log
    await Promise.all([
      fetch(`${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(matchId)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          youtube_live_url: watchUrl,
          youtube_stream_url: watchUrl,
          updated_at: new Date().toISOString(),
        }),
      }),
      fetch(`${cfg.url}/rest/v1/audit_logs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'YOUTUBE_BROADCAST_STARTED',
          entity_type: 'match',
          entity_id: matchId,
          metadata: {
            broadcastId: broadcast.id,
            watchUrl,
            startedBy: startedByEmail || startedByRole || 'official',
          },
        }),
      }).catch(() => null),
    ]);

    return NextResponse.json({
      success: true,
      broadcastId: broadcast.id,
      watchUrl,
      rtmpUrl,
      streamKey,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Broadcast setup failed' }, { status: 500 });
  }
}
