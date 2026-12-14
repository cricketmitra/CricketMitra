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
    const broadcastId = String(body?.broadcastId || '').trim();
    const imageBase64 = String(body?.imageBase64 || '').trim();
    const mimeType = String(body?.mimeType || 'image/jpeg').trim();

    if (!broadcastId || !imageBase64) {
      return NextResponse.json(
        { success: false, error: 'broadcastId and imageBase64 are required' },
        { status: 400 }
      );
    }

    const clientId = process.env.GOOGLE_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET || process.env.YOUTUBE_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return NextResponse.json({ success: false, error: 'Google OAuth not configured' }, { status: 503 });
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

    const tokRowRes = await fetch(
      `${cfg.url}/rest/v1/platform_settings?key=eq.youtube_oauth_tokens&select=value&limit=1`,
      { headers, cache: 'no-store' }
    );
    const tokRows = tokRowRes.ok ? await tokRowRes.json() : [];
    const refreshToken = Array.isArray(tokRows) && tokRows[0]?.value?.refresh_token;
    if (!refreshToken) {
      return NextResponse.json(
        { success: false, error: 'YouTube channel not connected yet.' },
        { status: 401 }
      );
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

    const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',').pop() || '' : imageBase64;
    const imageBuffer = Buffer.from(cleanBase64, 'base64');

    const uploadRes = await fetch(
      `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(broadcastId)}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': mimeType === 'image/png' ? 'image/png' : 'image/jpeg',
        },
        body: imageBuffer,
      }
    );

    const uploadData = await uploadRes.json().catch(() => ({}));
    if (!uploadRes.ok) {
      return NextResponse.json(
        {
          success: false,
          error: uploadData?.error?.message || 'Failed to upload YouTube thumbnail (verify YouTube account is enabled for custom thumbnails).',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true, items: uploadData?.items || [] });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Thumbnail upload failed' }, { status: 500 });
  }
}
