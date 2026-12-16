import { NextResponse } from 'next/server';
import {
  EMAIL_TEMPLATE_DEFINITIONS,
  SAMPLE_TEMPLATE_DATA,
  listEmailTemplates,
  renderEmailTemplate,
  EmailTemplateId,
} from '../../../../lib/emailTemplate';
import { isAdminOrServerSecretVerified, serverError } from '../../../../lib/apiAuth';

const VALID_IDS = new Set(EMAIL_TEMPLATE_DEFINITIONS.map((d) => d.id));

export async function GET(req: Request) {
  if (!(await isAdminOrServerSecretVerified(req))) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  const cfg = Boolean(process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL && process.env.GOOGLE_APPS_SCRIPT_SECRET);
  return NextResponse.json({
    success: true,
    previewOnly: true,
    deliveryConfigured: cfg,
    count: EMAIL_TEMPLATE_DEFINITIONS.length,
    templates: listEmailTemplates().map((template) => ({
      ...template,
      sampleData: SAMPLE_TEMPLATE_DATA[template.id as EmailTemplateId] || {},
    })),
  });
}

export async function POST(req: Request) {
  try {
    if (!(await isAdminOrServerSecretVerified(req))) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, error: 'Invalid JSON body' }, { status: 400 });
    }
    const templateId = String((body as any).templateId || '').trim() as EmailTemplateId;
    if (!VALID_IDS.has(templateId)) {
      return NextResponse.json({ success: false, error: 'Unknown email template' }, { status: 400 });
    }
    const dataInput = (body as any).data && typeof (body as any).data === 'object' ? (body as any).data : {};
    const data = { ...(SAMPLE_TEMPLATE_DATA[templateId] || {}), ...dataInput };
    const rendered = renderEmailTemplate(templateId, data);
    // Never invoke the email provider from preview/test mode. This endpoint
    // renders HTML and plain text locally so admins can inspect safely.
    return NextResponse.json({
      success: true,
      previewOnly: true,
      sent: false,
      rendered,
    });
  } catch (err: unknown) {
    return serverError('admin/email-templates', err);
  }
}
