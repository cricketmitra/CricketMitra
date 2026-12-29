import { NextResponse } from 'next/server';
import { adminHeaders, getSupabaseAdminConfig, readSupabaseError, serverError, authorizeRequest } from '../../../../lib/apiAuth';

const MAX_THUMBNAIL_BYTES = 2 * 1024 * 1024;

export async function POST(req: Request) {
  try {
    const auth = await authorizeRequest(req, { roles: ['admin', 'organizer'] });
    if ('response' in auth) return auth.response;
    const session = auth.session;
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, error: 'Invalid JSON body' }, { status: 400 });
    }
    const broadcastId = String(body?.broadcastId || '').trim();
    const imageBase64 = String(body?.imageBase64 || '').trim();
    const mimeType = String(body?.mimeType || 'image/jpeg').trim().toLowerCase();

    if (!broadcastId || !/^[A-Za-z0-9_-]{6,}$/.test(broadcastId) || !imageBase64) {
      return NextResponse.json({ success: false, error: 'A valid broadcastId and imageBase64 are required' }, { status: 400 });
    }
    if (!['image/jpeg', 'image/png'].includes(mimeType)) {
      return NextResponse.json({ success: false, error: 'Thumbnail must be JPEG or PNG' }, { status: 400 });
    }

    const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',').pop() || '' : imageBase64;
    const imageBuffer = Buffer.from(cleanBase64, 'base64');
    if (imageBuffer.length === 0 || imageBuffer.length > MAX_THUMBNAIL_BYTES) {
      return NextResponse.json({ success: false, error: 'Thumbnail exceeds 2 MB limit' }, { status: 400 });
    }

    const clientId = process.env.GOOGLE_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET || process.env.YOUTUBE_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return NextResponse.json({ success: false, error: 'Google OAuth not configured' }, { status: 503 });
    }
    const cfg = getSupabaseAdminConfig();
    if (!cfg) return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 500 });

    if (session.role !== 'admin') {
      const email = String(session.username || '').toLowerCase().trim();
      const permRes = await fetch(
        `${cfg.url}/rest/v1/platform_settings?key=eq.youtube_allowed_organizers&select=value&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!permRes.ok) {
        return NextResponse.json({ success: false, error: await readSupabaseError(permRes, 'youtube/thumbnail permissions') }, { status: 502 });
      }
      const permRows = await permRes.json();
      const allowedList: string[] = Array.isArray(permRows) && Array.isArray(permRows[0]?.value?.allowed)
        ? permRows[0].value.allowed.map((x: unknown) => String(x).toLowerCase())
        : [];
      if (!email || !allowedList.includes(email)) {
        return NextResponse.json({ success: false, error: 'YouTube Live access is not enabled for your account.' }, { status: 403 });
      }
      const lookupRes = await fetch(
        `${cfg.url}/rest/v1/matches?or=(youtube_live_url.ilike.*${encodeURIComponent(broadcastId)}*,youtube_stream_url.ilike.*${encodeURIComponent(broadcastId)}*)&select=tournament_id&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!lookupRes.ok) {
        return NextResponse.json({ success: false, error: await readSupabaseError(lookupRes, 'youtube/thumbnail lookup') }, { status: 502 });
      }
      const lookupRows = await lookupRes.json();
      const ownerMatch = Array.isArray(lookupRows) ? lookupRows[0] : null;
      if (!ownerMatch) {
        return NextResponse.json({ success: false, error: 'Broadcast is not linked to any match you manage.' }, { status: 403 });
      }
      const { canManageTournament } = await import('../../../../lib/tournamentOwnership');
      const ownsTournament = await canManageTournament(cfg, session, String(ownerMatch.tournament_id || ''));
      if (!ownsTournament) {
        return NextResponse.json({ success: false, error: 'You can only update thumbnails for your tournaments.' }, { status: 403 });
      }
    }

    const tokRowRes = await fetch(
      `${cfg.url}/rest/v1/platform_settings?key=eq.youtube_oauth_tokens&select=value&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!tokRowRes.ok) return NextResponse.json({ success: false, error: await readSupabaseError(tokRowRes, 'youtube/thumbnail token') }, { status: 502 });
    const tokRows = await tokRowRes.json();
    const refreshToken = Array.isArray(tokRows) && tokRows[0]?.value?.refresh_token;
    if (!refreshToken) {
      return NextResponse.json({ success: false, error: 'YouTube channel not connected yet.' }, { status: 401 });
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

    const uploadRes = await fetch(
      `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(broadcastId)}`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': mimeType },
        body: imageBuffer,
      }
    );
    const uploadData = await uploadRes.json().catch(() => ({}));
    if (!uploadRes.ok) {
      const ytError = String(uploadData?.error?.message || '').trim();
      console.error('[youtube/thumbnail] upload failed', uploadRes.status, ytError || 'unknown');
      return NextResponse.json(
        { success: false, error: ytError ? `Failed to upload YouTube thumbnail: ${ytError}` : 'Failed to upload YouTube thumbnail.' },
        { status: 502 }
      );
    }
    return NextResponse.json({ success: true, items: uploadData?.items || [] });
  } catch (err: unknown) {
    return serverError('youtube/thumbnail', err);
  }
}
