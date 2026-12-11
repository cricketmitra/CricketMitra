import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (
    supabaseUrl &&
    /^https?:\/\//i.test(supabaseUrl) &&
    supabaseKey &&
    !supabaseUrl.includes('placeholder') &&
    !supabaseUrl.includes('example')
  ) {
    try {
      const res = await fetch(
        `${supabaseUrl}/rest/v1/platform_settings?key=eq.mobile_app_latest&select=value&limit=1`,
        {
          headers: {
            apikey: supabaseKey,
            Authorization: `Bearer ${supabaseKey}`,
          },
          cache: 'no-store',
        }
      );
      if (res.ok) {
        const rows = await res.json();
        const val = Array.isArray(rows) && rows[0]?.value ? rows[0].value : null;
        if (val && val.apkUrl) {
          const directUrl = val.fileId
            ? `https://drive.usercontent.google.com/download?id=${val.fileId}&export=download&confirm=t`
            : String(val.apkUrl);
          return NextResponse.json({ ...val, apkUrl: directUrl });
        }
      }
    } catch {
      // fall through to default metadata
    }
  }

  return NextResponse.json({
    versionCode: 131,
    versionName: '1.4.0',
    apkUrl: '',
    changelog: [
      'CricHeroes-style unified Mobile App: Home Quick Actions + 5-tab Inline Tournament Hub',
      'All Tournament Approvals, Team CRUD, Match Scheduling, Points Table, Ledger, DLS & Toss inside Tournaments',
      'Strict 4-role login & 2-way Supabase sync with Web',
    ],
  });
}
