import { createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE_NAME = 'cricketmitra_session';
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days with sliding refresh

export type ServerSession = {
  sub: string;
  username: string;
  role: string;
  exp: number;
};

function getSecret(): string {
  const secret = process.env.CRICKETMITRA_SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('CRICKETMITRA_SESSION_SECRET must be configured with at least 32 characters');
  }
  return secret;
}

function encode(value: string) {
  return Buffer.from(value, 'utf8').toString('base64url');
}

function decode(value: string) {
  return Buffer.from(value, 'base64url').toString('utf8');
}

function sign(value: string) {
  return createHmac('sha256', getSecret()).update(value).digest('base64url');
}

export function createServerSession(user: { id: string; username?: string; role?: string }) {
  const payload: ServerSession = {
    sub: String(user.id),
    username: String(user.username || ''),
    role: String(user.role || '').trim().toLowerCase(),
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = encode(JSON.stringify(payload));
  return `${encoded}.${sign(encoded)}`;
}

export function verifyServerSession(token: string): ServerSession | null {
  try {
    const [encoded, signature] = token.split('.');
    if (!encoded || !signature) return null;
    const expected = sign(encoded);
    const actualBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expected);
    if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) return null;
    const payload = JSON.parse(decode(encoded)) as ServerSession;
    if (!payload.sub || !payload.role || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function getServerSession(req: Request): ServerSession | null {
  const authorization = req.headers.get('authorization') || '';
  const bearer = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
  if (bearer) return verifyServerSession(bearer);

  const cookie = req.headers.get('cookie') || '';
  const match = cookie
    .split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (!match) return null;
  return verifyServerSession(decodeURIComponent(match.slice(match.indexOf('=') + 1)));
}

export function sessionCookieOptions(maxAge = SESSION_TTL_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
  };
}

export function clearSessionCookie(response: { cookies: { set: (...args: any[]) => unknown } }) {
  response.cookies.set(SESSION_COOKIE_NAME, '', { ...sessionCookieOptions(0), maxAge: 0 });
}
