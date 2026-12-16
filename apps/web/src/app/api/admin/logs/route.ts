import { NextResponse } from 'next/server';
import { getServerSession } from '../../../../lib/serverSession';
import { adminHeaders, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../../lib/apiAuth';

export async function GET(req: Request) {
  try {
    const session = getServerSession(req);
    if (!session) {
      return NextResponse.json({ success: false, error: 'Authentication required' }, { status: 401 });
    }
    if (session.role !== 'admin') {
      return NextResponse.json({ success: false, error: 'Admin role required' }, { status: 403 });
    }
    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 500 });
    }
    const [emailRes, auditRes] = await Promise.all([
      fetch(`${cfg.url}/rest/v1/email_message_logs?select=*&order=created_at.desc&limit=20`, {
        headers: adminHeaders(cfg),
        cache: 'no-store',
      }),
      fetch(`${cfg.url}/rest/v1/audit_logs?select=*&order=created_at.desc&limit=20`, {
        headers: adminHeaders(cfg),
        cache: 'no-store',
      }),
    ]);
    if (!emailRes.ok) {
      return NextResponse.json(
        { success: false, error: await readSupabaseError(emailRes, 'admin logs email') },
        { status: 502 }
      );
    }
    if (!auditRes.ok) {
      return NextResponse.json(
        { success: false, error: await readSupabaseError(auditRes, 'admin logs audit') },
        { status: 502 }
      );
    }
    const emailLogs = await emailRes.json();
    const auditLogs = await auditRes.json();
    return NextResponse.json({
      success: true,
      emailLogs: Array.isArray(emailLogs) ? emailLogs : [],
      auditLogs: Array.isArray(auditLogs) ? auditLogs : [],
    });
  } catch (err: unknown) {
    return serverError('admin/logs', err);
  }
}
