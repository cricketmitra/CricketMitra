import { NextResponse } from 'next/server';
import { sendEmailViaGoogleAppsScript } from '../../../../lib/notificationEngine';
import { isAdminOrServerSecretVerified, serverError } from '../../../../lib/apiAuth';
import { getSiteUrl } from '../../../../lib/siteConfig';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  try {
    if (!(await isAdminOrServerSecretVerified(request))) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, error: 'Invalid JSON body' }, { status: 400 });
    }
    const { to, subject, title, message, matchUrl, templateId, templateData } = body;

    if (!to || typeof to !== 'string' || !EMAIL_REGEX.test(to.trim())) {
      return NextResponse.json({ success: false, error: "A valid recipient email ('to') is required" }, { status: 400 });
    }

    const safeUrl =
      typeof matchUrl === 'string' && /^https?:\/\//i.test(matchUrl.trim())
        ? matchUrl.trim()
        : getSiteUrl();

    const result = await sendEmailViaGoogleAppsScript({
      to: to.trim(),
      subject: String(subject || 'CricketMitra Official Alert').slice(0, 200),
      title: String(title || 'CricketMitra Tournament Notice').slice(0, 200),
      message: String(message || 'Official tournament update from CricketMitra.').slice(0, 5000),
      matchUrl: safeUrl,
      templateId: typeof templateId === 'string' && templateId.trim() ? (templateId.trim() as any) : undefined,
      templateData: templateData && typeof templateData === 'object' ? templateData : undefined,
    });

    return NextResponse.json(
      { success: result.success, recipient: to.trim(), error: result.success ? undefined : result.error || 'Email dispatch failed' },
      { status: result.success ? 200 : 502 }
    );
  } catch (error: unknown) {
    return serverError('notifications/send-email', error);
  }
}
