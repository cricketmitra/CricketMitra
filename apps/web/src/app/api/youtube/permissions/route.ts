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
    if (!cfg) return NextResponse.json({ blocked: [] });
    const res = await fetch(
      `${cfg.url}/rest/v1/platform_settings?key=eq.youtube_blocked_organizers&select=value&limit=1`,
      {
        headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` },
        cache: 'no-store',
      }
    );
    const rows = res.ok ? await res.json() : [];
    const blocked = Array.isArray(rows) && Array.isArray(rows[0]?.value?.blocked) ? rows[0].value.blocked : [];
    return NextResponse.json({ blocked });
  } catch {
    return NextResponse.json({ blocked: [] });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const username = String(body?.username || '').trim().toLowerCase();
    const allowed = Boolean(body?.allowed);
    if (!username) {
      return NextResponse.json({ success: false, error: 'username is required' }, { status: 400 });
    }
    const cfg = getSupabaseConfig();
    if (!cfg) return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 500 });

    const headers = {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
    };
    const res = await fetch(
      `${cfg.url}/rest/v1/platform_settings?key=eq.youtube_blocked_organizers&select=value&limit=1`,
      { headers, cache: 'no-store' }
    );
    const rows = res.ok ? await res.json() : [];
    const current: string[] = Array.isArray(rows) && Array.isArray(rows[0]?.value?.blocked)
      ? rows[0].value.blocked.map((x: any) => String(x).toLowerCase())
      : [];

    const next = allowed
      ? current.filter((x) => x !== username)
      : Array.from(new Set([...current, username]));

    await fetch(`${cfg.url}/rest/v1/platform_settings?on_conflict=key`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify([
        {
          key: 'youtube_blocked_organizers',
          value: { blocked: next, updated_at: new Date().toISOString() },
        },
      ]),
    });

    return NextResponse.json({ success: true, blocked: next });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Permission update failed' }, { status: 500 });
  }
}
