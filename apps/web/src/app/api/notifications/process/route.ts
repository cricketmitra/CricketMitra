import { NextResponse } from 'next/server';
import { isCronOrAdminVerified } from '../../../../lib/apiAuth';
import { processQueuedNotifications } from '../../../../lib/notificationEngine';

export async function GET(req: Request) {
  return POST(req);
}

export async function POST(req: Request) {
  if (!(await isCronOrAdminVerified(req))) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const result = await processQueuedNotifications(25);
    if (result.error) {
      return NextResponse.json({ success: false, ...result }, { status: 503 });
    }
    return NextResponse.json({ success: true, ...result });
  } catch (err: unknown) {
    console.error('[notifications/process]', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json({ success: false, error: 'Notification processing failed' }, { status: 500 });
  }
}
