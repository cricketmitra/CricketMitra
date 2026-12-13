import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const SESSION_TTL_SECONDS = 12 * 60 * 60;

export type ServerSession = {
  sub: string;
  username: string;
  role: string;
  exp: number;
};

function getSecret() {
  if (process.env.CRICKETMITRA_SESSION_SECRET) {
    return process.env.CRICKETMITRA_SESSION_SECRET;
  }
  const seed =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    'cricketmitra-default-session-seed';
  return createHash('sha256').update(`cm_session_v2:${seed}`).digest('hex');
}

function encode(value: string) {
  return Buffer.from(value, 'utf8').toString('base64url');
}

function decode(value: string) {
  return Buffer.from(value, 'base64url').toString('utf8');
}

function sign(value: string) {
  const secret = getSecret();
  if (!secret) throw new Error('Server session secret is not configured');
  return createHmac('sha256', secret).update(value).digest('base64url');
}

export function createServerSession(user: { id: string; username?: string; role?: string }) {
  const payload: ServerSession = {
    sub: String(user.id),
    username: String(user.username || ''),
    role: String(user.role || '').toLowerCase(),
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
  const match = cookie.split(';').map((item) => item.trim()).find((item) => item.startsWith('cricketmitra_session='));
  if (!match) return null;
  return verifyServerSession(decodeURIComponent(match.slice(match.indexOf('=') + 1)));
}
