import { NextResponse } from 'next/server';
import { sendEmailViaGoogleAppsScript } from '@/lib/notificationEngine';

export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const webhookUrl = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL;
  const secretConfigured = Boolean(process.env.GOOGLE_APPS_SCRIPT_SECRET);

  let supabaseOk = false;
  let supabaseError: string | undefined;

  if (supabaseUrl && supabaseKey) {
    try {
      const res = await fetch(`${supabaseUrl}/rest/v1/tournaments?select=id&limit=1`, {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
        },
        cache: 'no-store',
      });
      supabaseOk = res.ok;
      if (!res.ok) supabaseError = `HTTP ${res.status}`;
    } catch (err: any) {
      supabaseError = err?.message || 'Unreachable';
    }
  } else {
    supabaseError = 'Supabase env vars missing';
  }

  let appsScriptOnline = false;
  let driveEnabled = false;
  let senderEmail = process.env.FROM_EMAIL || 'cricketmitraofficial@gmail.com';
  let appsScriptError: string | undefined;

  if (webhookUrl && !webhookUrl.includes('YOUR_DEPLOYED_SCRIPT_ID')) {
    try {
      const res = await fetch(webhookUrl, { cache: 'no-store' });
      const data = await res.json();
      appsScriptOnline = data?.status === 'online';
      driveEnabled = Array.isArray(data?.capabilities)
        ? data.capabilities.includes('google_drive_upload')
        : false;
      if (data?.sender) senderEmail = data.sender;
    } catch (err: any) {
      appsScriptError = err?.message || 'Webhook unreachable';
    }
  } else {
    appsScriptError = 'GOOGLE_APPS_SCRIPT_WEBHOOK_URL not configured';
  }

  return NextResponse.json({
    checkedAt: new Date().toISOString(),
    supabase: { ok: supabaseOk, error: supabaseError },
    email: {
      ok: appsScriptOnline,
      sender: senderEmail,
      error: appsScriptError,
    },
    googleDrive: {
      ok: appsScriptOnline && driveEnabled,
      error: appsScriptOnline && !driveEnabled ? 'Redeploy Apps Script with DriveApp' : appsScriptError,
      optimizationPolicy: '800px/0.72 WebP Avatars • 1200px/0.78 Banners • CI APK Auto-Replace',
    },
    security: {
      webhookSecretConfigured: secretConfigured,
    },
  });
}

export async function POST(req: Request) {
  try {
    const apiSecret = process.env.ADMIN_API_SECRET;
    if (apiSecret && req.headers.get('x-api-secret') !== apiSecret) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const action = body?.action;

    if (action === 'test_email') {
      const to = String(body?.to || process.env.FROM_EMAIL || 'cricketmitraofficial@gmail.com').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
        return NextResponse.json({ success: false, error: 'Invalid recipient email' }, { status: 400 });
      }
      const result = await sendEmailViaGoogleAppsScript({
        to,
        subject: 'CricketMitra Admin Health Check ✅',
        title: 'Live Email System Verification',
        message: `Your CricketMitra Google Apps Script email dispatcher is online and working.\nChecked at: ${new Date().toISOString()}`,
      });
      return NextResponse.json(result, { status: result.success ? 200 : 500 });
    }

    if (action === 'test_drive') {
      const webhookUrl = process.env.GOOGLE_DRIVE_WEBHOOK_URL || process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL;
      if (!webhookUrl) {
        return NextResponse.json({ success: false, error: 'Webhook URL not configured' }, { status: 400 });
      }
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          secret: process.env.GOOGLE_APPS_SCRIPT_SECRET || undefined,
          action: 'upload_drive_file',
          fileName: `admin-healthcheck-${Date.now()}.png`,
          mimeType: 'image/png',
          folder: 'healthcheck',
          base64Data:
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
        }),
      });
      const data = await res.json();
      return NextResponse.json(
        { success: data?.status === 'success', ...data },
        { status: data?.status === 'success' ? 200 : 500 }
      );
    }

    return NextResponse.json({ success: false, error: 'Unsupported action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed' }, { status: 500 });
  }
}
