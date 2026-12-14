import { NextRequest, NextResponse } from 'next/server';

const YOUTUBE_SCOPE = 'https://www.googleapis.com/auth/youtube';

function getOAuthConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || process.env.YOUTUBE_CLIENT_SECRET;
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://cricketmitra.vercel.app').split(',')[0].trim();
  const redirectUri = `${siteUrl}/api/youtube/auth`;
  return { clientId, clientSecret, redirectUri, siteUrl };
}

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url, key };
}

export async function GET(req: NextRequest) {
  const { clientId, clientSecret, redirectUri, siteUrl } = getOAuthConfig();
  const code = req.nextUrl.searchParams.get('code');

  if (!clientId || !clientSecret) {
    return NextResponse.json(
      {
        success: false,
        error: 'YouTube OAuth is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Vercel Environment Variables.',
      },
      { status: 503 }
    );
  }

  // Step 1: Redirect user to Google Consent Screen
  if (!code) {
    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', clientId);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', YOUTUBE_SCOPE);
    authUrl.searchParams.set('access_type', 'offline');
    authUrl.searchParams.set('prompt', 'consent');
    return NextResponse.redirect(authUrl.toString());
  }

  // Step 2: Exchange code for refresh_token and store in Supabase platform_settings
  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }).toString(),
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.refresh_token) {
      return NextResponse.json(
        { success: false, error: tokenData.error_description || 'Could not obtain YouTube refresh_token. Ensure offline access consent is granted.' },
        { status: 400 }
      );
    }

    const cfg = getSupabaseConfig();
    if (cfg) {
      await fetch(`${cfg.url}/rest/v1/platform_settings?on_conflict=key`, {
        method: 'POST',
        headers: {
          apikey: cfg.key,
          Authorization: `Bearer ${cfg.key}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates',
        },
        body: JSON.stringify([
          {
            key: 'youtube_oauth_tokens',
            value: {
              refresh_token: tokenData.refresh_token,
              connected_at: new Date().toISOString(),
            },
          },
        ]),
      });
    }

    return NextResponse.redirect(`${siteUrl}/live?youtube=connected`);
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'OAuth callback failed' }, { status: 500 });
  }
}
