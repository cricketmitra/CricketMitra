import { NextResponse } from 'next/server';
import { getServerSession } from '../../../../lib/serverSession';
import { adminHeaders, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../../lib/apiAuth';

export async function GET(req: Request) {
  try {
    const session = getServerSession(req);
    if (!session || !['admin', 'organizer', 'scorer'].includes(session.role)) {
      return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
    }
    const cfg = getSupabaseAdminConfig();
    if (!cfg) return NextResponse.json({ connected: false, error: 'Database not configured' }, { status: 500 });
    const headers = adminHeaders(cfg, { 'Content-Type': 'application/json' });

    const url = new URL(req.url);
    const broadcastId = (url.searchParams.get('broadcastId') || '').trim();
    if (broadcastId && !/^[A-Za-z0-9_-]{6,}$/.test(broadcastId)) {
      return NextResponse.json({ success: false, error: 'Invalid broadcastId' }, { status: 400 });
    }

    const tokRowRes = await fetch(
      `${cfg.url}/rest/v1/platform_settings?key=eq.youtube_oauth_tokens&select=value&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!tokRowRes.ok) {
      return NextResponse.json({ success: false, error: await readSupabaseError(tokRowRes, 'youtube/status') }, { status: 502 });
    }
    const tokRows = await tokRowRes.json();
    const tokenVal = Array.isArray(tokRows) ? tokRows[0]?.value : null;
    const refreshToken = tokenVal?.refresh_token;
    if (!refreshToken) return NextResponse.json({ connected: false, success: false, error: 'YouTube channel not connected' });

    const clientId = process.env.GOOGLE_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET || process.env.YOUTUBE_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return NextResponse.json({ success: false, error: 'YouTube OAuth is not configured' }, { status: 503 });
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
    if (!refreshRes.ok || !refreshData.access_token) {
      return NextResponse.json({ success: false, connected: true, error: 'YouTube token expired. Admin must reconnect the channel.' }, { status: 401 });
    }
    const accessToken = refreshData.access_token;

    if (broadcastId) {
      const liveRes = await fetch(
        `https://www.googleapis.com/youtube/v3/liveBroadcasts?part=status&id=${encodeURIComponent(broadcastId)}`,
        { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' }
      );
      const liveData = await liveRes.json().catch(() => ({}));
      const item = Array.isArray(liveData?.items) ? liveData.items[0] : null;
      if (!liveRes.ok || !item) {
        return NextResponse.json({ success: false, error: 'Could not read YouTube broadcast status' }, { status: 502 });
      }
      const lifeCycleStatus = item.status?.lifeCycleStatus || '';
      return NextResponse.json({
        success: true,
        broadcastId,
        connected: true,
        lifeCycleStatus,
        privacyStatus: item.status?.privacyStatus || '',
      }, { headers: { 'Cache-Control': 'no-store' } });
    }

    let channelTitle = 'Connected YouTube Channel';
    let channelId = '';
    let thumbnailUrl = '';
    const chRes = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const chData = await chRes.json();
    const ch = Array.isArray(chData?.items) ? chData.items[0] : null;
    if (ch) {
      channelId = ch.id || '';
      channelTitle = ch.snippet?.title || channelTitle;
      thumbnailUrl = ch.snippet?.thumbnails?.default?.url || '';
    }

    return NextResponse.json({
      connected: true,
      channelId,
      channelTitle,
      thumbnailUrl,
      connectedAt: tokenVal?.connected_at || null,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    return serverError('youtube/status GET', err);
  }
}

export async function DELETE(req: Request) {
  try {
    const session = getServerSession(req);
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ success: false, error: 'Admin authentication required' }, { status: 401 });
    }
    const cfg = getSupabaseAdminConfig();
    if (!cfg) return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 500 });
    const res = await fetch(`${cfg.url}/rest/v1/platform_settings?key=eq.youtube_oauth_tokens`, {
      method: 'DELETE',
      headers: adminHeaders(cfg),
    });
    if (!res.ok) return NextResponse.json({ success: false, error: await readSupabaseError(res, 'youtube/status DELETE') }, { status: 502 });
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return serverError('youtube/status DELETE', err);
  }
}
