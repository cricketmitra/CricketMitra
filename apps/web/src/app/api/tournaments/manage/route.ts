import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from '../../../../lib/serverSession';
import { sendEmailViaGoogleAppsScript } from '../../../../lib/notificationEngine';
import { adminHeaders, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../../lib/apiAuth';
import { getSiteUrl, getAdminNotificationEmail, getSupportEmail } from '../../../../lib/siteConfig';

function corsHeaders(req: NextRequest) {
  const origin = req.headers.get('origin') || '';
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || getSiteUrl())
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return {
    'Access-Control-Allow-Origin': origin && configured.includes(origin) ? origin : '',
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
}

const ALLOWED_TOURNAMENT_COLUMNS = new Set([
  'name',
  'slug',
  'logo_url',
  'banner_url',
  'organizer_id',
  'locality_id',
  'venue_name',
  'start_date',
  'end_date',
  'registration_start_date',
  'registration_end_date',
  'entry_fee',
  'prize_first',
  'prize_second',
  'prize_third',
  'prize_details',
  'format',
  'match_type',
  'overs',
  'ball_type',
  'rules',
  'team_limit',
  'registered_teams_count',
  'description',
  'contact_number',
  'status',
  'updated_at',
]);

function normalizeTournamentStatus(raw?: string): string {
  const s = (raw || '').trim().toLowerCase();
  if (s === 'pending_approval' || s === 'pending' || s === 'draft') return 'draft';
  if (s === 'upcoming' || s === 'published') return 'published';
  if (s === 'approved' || s === 'registration_open') return 'registration_open';
  if (s === 'rejected' || s === 'cancelled') return 'cancelled';
  if (['registration_closed', 'ongoing', 'completed', 'postponed', 'hidden', 'suspended'].includes(s)) return s;
  return 'draft';
}

function normalizeBallType(raw?: string): string {
  const b = (raw || '').trim().toLowerCase();
  if (b === 'leather' || b === 'leather_ball') return 'leather_ball';
  if (b === 'red_tennis' || b === 'green_tennis' || b === 'other') return b;
  return 'green_tennis';
}

function normalizeMatchType(raw?: string, overs?: number): string {
  const m = (raw || '').trim().toUpperCase();
  if (m === 'T10' || m === 'T20' || m === 'CUSTOM') return m;
  if (overs === 10) return 'T10';
  if (overs === 20) return 'T20';
  return 'CUSTOM';
}

function parseNumericOrZero(val: any): number {
  if (typeof val === 'number' && Number.isFinite(val)) return Math.max(0, Math.round(val));
  const cleaned = String(val ?? '').replace(/[^\d.]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
}

function sanitizePatch(raw: Record<string, any>): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const [key, val] of Object.entries(raw || {})) {
    if (ALLOWED_TOURNAMENT_COLUMNS.has(key) && val !== undefined) {
      clean[key] = val;
    }
  }
  if ('status' in clean) clean.status = normalizeTournamentStatus(String(clean.status));
  if ('ball_type' in clean) clean.ball_type = normalizeBallType(String(clean.ball_type));
  if ('match_type' in clean || 'overs' in clean) {
    clean.match_type = normalizeMatchType(
      clean.match_type ? String(clean.match_type) : undefined,
      Number(clean.overs) || undefined
    );
  }
  if ('prize_first' in clean) clean.prize_first = parseNumericOrZero(clean.prize_first);
  if ('prize_second' in clean) clean.prize_second = parseNumericOrZero(clean.prize_second);
  if ('prize_third' in clean) clean.prize_third = parseNumericOrZero(clean.prize_third);
  if ('entry_fee' in clean) clean.entry_fee = parseNumericOrZero(clean.entry_fee);
  clean.updated_at = new Date().toISOString();
  return clean;
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
}

export async function POST(req: NextRequest) {
  try {
    const session = getServerSession(req);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Authentication required' },
        { status: 401, headers: corsHeaders(req) }
      );
    }
    if (!new Set(['admin', 'organizer']).has(session.role)) {
      return NextResponse.json(
        { success: false, error: 'Insufficient permissions' },
        { status: 403, headers: corsHeaders(req) }
      );
    }

    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json(
        { success: false, error: 'Supabase not configured on server' },
        { status: 500, headers: corsHeaders(req) }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON body' },
        { status: 400, headers: corsHeaders(req) }
      );
    }

    const { action, id, patch, status, prize_details_patch, payload } = body as {
      action?: 'create' | 'update' | 'status' | 'delete';
      id?: string;
      patch?: Record<string, any>;
      status?: string;
      prize_details_patch?: Record<string, any>;
      payload?: Record<string, any>;
    };

    const headers = adminHeaders(cfg, {
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    });

    if (action === 'create') {
      if (!payload || !payload.name) {
        return NextResponse.json(
          { success: false, error: 'Tournament payload with name is required' },
          { status: 400, headers: corsHeaders(req) }
        );
      }
      const cleanPayload = sanitizePatch(payload);
      delete cleanPayload.updated_at;
      if (session.role !== 'admin') {
        cleanPayload.organizer_id = session.sub;
        cleanPayload.status = 'draft';
      }
      const res = await fetch(`${cfg.url}/rest/v1/tournaments`, {
        method: 'POST',
        headers,
        body: JSON.stringify(cleanPayload),
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(res, 'tournaments/manage create') },
          { status: 409 === res.status ? 409 : 502, headers: corsHeaders(req) }
        );
      }
      const rows = await res.json();
      const created = Array.isArray(rows) ? rows[0] : rows;
      if (created && session.role !== 'admin') {
        sendEmailViaGoogleAppsScript({
          to: getAdminNotificationEmail(),
          subject: `New Tournament Pending Approval: ${created.name || 'Tournament'} 🏏`,
          title: 'New Tournament Submitted for Review',
          message: `Organizer (${session.username}) hosted a new tournament "${created.name || ''}" at ${created.venue_name || 'Ground'}.\n\nPlease open the CricketMitra Android App to review and approve/reject it.`,
          matchUrl: `${getSiteUrl()}/tournaments`,
        }).catch((mailErr) => {
          console.error('[tournaments/manage] admin notification failed', mailErr instanceof Error ? mailErr.message : 'unknown');
        });
      }
      return NextResponse.json(
        { success: true, data: created },
        { headers: corsHeaders(req) }
      );
    }

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Tournament id is required' },
        { status: 400, headers: corsHeaders(req) }
      );
    }

    if (session.role !== 'admin') {
      const ownedRes = await fetch(
        `${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(id)}&select=id,organizer_id,prize_details`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (!ownedRes.ok) {
        return NextResponse.json(
          { success: false, error: 'Could not verify tournament ownership' },
          { status: 403, headers: corsHeaders(req) }
        );
      }
      const ownedRows = await ownedRes.json();
      const tournament = Array.isArray(ownedRows) ? ownedRows[0] : null;
      const details = tournament?.prize_details || {};
      const loginMatches =
        typeof details.organizer_login_id === 'string' &&
        details.organizer_login_id.toLowerCase() === session.username.toLowerCase();
      const idMatches =
        typeof tournament?.organizer_id === 'string' &&
        tournament.organizer_id === session.sub;
      if (!tournament || (!loginMatches && !idMatches)) {
        return NextResponse.json(
          { success: false, error: 'You can only modify tournaments you organize' },
          { status: 403, headers: corsHeaders(req) }
        );
      }
    }

    if (action === 'delete') {
      const res = await fetch(`${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(res, 'tournaments/manage create') },
          { status: 409 === res.status ? 409 : 502, headers: corsHeaders(req) }
        );
      }
      return NextResponse.json({ success: true }, { headers: corsHeaders(req) });
    }

    if (action === 'status') {
      if (session.role !== 'admin') {
        return NextResponse.json(
          { success: false, error: 'Only administrators can change tournament approval status' },
          { status: 403, headers: corsHeaders(req) }
        );
      }
      if (!status) {
        return NextResponse.json(
          { success: false, error: 'status is required' },
          { status: 400, headers: corsHeaders(req) }
        );
      }

      const normalizedStatus = normalizeTournamentStatus(status);
      const updateBody: Record<string, any> = {
        status: normalizedStatus,
        updated_at: new Date().toISOString(),
      };

      const existingRes = await fetch(
        `${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(id)}&select=prize_details`,
        { headers, cache: 'no-store' }
      );
      if (!existingRes.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(existingRes, 'tournaments/manage read existing') },
          { status: 502, headers: corsHeaders(req) }
        );
      }
      const existingRows = await existingRes.json();
      const currentDetails =
        Array.isArray(existingRows) && existingRows[0]?.prize_details
          ? existingRows[0].prize_details
          : {};
      const derivedApproval =
        normalizedStatus === 'draft'
          ? 'pending_approval'
          : normalizedStatus === 'cancelled'
          ? 'rejected'
          : 'approved';
      updateBody.prize_details = {
        ...currentDetails,
        approval_state: derivedApproval,
        ...(prize_details_patch && typeof prize_details_patch === 'object' ? prize_details_patch : {}),
      };

      const res = await fetch(`${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(updateBody),
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(res, 'tournaments/manage create') },
          { status: 409 === res.status ? 409 : 502, headers: corsHeaders(req) }
        );
      }
      const rows = await res.json();
      if (!Array.isArray(rows) || rows.length === 0) {
        return NextResponse.json(
          { success: false, error: 'Tournament not found or update blocked' },
          { status: 404, headers: corsHeaders(req) }
        );
      }
      const updated = rows[0];
      if (updated?.organizer_id && (normalizedStatus === 'registration_open' || normalizedStatus === 'cancelled')) {
        try {
          const accRes = await fetch(
            `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(updated.organizer_id)}&select=username,name`,
            { headers, cache: 'no-store' }
          );
          if (accRes.ok) {
            const accs = await accRes.json();
            const orgEmail = Array.isArray(accs) && accs[0]?.username?.includes('@') ? accs[0].username : null;
            if (orgEmail) {
              const isApproved = normalizedStatus === 'registration_open';
              await sendEmailViaGoogleAppsScript({
                to: orgEmail,
                subject: isApproved
                  ? `Tournament Approved: ${updated.name} 🏏`
                  : `Tournament Update: ${updated.name}`,
                title: isApproved ? 'Tournament Approved & Live!' : 'Tournament Status Updated',
                message: isApproved
                  ? `Congratulations ${accs[0]?.name || 'Organizer'}!\n\nYour tournament "${updated.name}" has been approved by CricketMitra Admin and is now open for team registrations.\n\nShare your tournament link with captains and manage squads in the CricketMitra Android App.`
                  : `Hello ${accs[0]?.name || 'Organizer'},\n\nYour tournament "${updated.name}" status was updated to Rejected/Cancelled. Contact ${getSupportEmail()} for details.`,
                matchUrl: `${getSiteUrl()}/tournament/${updated.slug || ''}`,
              });
            }
          }
        } catch (mailErr) {
          console.error('[tournaments/manage] status email failed', mailErr instanceof Error ? mailErr.message : 'unknown');
        }
      }
      return NextResponse.json({ success: true, data: updated }, { headers: corsHeaders(req) });
    }

    if (action === 'update') {
      const cleanPatch = sanitizePatch(patch || {});
      if (session.role !== 'admin') {
        delete cleanPatch.status;
        delete cleanPatch.organizer_id;
        delete cleanPatch.prize_details;
      }
      const res = await fetch(`${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(cleanPatch),
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(res, 'tournaments/manage create') },
          { status: 409 === res.status ? 409 : 502, headers: corsHeaders(req) }
        );
      }
      const rows = await res.json();
      if (!Array.isArray(rows) || rows.length === 0) {
        return NextResponse.json(
          { success: false, error: 'Tournament not found or update blocked' },
          { status: 404, headers: corsHeaders(req) }
        );
      }
      return NextResponse.json({ success: true, data: rows[0] }, { headers: corsHeaders(req) });
    }

    return NextResponse.json(
      { success: false, error: 'Unsupported action' },
      { status: 400, headers: corsHeaders(req) }
    );
  } catch (err: unknown) {
    console.error('[tournaments/manage]', err instanceof Error ? err.message : 'Unexpected error');
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500, headers: corsHeaders(req) }
    );
  }
}
