import { NextResponse } from 'next/server';

export const revalidate = 60;

export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (supabaseUrl && supabaseKey) {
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
    versionCode: 72,
    versionName: '1.0.71',
    apkUrl: '',
    changelog: [
      'Direct Google Drive APK download & in-app update support',
      'Server-side HMAC Email OTP security via Script.new',
      'Full Supabase sync across Web & Android',
    ],
  });
}
