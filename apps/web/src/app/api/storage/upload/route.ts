import { NextResponse } from 'next/server';
import { getServerSession } from '@/lib/serverSession';
import { adminHeaders, getSupabaseAdminConfig, isAdminOrServerSecret, serverError } from '@/lib/apiAuth';

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB safety cap
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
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
    const session = getServerSession(req);
    if (!session) {
      return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
    }
    if (!['admin', 'organizer', 'scorer', 'team_manager', 'player'].includes(session.role)) {
      return NextResponse.json({ success: false, error: 'Insufficient permissions' }, { status: 403 });
    }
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

    const fileBuffer = Buffer.from(cleanBase64, 'base64');
    if (fileBuffer.length === 0 || fileBuffer.length > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ success: false, error: 'Invalid or oversized upload payload.' }, { status: 400 });
    }

    // 1. Primary Storage: Supabase media bucket via server-only service role.
    const cfg = getSupabaseAdminConfig();
    if (cfg) {
      try {
        const safeName = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}_${fileName}`;
        const uniquePath = `${session.role}/${folder}/${safeName}`;
        const sbRes = await fetch(`${cfg.url}/storage/v1/object/media/${uniquePath}`, {
          method: 'POST',
          headers: adminHeaders(cfg, {
            'Content-Type': mimeType,
            'x-upsert': 'false',
          }),
          body: fileBuffer,
        });
        if (sbRes.ok) {
          const publicUrl = `${cfg.url}/storage/v1/object/public/media/${uniquePath}`;
          return NextResponse.json({
            success: true,
            storage: 'supabase_media',
            url: publicUrl,
            fileName,
            mimeType,
          });
        }
        console.error('[StorageUpload] Supabase upload failed', sbRes.status);
      } catch (sbErr) {
        console.error('[StorageUpload] Supabase upload error:', sbErr instanceof Error ? sbErr.message : 'unknown');
      }
    }

    const webhookUrl =
      process.env.GOOGLE_DRIVE_WEBHOOK_URL ||
      process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL;
    const driveSecret = process.env.GOOGLE_APPS_SCRIPT_SECRET;

    if (!webhookUrl || webhookUrl.includes('YOUR_DEPLOYED_SCRIPT_ID') || !driveSecret) {
      return NextResponse.json(
        { success: false, error: 'Media storage is not configured on the server.' },
        { status: 503 }
      );
    }

    try {
      const driveRes = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          secret: driveSecret,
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
              secret: driveSecret,
              action: 'delete_drive_file',
              url: previousUrl,
            }),
          })
            .then((cleanupRes) => {
              if (!cleanupRes.ok) console.error('[storage/upload] old Drive file cleanup failed', cleanupRes.status);
            })
            .catch((cleanupErr) => console.error('[storage/upload] old Drive file cleanup failed', cleanupErr instanceof Error ? cleanupErr.message : 'unknown'));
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

      console.error('[StorageUpload] Google Drive upload failed', driveRes.status);
      return NextResponse.json(
        { success: false, error: 'Media upload failed. Please try again later.' },
        { status: 502 }
      );
    } catch (err: unknown) {
      console.error('[StorageUpload] Google Drive webhook error:', err instanceof Error ? err.message : 'unknown');
      return NextResponse.json(
        { success: false, error: 'Media upload failed. Please try again later.' },
        { status: 502 }
      );
    }
  } catch (error: unknown) {
    return serverError('storage/upload POST', error);
  }
}

export async function GET(req: Request) {
  try {
    if (!isAdminOrServerSecret(req)) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const { searchParams } = new URL(req.url);
    const folder = sanitizeFolder(searchParams.get('folder') || 'profiles');
    const webhookUrl =
      process.env.GOOGLE_DRIVE_WEBHOOK_URL ||
      process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL;
    const driveSecret = process.env.GOOGLE_APPS_SCRIPT_SECRET;
    if (!webhookUrl || webhookUrl.includes('YOUR_DEPLOYED_SCRIPT_ID') || !driveSecret) {
      return NextResponse.json({ success: false, files: [], error: 'Drive webhook not configured.' });
    }
    const driveRes = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: driveSecret,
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
  } catch (err: unknown) {
    console.error('[storage/upload GET]', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json({ success: false, files: [], error: 'Failed to list Drive files.' }, { status: 500 });
  }
}
