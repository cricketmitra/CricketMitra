import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { adminHeaders, authorizeRequest, getSupabaseAdminConfig, serverError } from '../../../../lib/apiAuth';

const YOUTUBE_SCOPE = 'https://www.googleapis.com/auth/youtube';
const OAUTH_COOKIE = 'cm_yt_oauth';

function getOAuthConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || process.env.YOUTUBE_CLIENT_SECRET;
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://cricketmitra.vercel.app').split(',')[0].trim().replace(/\/+$/, '');
  const redirectUri = siteUrl ? `${siteUrl}/api/youtube/auth` : '';
  return { clientId, clientSecret, redirectUri, siteUrl };
}

function cookieSecret(): string {
  const secret = process.env.CRICKETMITRA_SESSION_SECRET || process.env.OTP_HMAC_SECRET;
  if (!secret || secret.length < 32) throw new Error('Session secret not configured');
  return secret;
}

function signState(payload: string): string {
  return crypto.createHmac('sha256', cookieSecret()).update(payload).digest('base64url');
}

function timingSafeEquals(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && ab.length > 0 && crypto.timingSafeEqual(ab, bb);
}

function redirectWithError(siteUrl: string, code: string): NextResponse {
  const target = siteUrl
    ? `${siteUrl}/live?youtube=error&reason=${encodeURIComponent(code)}`
    : '/live?youtube=error';
  return NextResponse.redirect(target);
}

function createHandoffToken(session: { sub: string; username: string; role: string }): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: session.sub,
      username: session.username,
      role: session.role,
      purpose: 'youtube_oauth',
      exp: Date.now() + 5 * 60 * 1000,
    }),
    'utf8'
  ).toString('base64url');
  return `${payload}.${signState(payload)}`;
}

function verifyHandoffToken(token: string): { sub: string; username: string; role: string } | null {
  if (!token) return null;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;
  try {
    if (!timingSafeEquals(signature, signState(payload))) return null;
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      username?: string;
      role?: string;
      purpose?: string;
      exp?: number;
    };
    if (
      parsed.purpose !== 'youtube_oauth' ||
      parsed.role !== 'admin' ||
      !parsed.exp ||
      parsed.exp < Date.now() ||
      !parsed.username
    ) {
      return null;
    }
    return { sub: String(parsed.sub || ''), username: String(parsed.username), role: 'admin' };
  } catch {
    return null;
  }
}

/**
 * Generates a short-lived signed URL so mobile apps (which hold a Bearer token
 * instead of a browser cookie) can open the Google OAuth flow in an external browser.
 */
export async function POST(req: NextRequest) {
  const auth = await authorizeRequest(req, { roles: ['admin'] });
  if ('response' in auth) return auth.response;
  const { clientId, clientSecret, redirectUri } = getOAuthConfig();
  if (!clientId || !clientSecret || !redirectUri) {
    return NextResponse.json(
      { success: false, error: 'YouTube OAuth is not configured on the server.' },
      { status: 503 }
    );
  }
  const handoff = createHandoffToken(auth.session);
  return NextResponse.json({
    success: true,
    url: `${redirectUri}?handoff=${encodeURIComponent(handoff)}`,
  });
}

export async function GET(req: NextRequest) {
  const { clientId, clientSecret, redirectUri, siteUrl } = getOAuthConfig();
  if (!clientId || !clientSecret || !redirectUri || !siteUrl) {
    return NextResponse.json(
      { success: false, error: 'YouTube OAuth is not configured on the server.' },
      { status: 503 }
    );
  }

  const code = req.nextUrl.searchParams.get('code');
  const returnedState = req.nextUrl.searchParams.get('state') || '';

  if (!code) {
    const handoffParam = req.nextUrl.searchParams.get('handoff') || '';
    let actor = verifyHandoffToken(handoffParam);
    if (!actor) {
      const auth = await authorizeRequest(req, { roles: ['admin'] });
      if ('response' in auth) return auth.response;
      actor = { sub: auth.session.sub, username: auth.session.username, role: auth.session.role };
    }
    const state = crypto.randomBytes(24).toString('base64url');
    const verifier = crypto.randomBytes(48).toString('base64url');
    const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
    const expires = Date.now() + 10 * 60 * 1000;
    const payload = Buffer.from(
      JSON.stringify({ state, verifier, expires, actor: actor.username }),
      'utf8'
    ).toString('base64url');
    const cookieValue = `${payload}.${signState(payload)}`;

    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', clientId);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', YOUTUBE_SCOPE);
    authUrl.searchParams.set('access_type', 'offline');
    authUrl.searchParams.set('prompt', 'consent');
    authUrl.searchParams.set('state', state);
    authUrl.searchParams.set('code_challenge', challenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');

    const response = NextResponse.redirect(authUrl.toString());
    response.cookies.set(OAUTH_COOKIE, cookieValue, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/youtube/auth',
      maxAge: 10 * 60,
    });
    return response;
  }

  try {
    const cookieRaw = req.cookies.get(OAUTH_COOKIE)?.value || '';
    const [payload, signature] = cookieRaw.split('.');
    if (!payload || !signature || !timingSafeEquals(signature, signState(payload))) {
      return redirectWithError(siteUrl, 'invalid_state');
    }
    let stored: { state?: string; verifier?: string; expires?: number; actor?: string };
    try {
      stored = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    } catch {
      return redirectWithError(siteUrl, 'invalid_state');
    }
    if (
      !stored.state ||
      !stored.verifier ||
      !stored.expires ||
      stored.expires < Date.now() ||
      !timingSafeEquals(String(stored.state), returnedState)
    ) {
      return redirectWithError(siteUrl, 'invalid_state');
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
        code_verifier: stored.verifier,
      }).toString(),
    });
    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.refresh_token) {
      return redirectWithError(siteUrl, 'token_exchange_failed');
    }

    const cfg = getSupabaseAdminConfig();
    if (!cfg) return redirectWithError(siteUrl, 'server_not_configured');
    const saveRes = await fetch(`${cfg.url}/rest/v1/platform_settings?on_conflict=key`, {
      method: 'POST',
      headers: adminHeaders(cfg, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      }),
      body: JSON.stringify([
        {
          key: 'youtube_oauth_tokens',
          value: {
            refresh_token: tokenData.refresh_token,
            connected_at: new Date().toISOString(),
            connected_by: stored.actor || 'admin',
          },
        },
      ]),
    });
    if (!saveRes.ok) {
      console.error('[youtube/auth] token save failed', saveRes.status);
      return redirectWithError(siteUrl, 'storage_failed');
    }

    const response = NextResponse.redirect(`${siteUrl}/live?youtube=connected`);
    response.cookies.set(OAUTH_COOKIE, '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/youtube/auth', maxAge: 0 });
    return response;
  } catch (err: unknown) {
    console.error('[youtube/auth] callback error', err instanceof Error ? err.message : 'unknown');
    return redirectWithError(siteUrl, 'oauth_failed');
  }
}
