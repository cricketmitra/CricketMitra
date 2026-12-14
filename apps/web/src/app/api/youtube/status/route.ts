import { NextResponse } from 'next/server';

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url, key };
}

export async function GET() {
  try {
    const cfg = getSupabaseConfig();
    if (!cfg) {
      return NextResponse.json({ connected: false, error: 'Database not configured' }, { status: 500 });
    }
    const headers = {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
    };

    const tokRowRes = await fetch(
      `${cfg.url}/rest/v1/platform_settings?key=eq.youtube_oauth_tokens&select=value&limit=1`,
      { headers, cache: 'no-store' }
    );
    const tokRows = tokRowRes.ok ? await tokRowRes.json() : [];
    const tokenVal = Array.isArray(tokRows) ? tokRows[0]?.value : null;
    const refreshToken = tokenVal?.refresh_token;
    if (!refreshToken) {
      return NextResponse.json({ connected: false });
    }

    const clientId = process.env.GOOGLE_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET || process.env.YOUTUBE_CLIENT_SECRET;
    let channelTitle = 'Connected YouTube Channel';
    let channelId = '';
    let thumbnailUrl = '';

    if (clientId && clientSecret) {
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
      if (refreshRes.ok && refreshData.access_token) {
        const chRes = await fetch(
          'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
          { headers: { Authorization: `Bearer ${refreshData.access_token}` } }
        );
        const chData = await chRes.json();
        const ch = Array.isArray(chData?.items) ? chData.items[0] : null;
        if (ch) {
          channelId = ch.id || '';
          channelTitle = ch.snippet?.title || channelTitle;
          thumbnailUrl = ch.snippet?.thumbnails?.default?.url || '';
        }
      }
    }

    return NextResponse.json({
      connected: true,
      channelId,
      channelTitle,
      thumbnailUrl,
      connectedAt: tokenVal?.connected_at || null,
    });
  } catch (err: any) {
    return NextResponse.json({ connected: false, error: err?.message || 'Status check failed' }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const cfg = getSupabaseConfig();
    if (!cfg) {
      return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 500 });
    }
    await fetch(`${cfg.url}/rest/v1/platform_settings?key=eq.youtube_oauth_tokens`, {
      method: 'DELETE',
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
      },
    });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Disconnect failed' }, { status: 500 });
  }
}
