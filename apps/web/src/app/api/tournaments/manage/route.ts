import { NextRequest, NextResponse } from 'next/server';
import { sendEmailViaGoogleAppsScript } from '../../../../lib/notificationEngine';
import { adminHeaders, authorizeRequest, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../../lib/apiAuth';
import {
  canManageTournament,
  fetchManagedAccount,
  ownedTournamentQueryFilter,
  resolveAccountOrganizerProfile,
  resolveOwnerForCreate,
} from '../../../../lib/tournamentOwnership';
import { getSiteUrl, getAdminNotificationEmail, getSupportEmail } from '../../../../lib/siteConfig';
import { canTransitionTournamentStatus } from '@cricketmitra/shared';

function corsHeaders(req: NextRequest) {
  const origin = req.headers.get('origin') || '';
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || getSiteUrl())
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return {
    'Access-Control-Allow-Origin': origin && configured.includes(origin) ? origin : '',
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
}

const ALLOWED_TOURNAMENT_COLUMNS = new Set([
  'name',
  'slug',
  'logo_url',
  'banner_url',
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
  if (s === 'paused' || s === 'suspended') return 'suspended';
  if (['registration_closed', 'ongoing', 'completed', 'postponed', 'hidden'].includes(s)) return s;
  return 'draft';
}

const ORGANIZER_ALLOWED_STATUSES = new Set([
  'draft',
  'published',
  'registration_open',
  'registration_closed',
  'ongoing',
  'postponed',
  'suspended',
  'cancelled',
]);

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


async function auditTournament(
  cfg: { url: string; key: string },
  session: { username: string; role: string },
  action: string,
  id: string,
  details: Record<string, unknown>
) {
  try {
    const res = await fetch(`${cfg.url}/rest/v1/audit_logs`, {
      method: 'POST',
      headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify({
        action,
        entity_type: 'tournaments',
        entity_id: id,
        details: { actor: session.username, role: session.role, ...details },
      }),
    });
    if (!res.ok) console.error('[tournaments/manage] audit failed', action, res.status);
  } catch (err) {
    console.error('[tournaments/manage] audit failed', action, err instanceof Error ? err.message : 'unknown');
  }
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
}

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeRequest(req, {
      roles: ['admin', 'organizer', 'team_manager', 'scorer', 'player'],
    });
    if ('response' in auth) return auth.response;
    const session = auth.session;
    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      return NextResponse.json(
        { success: false, error: 'Supabase not configured on server' },
        { status: 500, headers: corsHeaders(req) }
      );
    }
    const role = String(session.role || '').toLowerCase();
    const includeArchived = new URL(req.url).searchParams.get('includeArchived') === 'true';
    const select = 'select=*&order=created_at.desc&limit=500';
    let scope = '';
    if (role === 'admin') {
      if (!includeArchived) scope = '&archived_at=is.null';
    } else if (role === 'organizer') {
      scope = await ownedTournamentQueryFilter(cfg, session);
      if (!includeArchived) scope += '&archived_at=is.null';
    } else {
      // Captains, players and scorers only ever read published, non-archived events.
      scope = '&status=in.(published,registration_open,registration_closed,ongoing,completed)&archived_at=is.null';
    }
    const res = await fetch(`${cfg.url}/rest/v1/tournaments?${select}${scope}`, {
      headers: adminHeaders(cfg),
      cache: 'no-store',
    });
    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: await readSupabaseError(res, 'tournaments/manage list') },
        { status: 502, headers: corsHeaders(req) }
      );
    }
    const rows = await res.json();
    const list = Array.isArray(rows) ? (rows as Array<Record<string, any>>) : [];
    // Auto-transition approved tournaments to `ongoing` once start_date arrives (IST),
    // closing team entries automatically unless organizer manually re-opened them.
    const todayIst = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    const toStart: Array<Record<string, any>> = list.filter((t) => {
      const st = String(t.status || '').toLowerCase();
      if (t.archived_at || !['registration_open', 'published'].includes(st)) return false;
      const start = String(t.start_date || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || start > todayIst) return false;
      const details = t.prize_details && typeof t.prize_details === 'object' ? t.prize_details : {};
      if (details.manual_registration_override === true) return false;
      return true;
    });
    if (toStart.length > 0) {
      const nowIso = new Date().toISOString();
      await Promise.all(
        toStart.map(async (t) => {
          const patchRes = await fetch(
            `${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(String(t.id))}`,
            {
              method: 'PATCH',
              headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
              body: JSON.stringify({ status: 'ongoing', updated_at: nowIso }),
            }
          ).catch(() => null);
          if (patchRes?.ok) {
            t.status = 'ongoing';
            t.updated_at = nowIso;
          }
        })
      );
    }
    return NextResponse.json(
      { success: true, data: list },
      { headers: corsHeaders(req) }
    );
  } catch (err: unknown) {
    return serverError('tournaments/manage GET', err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await authorizeRequest(req, {
      roles: ['admin', 'organizer'],
      permissions: ['host_tournament'],
    });
    if ('response' in auth) return auth.response;
    const session = auth.session;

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

    const { action, id, patch, status, prize_details_patch, payload, owner_account_id } = body as {
      action?: 'create' | 'update' | 'status' | 'delete' | 'delete_permanent' | 'restore' | 'assign_owner';
      id?: string;
      patch?: Record<string, any>;
      status?: string;
      prize_details_patch?: Record<string, any>;
      payload?: Record<string, any>;
      owner_account_id?: string;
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

      // Ownership is always resolved server-side from the authenticated account.
      const owner = await resolveOwnerForCreate(
        cfg,
        session,
        payload.owner_account_id ?? owner_account_id ?? null
      );
      if (!owner) {
        return NextResponse.json(
          {
            success: false,
            error: 'Could not resolve an active organizer account for tournament ownership',
          },
          { status: 403, headers: corsHeaders(req) }
        );
      }
      cleanPayload.organizer_id = owner.profileId;
      cleanPayload.owner_account_id = owner.accountId;
      cleanPayload.owner_review_required = false;

      if (!cleanPayload.slug) {
        const base = String(cleanPayload.name || 'tournament')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        cleanPayload.slug = `${base || 'tournament'}-${Date.now().toString(36)}`;
      }
      if (!cleanPayload.locality_id) {
        const locRes = await fetch(
          `${cfg.url}/rest/v1/localities?is_active=eq.true&select=id&limit=1`,
          { headers: adminHeaders(cfg), cache: 'no-store' }
        );
        const locRows = locRes.ok ? await locRes.json() : [];
        const localityId = Array.isArray(locRows) ? locRows[0]?.id : null;
        if (!localityId) {
          return NextResponse.json(
            { success: false, error: 'No active locality is configured. Ask admin to add a locality.' },
            { status: 400, headers: corsHeaders(req) }
          );
        }
        cleanPayload.locality_id = localityId;
      }
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
      if (!cleanPayload.venue_name) cleanPayload.venue_name = 'Cricket Ground';
      if (!cleanPayload.start_date) cleanPayload.start_date = today;
      if (!cleanPayload.end_date) cleanPayload.end_date = cleanPayload.start_date;
      if (!cleanPayload.registration_start_date) cleanPayload.registration_start_date = today;
      if (!cleanPayload.registration_end_date) cleanPayload.registration_end_date = cleanPayload.start_date;
      if (cleanPayload.prize_first === undefined) cleanPayload.prize_first = 0;
      if (!cleanPayload.contact_number) cleanPayload.contact_number = '';
      if (session.role !== 'admin') {
        cleanPayload.status = 'draft';
      } else if (!cleanPayload.status) {
        cleanPayload.status = 'registration_open';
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
      if (created?.id) {
        await auditTournament(cfg, session, 'TOURNAMENT_CREATED', String(created.id), {
          name: created.name || '',
          organizerId: created.organizer_id || null,
          ownerAccountId: created.owner_account_id || null,
          status: created.status || 'draft',
        });
      }
      if (created && session.role !== 'admin') {
        sendEmailViaGoogleAppsScript({
          to: getAdminNotificationEmail(),
          subject: `New Tournament Submitted: ${created.name || 'Tournament'} 🏏`,
          title: 'New Tournament Created',
          message: `Organizer (${session.username}) created a new tournament "${created.name || ''}" at ${created.venue_name || 'Ground'}.`,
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
      const canManage = await canManageTournament(cfg, session, id);
      if (!canManage) {
        return NextResponse.json(
          { success: false, error: 'You can only manage tournaments you own' },
          { status: 403, headers: corsHeaders(req) }
        );
      }
    }

    if (action === 'restore') {
      const res = await fetch(`${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ archived_at: null, updated_at: new Date().toISOString() }),
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(res, 'tournaments/manage restore') },
          { status: 502, headers: corsHeaders(req) }
        );
      }
      await auditTournament(cfg, session, 'TOURNAMENT_RESTORED', id, { restored: true });
      return NextResponse.json({ success: true, restored: true }, { headers: corsHeaders(req) });
    }

    if (action === 'assign_owner') {
      if (session.role !== 'admin') {
        return NextResponse.json(
          { success: false, error: 'Only administrators can transfer tournament ownership' },
          { status: 403, headers: corsHeaders(req) }
        );
      }
      const targetAccountId = String(owner_account_id || '').trim();
      if (!targetAccountId) {
        return NextResponse.json(
          { success: false, error: 'owner_account_id is required' },
          { status: 400, headers: corsHeaders(req) }
        );
      }
      const account = await fetchManagedAccount(cfg, targetAccountId);
      if (!account || account.archived_at || String(account.status || 'active') !== 'active') {
        return NextResponse.json(
          { success: false, error: 'Target owner account not found or inactive' },
          { status: 404, headers: corsHeaders(req) }
        );
      }
      const profileId = await resolveAccountOrganizerProfile(cfg, account, true);
      if (!profileId) {
        return NextResponse.json(
          { success: false, error: 'Could not resolve organizer profile for the target account' },
          { status: 502, headers: corsHeaders(req) }
        );
      }
      const prevRes = await fetch(
        `${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(id)}&select=id,owner_account_id,organizer_id,name&limit=1`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      const prevRows = prevRes.ok ? await prevRes.json() : [];
      const previous = Array.isArray(prevRows) ? prevRows[0] : null;
      const res = await fetch(`${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          organizer_id: profileId,
          owner_account_id: account.id,
          owner_review_required: false,
          updated_at: new Date().toISOString(),
        }),
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(res, 'tournaments/manage assign_owner') },
          { status: 502, headers: corsHeaders(req) }
        );
      }
      const updatedRows = await res.json();
      await auditTournament(cfg, session, 'TOURNAMENT_OWNERSHIP_CHANGED', id, {
        tournamentName: previous?.name || '',
        previousOwnerAccountId: previous?.owner_account_id || null,
        previousOrganizerProfileId: previous?.organizer_id || null,
        newOwnerAccountId: account.id,
        newOrganizerProfileId: profileId,
        reason: 'admin_ownership_assignment',
      });
      return NextResponse.json(
        { success: true, data: Array.isArray(updatedRows) ? updatedRows[0] : updatedRows },
        { headers: corsHeaders(req) }
      );
    }

    if (action === 'delete') {
      // Archive-first lifecycle: retain the tournament and linked results.
      const res = await fetch(`${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ archived_at: new Date().toISOString(), updated_at: new Date().toISOString() }),
      });
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(res, 'tournaments/manage archive') },
          { status: 409 === res.status ? 409 : 502, headers: corsHeaders(req) }
        );
      }
      await auditTournament(cfg, session, 'TOURNAMENT_ARCHIVED', id, { archived: true });
      return NextResponse.json({ success: true, archived: true }, { headers: corsHeaders(req) });
    }

    if (action === 'delete_permanent') {
      const delRes = await fetch(`${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: adminHeaders(cfg, { Prefer: 'return=minimal' }),
      });
      if (!delRes.ok) {
        const msg = await readSupabaseError(delRes, 'tournaments/manage delete_permanent');
        return NextResponse.json(
          {
            success: false,
            error:
              delRes.status === 409
                ? 'Cannot permanently delete this tournament because linked matches or registrations exist. Archive it or delete linked matches first.'
                : msg,
          },
          { status: delRes.status === 409 ? 409 : 502, headers: corsHeaders(req) }
        );
      }
      await auditTournament(cfg, session, 'TOURNAMENT_PERMANENTLY_DELETED', id, { deleted: true });
      return NextResponse.json({ success: true, deleted: true }, { headers: corsHeaders(req) });
    }

    if (action === 'status') {
      if (!status) {
        return NextResponse.json(
          { success: false, error: 'status is required' },
          { status: 400, headers: corsHeaders(req) }
        );
      }

      const normalizedStatus = normalizeTournamentStatus(status);
      if (
        session.role !== 'admin' &&
        !ORGANIZER_ALLOWED_STATUSES.has(normalizedStatus)
      ) {
        return NextResponse.json(
          { success: false, error: 'Organizers can only publish, pause or cancel their own tournaments' },
          { status: 403, headers: corsHeaders(req) }
        );
      }
      const updateBody: Record<string, any> = {
        status: normalizedStatus,
        updated_at: new Date().toISOString(),
      };

      const existingRes = await fetch(
        `${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(id)}&select=prize_details,status`,
        { headers, cache: 'no-store' }
      );
      if (!existingRes.ok) {
        return NextResponse.json(
          { success: false, error: await readSupabaseError(existingRes, 'tournaments/manage read existing') },
          { status: 502, headers: corsHeaders(req) }
        );
      }
      const existingRows = await existingRes.json();
      const existingTournament = Array.isArray(existingRows) ? existingRows[0] : null;
      if (!existingTournament) {
        return NextResponse.json(
          { success: false, error: 'Tournament not found' },
          { status: 404, headers: corsHeaders(req) }
        );
      }
      if (!canTransitionTournamentStatus(existingTournament.status, normalizedStatus, session.role)) {
        const needsAdminApproval =
          session.role !== 'admin' && String(existingTournament.status || 'draft').toLowerCase() === 'draft';
        return NextResponse.json(
          {
            success: false,
            error: needsAdminApproval
              ? 'Waiting for admin approval before this tournament can be published or opened for registration.'
              : `Invalid tournament status transition from ${existingTournament.status || 'draft'} to ${normalizedStatus}`,
          },
          { status: needsAdminApproval ? 403 : 409, headers: corsHeaders(req) }
        );
      }
      const currentDetails = existingTournament.prize_details || {};
      const derivedApproval =
        normalizedStatus === 'draft'
          ? 'pending_approval'
          : normalizedStatus === 'cancelled'
          ? 'rejected'
          : 'approved';
      updateBody.prize_details = {
        ...currentDetails,
        approval_state: derivedApproval,
        // Only lock registration open manually if explicitly requested via prize_details_patch.
        manual_registration_override:
          prize_details_patch && typeof prize_details_patch === 'object' && 'manual_registration_override' in prize_details_patch
            ? Boolean((prize_details_patch as Record<string, unknown>).manual_registration_override)
            : Boolean(currentDetails.manual_registration_override),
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
      if ((updated?.owner_account_id || updated?.organizer_id) && (normalizedStatus === 'registration_open' || normalizedStatus === 'cancelled')) {
        try {
          const accountId = updated.owner_account_id || session.sub;
          const accRes = await fetch(
            `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(accountId)}&select=username,name`,
            { headers, cache: 'no-store' }
          );
          if (accRes.ok) {
            const accs = await accRes.json();
            const orgEmail = Array.isArray(accs) && accs[0]?.username?.includes('@') ? accs[0].username : null;
            if (orgEmail) {
              const isApproved = normalizedStatus === 'registration_open';
              await sendEmailViaGoogleAppsScript({
                to: orgEmail,
                subject: isApproved ? 'Tournament published' : 'Tournament status updated',
                title: isApproved ? 'Tournament Published' : 'Tournament Updated',
                message: isApproved
                  ? `Your tournament ${updated.name || ''} is now published.`
                  : `Your tournament ${updated.name || ''} status changed to ${normalizedStatus}.`,
                matchUrl: `${getSiteUrl()}/tournament/${updated.slug || ''}`,
                templateId: isApproved ? 'tournament_published' : 'tournament_updated',
                templateData: {
                  name: accs[0]?.name || 'Organizer',
                  tournamentName: updated.name || 'CricketMitra Tournament',
                  venue: updated.venue_name || 'Cricket Ground',
                  dates: `${updated.start_date || ''} - ${updated.end_date || ''}`,
                  summary: `Status updated to ${normalizedStatus}. Contact ${getSupportEmail()} for details.`,
                },
              });
            }
          }
        } catch (mailErr) {
          console.error('[tournaments/manage] status email failed', mailErr instanceof Error ? mailErr.message : 'unknown');
        }
      }
      await auditTournament(cfg, session, 'TOURNAMENT_STATUS_CHANGED', id, {
        status: normalizedStatus,
        approvalState: derivedApproval,
        publication: ['registration_open', 'published', 'ongoing', 'completed'].includes(normalizedStatus),
      });
      return NextResponse.json({ success: true, data: updated }, { headers: corsHeaders(req) });
    }

    if (action === 'update') {
      const cleanPatch = sanitizePatch(patch || {});
      if (session.role !== 'admin') {
        delete cleanPatch.status;
        // Organizers may update their tournament prize/rules details, but never
        // the admin-controlled approval marker.
        if (cleanPatch.prize_details && typeof cleanPatch.prize_details === 'object') {
          const existingRes = await fetch(
            `${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(id)}&select=prize_details&limit=1`,
            { headers: adminHeaders(cfg), cache: 'no-store' }
          );
          const existingRows = existingRes.ok ? await existingRes.json() : [];
          const currentDetails =
            Array.isArray(existingRows) && existingRows[0]?.prize_details
              ? existingRows[0].prize_details
              : {};
          const safeDetails = { ...cleanPatch.prize_details };
          delete safeDetails.approval_state;
          cleanPatch.prize_details = {
            ...currentDetails,
            ...safeDetails,
            ...(currentDetails.approval_state
              ? { approval_state: currentDetails.approval_state }
              : {}),
          };
        }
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
      await auditTournament(cfg, session, 'TOURNAMENT_UPDATED', id, { fields: Object.keys(cleanPatch) });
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
