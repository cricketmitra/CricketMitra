import { NextResponse } from 'next/server';
import { adminHeaders, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../../lib/apiAuth';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const recent = new Map<string, number[]>();

function rateLimitOk(key: string): boolean {
  const now = Date.now();
  const list = (recent.get(key) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (list.length >= 10) {
    recent.set(key, list);
    return false;
  }
  list.push(now);
  recent.set(key, list);
  if (recent.size > 5000) recent.clear();
  return true;
}

export async function POST(req: Request) {
  try {
    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 500 });
    }
    const body = await req.json().catch(() => null);
    const matchId = String(body?.matchId || '');
    const choice = String(body?.choice || '');
    if (!UUID_RE.test(matchId) || !['A', 'B'].includes(choice)) {
      return NextResponse.json({ success: false, error: 'Invalid poll vote' }, { status: 400 });
    }
    const ip = (req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
    if (!rateLimitOk(`${ip}:${matchId}`)) {
      return NextResponse.json({ success: false, error: 'Too many votes. Try later.' }, { status: 429 });
    }
    const key = `match_poll_${matchId}`;
    const readRes = await fetch(
      `${cfg.url}/rest/v1/platform_settings?key=eq.${encodeURIComponent(key)}&select=value&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!readRes.ok) {
      return NextResponse.json(
        { success: false, error: await readSupabaseError(readRes, 'poll read') },
        { status: 502 }
      );
    }
    const rows = await readRes.json();
    const current = (Array.isArray(rows) && rows[0]?.value) || {};
    const a = Math.max(0, Number(current.a) || 0);
    const b = Math.max(0, Number(current.b) || 0);
    const next = {
      a: choice === 'A' ? a + 1 : a,
      b: choice === 'B' ? b + 1 : b,
      updated_at: new Date().toISOString(),
    };
    const writeRes = await fetch(`${cfg.url}/rest/v1/platform_settings?on_conflict=key`, {
      method: 'POST',
      headers: adminHeaders(cfg, {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      }),
      body: JSON.stringify([{ key, value: next, updated_at: next.updated_at }]),
    });
    if (!writeRes.ok) {
      return NextResponse.json(
        { success: false, error: await readSupabaseError(writeRes, 'poll write') },
        { status: 502 }
      );
    }
    return NextResponse.json({ success: true, data: { a: next.a, b: next.b } });
  } catch (err: unknown) {
    return serverError('poll vote', err);
  }
}
