import { NextResponse } from 'next/server';

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url, key };
}

function extractVideoId(url?: string | null): string {
  if (!url) return '';
  const match = url.match(/(?:v=|\/live\/|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  return match ? match[1] : '';
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const matchId = String(body?.matchId || '').trim();
    let broadcastId = String(body?.broadcastId || '').trim();
    const stoppedBy = String(body?.stoppedBy || 'system').trim();

    if (!matchId && !broadcastId) {
      return NextResponse.json({ success: false, error: 'matchId or broadcastId required' }, { status: 400 });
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

    if (!broadcastId && matchId) {
      const mRes = await fetch(
        `${cfg.url}/rest/v1/matches?id=eq.${encodeURIComponent(matchId)}&select=youtube_live_url,youtube_stream_url&limit=1`,
        { headers, cache: 'no-store' }
      );
      const mRows = mRes.ok ? await mRes.json() : [];
      if (Array.isArray(mRows) && mRows[0]) {
        broadcastId = extractVideoId(mRows[0].youtube_live_url || mRows[0].youtube_stream_url);
      }
    }

    if (!broadcastId) {
      return NextResponse.json({ success: true, skipped: true, message: 'No active YouTube broadcast ID found for match.' });
    }

    const clientId = process.env.GOOGLE_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET || process.env.YOUTUBE_CLIENT_SECRET;
    const tokRowRes = await fetch(
      `${cfg.url}/rest/v1/platform_settings?key=eq.youtube_oauth_tokens&select=value&limit=1`,
      { headers, cache: 'no-store' }
    );
    const tokRows = tokRowRes.ok ? await tokRowRes.json() : [];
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
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    const transitionData = await transitionRes.json().catch(() => ({}));

    await fetch(`${cfg.url}/rest/v1/audit_logs`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        action: 'YOUTUBE_BROADCAST_STOPPED',
        entity_type: 'match',
        entity_id: matchId || broadcastId,
        metadata: {
          broadcastId,
          stoppedBy,
          status: transitionRes.ok ? 'complete' : (transitionData?.error?.message || 'attempted'),
        },
      }),
    }).catch(() => null);

    return NextResponse.json({
      success: true,
      broadcastId,
      transitionOk: transitionRes.ok,
      message: transitionRes.ok ? 'YouTube Live stream ended.' : (transitionData?.error?.message || 'Broadcast stop requested.'),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to stop broadcast' }, { status: 500 });
  }
}
