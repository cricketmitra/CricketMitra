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
          return NextResponse.json(
            { ...val, apkUrl: directUrl },
            {
              headers: {
                'Cache-Control': 'public, max-age=15, s-maxage=30, stale-while-revalidate=120',
              },
            }
          );
        }
      }
    } catch {
      // fall through to default metadata
    }
  }

  return NextResponse.json({
    versionCode: 200,
    versionName: '2.0.0',
    apkUrl: '',
    changelog: [
      'Brand-new Native Flutter Android App (v2.0.0) with Material 3 UI',
      'Persistent AppBar + Bottom Nav + Role-based Hamburger Drawer (Zero full-screen modal popups)',
      'Live match data shared with the web scorecards (Admin, Organizer, Scorer & Captain)',
    ],
  });
}
