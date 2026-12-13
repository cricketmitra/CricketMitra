import { NextResponse } from 'next/server';

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB safety cap
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'application/pdf',
  'application/json',
  'text/csv',
  'text/plain',
  'video/mp4',
  'application/zip',
]);

function sanitizeFolder(input: string): string {
  const cleaned = input.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  return cleaned || 'general';
}

function sanitizeFileName(input: string): string {
  const base = input.split(/[/\\]/).pop() || '';
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
  return cleaned || `cricketmitra_${Date.now()}.png`;
}

function stripDataUrlPrefix(input: string, fallbackMime: string) {
  const match = input.match(/^data:([^;]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1] || fallbackMime, cleanBase64: match[2] };
  }
  return { mimeType: fallbackMime, cleanBase64: input };
}

export async function POST(req: Request) {
  try {
    let fileName = `cricketmitra_${Date.now()}.png`;
    let mimeType = 'image/png';
    let cleanBase64 = '';
    let folder = 'general';
    let previousUrl = '';

    const contentType = req.headers.get('content-type') || '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file');
      const folderField = formData.get('folder');
      const prevField = formData.get('previousUrl');
      if (typeof folderField === 'string' && folderField.trim()) {
        folder = folderField.trim();
      }
      if (typeof prevField === 'string' && prevField.trim()) {
        previousUrl = prevField.trim();
      }
      if (!(file instanceof File)) {
        return NextResponse.json(
          { success: false, error: 'A valid file is required.' },
          { status: 400 }
        );
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        return NextResponse.json(
          { success: false, error: 'File exceeds 20 MB upload limit.' },
          { status: 400 }
        );
      }
      fileName = file.name || fileName;
      mimeType = file.type || mimeType;
      const arrayBuffer = await file.arrayBuffer();
      cleanBase64 = Buffer.from(arrayBuffer).toString('base64');
    } else {
      const body = await req.json();
      if (!body?.base64Data && !body?.dataUrl) {
        return NextResponse.json(
          { success: false, error: 'base64Data or file is required.' },
          { status: 400 }
        );
      }
      fileName = body.fileName || fileName;
      folder = body.folder || folder;
      previousUrl = typeof body.previousUrl === 'string' ? body.previousUrl : '';
      const parsed = stripDataUrlPrefix(
        String(body.base64Data || body.dataUrl),
        body.mimeType || mimeType
      );
      mimeType = parsed.mimeType;
      cleanBase64 = parsed.cleanBase64;
    }

    const estimatedBytes = Math.floor((cleanBase64.length * 3) / 4);
    if (estimatedBytes > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { success: false, error: 'File exceeds 20 MB upload limit.' },
        { status: 400 }
      );
    }

    const normalizedMime = mimeType.toLowerCase().trim();
    if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
      return NextResponse.json(
        { success: false, error: 'Unsupported file type. Allowed: Images, PDF, JSON, CSV, TXT, MP4, ZIP.' },
        { status: 400 }
      );
    }
    mimeType = normalizedMime;
    fileName = sanitizeFileName(fileName);
    folder = sanitizeFolder(folder);

    // 1. Primary Storage: Supabase Public Media Bucket (permanent CDN URL for Web + App)
    const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (sbUrl && sbKey) {
      try {
        const uniquePath = `${folder}/${Date.now()}_${fileName}`;
        const fileBuffer = Buffer.from(cleanBase64, 'base64');
        const sbRes = await fetch(`${sbUrl}/storage/v1/object/media/${uniquePath}`, {
          method: 'POST',
          headers: {
            apikey: sbKey,
            Authorization: `Bearer ${sbKey}`,
            'Content-Type': mimeType,
            'x-upsert': 'true',
          },
          body: fileBuffer,
        });
        if (sbRes.ok) {
          const publicUrl = `${sbUrl}/storage/v1/object/public/media/${uniquePath}`;
          return NextResponse.json({
            success: true,
            storage: 'supabase_media',
            url: publicUrl,
            fileName,
            mimeType,
          });
        }
      } catch (sbErr) {
        console.warn('[StorageUpload] Supabase media upload fallback:', sbErr);
      }
    }

    const dataUrl = `data:${mimeType};base64,${cleanBase64}`;
    const webhookUrl =
      process.env.GOOGLE_DRIVE_WEBHOOK_URL ||
      process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL;

    if (!webhookUrl || webhookUrl.includes('YOUR_DEPLOYED_SCRIPT_ID')) {
      return NextResponse.json({
        success: true,
        storage: 'inline_fallback',
        url: dataUrl,
        fileName,
        mimeType,
      });
    }

    try {
      const driveRes = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          secret: process.env.GOOGLE_APPS_SCRIPT_SECRET || undefined,
          action: 'upload_drive_file',
          fileName,
          mimeType,
          folder,
          base64Data: cleanBase64,
        }),
      });

      const driveJson = await driveRes.json().catch(() => null);

      if (driveRes.ok && driveJson?.status === 'success' && driveJson?.url) {
        const apiSecret = process.env.ADMIN_API_SECRET;
        if (
          apiSecret &&
          req.headers.get('x-api-secret') === apiSecret &&
          previousUrl &&
          previousUrl.includes('drive.google.com') &&
          previousUrl !== driveJson.url
        ) {
          // Best-effort cleanup of replaced Google Drive media (authorized only)
          fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              secret: process.env.GOOGLE_APPS_SCRIPT_SECRET || undefined,
              action: 'delete_drive_file',
              url: previousUrl,
            }),
          }).catch(() => {});
        }
        return NextResponse.json({
          success: true,
          storage: 'google_drive',
          url: driveJson.url,
          thumbnailUrl: driveJson.thumbnailUrl,
          webViewUrl: driveJson.webViewUrl,
          fileId: driveJson.fileId,
          fileName: driveJson.fileName || fileName,
          mimeType: driveJson.mimeType || mimeType,
        });
      }

      // If the user hasn't re-deployed the updated Apps Script with DriveApp yet,
      // gracefully fall back so UI uploads continue working seamlessly.
      return NextResponse.json({
        success: true,
        storage: 'inline_fallback',
        drivePendingRedeploy: true,
        url: dataUrl,
        fileName,
        mimeType,
        warning: driveJson?.error || 'Google Drive handler not yet deployed on Apps Script.',
      });
    } catch (err: any) {
      console.error('[StorageUpload] Google Drive webhook error:', err);
      return NextResponse.json({
        success: true,
        storage: 'inline_fallback',
        url: dataUrl,
        fileName,
        mimeType,
        warning: err?.message || 'Google Drive unreachable; saved inline fallback.',
      });
    }
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Upload failed' },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const folder = sanitizeFolder(searchParams.get('folder') || 'profiles');
    const webhookUrl =
      process.env.GOOGLE_DRIVE_WEBHOOK_URL ||
      process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL;
    if (!webhookUrl || webhookUrl.includes('YOUR_DEPLOYED_SCRIPT_ID')) {
      return NextResponse.json({ success: false, files: [], error: 'Drive webhook not configured.' });
    }
    const driveRes = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: process.env.GOOGLE_APPS_SCRIPT_SECRET || undefined,
        action: 'list_drive_files',
        folder,
      }),
    });
    const driveJson = await driveRes.json().catch(() => null);
    if (driveRes.ok && driveJson?.status === 'success' && Array.isArray(driveJson.files)) {
      return NextResponse.json({ success: true, files: driveJson.files });
    }
    return NextResponse.json({
      success: false,
      files: [],
      error: driveJson?.error || 'list_drive_files not yet deployed on Apps Script.',
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, files: [], error: err?.message || 'Failed to list Drive files.' });
  }
}
