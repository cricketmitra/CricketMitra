import { NextRequest, NextResponse } from 'next/server';
import { hashPasswordSha256 } from '../../../../shared/validation/passwordHash';
import { sendEmailViaGoogleAppsScript } from '../../../../lib/notificationEngine';
import { adminHeaders, authorizeRequest, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../../lib/apiAuth';
import { canManageTournament } from '../../../../lib/tournamentOwnership';
import { getSiteUrl } from '../../../../lib/siteConfig';
import { sendAccountVerificationOtp } from '../../../../lib/emailVerification';

const CORS = {
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const SAFE_COLUMNS =
  'id,organizer_id,organizer_name,tournament_id,tournament_name,role,name,username,phone,assigned_match,status,created_at,updated_at,avatar_url';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function cors(req: NextRequest) {
  const origin = req.headers.get('origin') || '';
  const allowed = (process.env.NEXT_PUBLIC_SITE_URL || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return { ...CORS, 'Access-Control-Allow-Origin': origin && allowed.includes(origin) ? origin : '', Vary: 'Origin' };
}

function authError(req: NextRequest, status: number, error: string) {
  return NextResponse.json({ success: false, error }, { status, headers: cors(req) });
}

async function auditAccount(
  cfg: { url: string; key: string },
  session: { sub: string; username: string; role: string },
  action: string,
  entityId: string,
  details: Record<string, unknown>
) {
  try {
    const res = await fetch(`${cfg.url}/rest/v1/audit_logs`, {
      method: 'POST',
      headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
      body: JSON.stringify({
        user_id: UUID_RE.test(session.sub) ? session.sub : null,
        action,
        entity_type: 'organizer_managed_accounts',
        entity_id: entityId,
        details: { actor: session.username, role: session.role, ...details },
      }),
    });
    if (!res.ok) console.error('[accounts/manage] audit write failed', action, res.status);
  } catch (err: unknown) {
    console.error('[accounts/manage] audit write failed', action, err instanceof Error ? err.message : 'unknown');
  }
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cors(req) });
}

export async function GET(req: NextRequest) {
  try {
    const auth = await authorizeRequest(req, { roles: ['admin', 'organizer'] });
    if ('response' in auth) return auth.response;
    const session = auth.session;
    const cfg = getSupabaseAdminConfig();
    if (!cfg) return authError(req, 500, 'Supabase service role not configured');

    const filter =
      session.role === 'admin'
        ? ''
        : `&organizer_id=eq.${encodeURIComponent(session.sub)}`;
    const res = await fetch(
      `${cfg.url}/rest/v1/organizer_managed_accounts?select=${SAFE_COLUMNS}&archived_at=is.null${filter}&order=created_at.desc`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!res.ok) return authError(req, 502, await readSupabaseError(res, 'accounts/manage GET'));
    const accounts = await res.json();
    // Also recover any legacy scorers linked directly to the organizer's owned tournaments
    // (where organizer_id may have been null on older records).
    let merged = Array.isArray(accounts) ? accounts : [];
    if (session.role === 'organizer') {
      const tRes = await fetch(
        `${cfg.url}/rest/v1/tournaments?select=id,name&owner_account_id=eq.${encodeURIComponent(session.sub)}&archived_at=is.null`,
        { headers: adminHeaders(cfg), cache: 'no-store' }
      );
      if (tRes.ok) {
        const owned = (await tRes.json()) as Array<{ id?: string; name?: string }>;
        const tIds = owned.map((t) => String(t.id || '')).filter((id) => UUID_RE.test(id));
        if (tIds.length > 0) {
          const extraRes = await fetch(
            `${cfg.url}/rest/v1/organizer_managed_accounts?select=${SAFE_COLUMNS}&archived_at=is.null&role=eq.scorer&tournament_id=in.(${tIds.map((id) => encodeURIComponent(id)).join(',')})&order=created_at.desc`,
            { headers: adminHeaders(cfg), cache: 'no-store' }
          );
          if (extraRes.ok) {
            const extra = (await extraRes.json()) as Array<{ id?: string }>;
            const seen = new Set(merged.map((a: any) => String(a?.id || '')));
            for (const row of Array.isArray(extra) ? extra : []) {
              const rid = String(row?.id || '');
              if (rid && !seen.has(rid)) {
                merged.push(row);
                seen.add(rid);
              }
            }
          }
        }
      }
    }
    return NextResponse.json({ success: true, accounts: merged }, { headers: { ...cors(req), 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    return serverError('accounts/manage GET', err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await authorizeRequest(req, { roles: ['admin', 'organizer'] });
    if ('response' in auth) return auth.response;
    const session = auth.session;
    const cfg = getSupabaseAdminConfig();
    if (!cfg) return authError(req, 500, 'Supabase service role not configured');

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') return authError(req, 400, 'Invalid JSON body');

    const action = String(body.action || '').trim();
    const id = String(body.id || '').trim();
    const headers = adminHeaders(cfg, {
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    });

    if (action === 'create') {
      const role = String(body.role || 'scorer').trim().toLowerCase();
      if (!['organizer', 'scorer', 'team_manager', 'player'].includes(role)) {
        return authError(req, 400, 'Invalid account role');
      }
      if (session.role !== 'admin' && role !== 'scorer') {
        return authError(req, 403, 'Organizers can only create ground scorer accounts');
      }
      const name = String(body.name || '').trim().slice(0, 120);
      const username = String(body.username || '').trim().toLowerCase().slice(0, 160);
      const password = String(body.password || '');
      const phone = String(body.phone || '').trim().slice(0, 30);
      const tournamentName = String(body.tournamentName || 'CricketMitra').trim().slice(0, 160);
      if (!name || !username || password.length < 8) {
        return authError(req, 400, 'Name, username, and an 8-character password are required');
      }
      if (!/^[a-z0-9@._+-]+$/.test(username)) {
        return authError(req, 400, 'Invalid username format');
      }
      const organizerId =
        session.role === 'admin'
          ? body.organizerId
            ? String(body.organizerId).trim()
            : null
          : session.sub;
      if (organizerId && !UUID_RE.test(organizerId)) {
        return authError(req, 400, 'Invalid organizer id');
      }

      let tournamentId =
        body.tournamentId && UUID_RE.test(String(body.tournamentId).trim())
          ? String(body.tournamentId).trim()
          : null;
      if (!tournamentId && organizerId && tournamentName && tournamentName !== 'CricketMitra') {
        const tLookup = await fetch(
          `${cfg.url}/rest/v1/tournaments?owner_account_id=eq.${encodeURIComponent(organizerId)}&name=ilike.${encodeURIComponent(tournamentName)}&archived_at=is.null&select=id&limit=1`,
          { headers: adminHeaders(cfg), cache: 'no-store' }
        );
        if (tLookup.ok) {
          const tRows = (await tLookup.json()) as Array<{ id?: string }>;
          if (tRows[0]?.id && UUID_RE.test(String(tRows[0].id))) {
            tournamentId = String(tRows[0].id);
          }
        }
      }

      // A scorer account may only be bound to a tournament the creator owns
      // (or, for admins, an existing tournament).
      if (tournamentId) {
        const tInfoRes = await fetch(
          `${cfg.url}/rest/v1/tournaments?id=eq.${encodeURIComponent(tournamentId)}&select=id,owner_account_id,organizer_id,archived_at&limit=1`,
          { headers: adminHeaders(cfg), cache: 'no-store' }
        );
        const tInfoRows = tInfoRes.ok ? await tInfoRes.json() : [];
        const tInfo = Array.isArray(tInfoRows) ? tInfoRows[0] : null;
        if (!tInfo || tInfo.archived_at) {
          return authError(req, 400, 'Tournament not found');
        }
        if (session.role !== 'admin' && !(await canManageTournament(cfg, session, tournamentId))) {
          return authError(req, 403, 'You can only assign scorers to your own tournaments');
        }
      }
      if (organizerId) {
        const orgAccRes = await fetch(
          `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(organizerId)}&select=id,role,status,archived_at&limit=1`,
          { headers: adminHeaders(cfg), cache: 'no-store' }
        );
        const orgRows = orgAccRes.ok ? await orgAccRes.json() : [];
        const orgAcc = Array.isArray(orgRows) ? orgRows[0] : null;
        if (!orgAcc || orgAcc.archived_at || String(orgAcc.status || 'active') !== 'active') {
          return authError(req, 400, 'Organizer account not found or inactive');
        }
      }

      const needsVerification = role === 'organizer' || role === 'scorer';
      if (needsVerification && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(username)) {
        return authError(
          req,
          400,
          'A valid email address is required for Organizer and Scorer accounts so we can send the 6-digit verification OTP.'
        );
      }

      const assignedMatch = String(body.assignedMatch || '').trim().slice(0, 120);
      const res = await fetch(
        `${cfg.url}/rest/v1/organizer_managed_accounts?select=${SAFE_COLUMNS}`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            organizer_id: organizerId,
            organizer_name: session.username,
            tournament_id: tournamentId,
            role,
            name,
            username,
            password: await hashPasswordSha256(password),
            phone,
            tournament_name: tournamentName,
            assigned_match: assignedMatch || (role === 'scorer' ? 'All Tournament Matches' : 'Official'),
            status: needsVerification ? 'pending_verification' : 'active',
          }),
        }
      );
      if (!res.ok) {
        const errText = await readSupabaseError(res, 'accounts/manage create');
        if (res.status === 409) {
          return authError(
            req,
            409,
            'An account with this email/username already exists. Permanently delete the old or archived account first to reuse this ID.'
          );
        }
        return authError(req, 502, errText);
      }
      const rows = await res.json();
      const created = Array.isArray(rows) ? rows[0] : rows;
      if (needsVerification && created?.id) {
        const dispatch = await sendAccountVerificationOtp(cfg, {
          id: String(created.id),
          name,
          email: username,
          role,
          tournamentName,
          assignedMatch,
        });
        if (!dispatch.success) {
          await fetch(`${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(created.id)}`, {
            method: 'DELETE',
            headers: adminHeaders(cfg),
          }).catch(() => {});
          return authError(
            req,
            502,
            dispatch.error || 'Could not send verification OTP email right now. Account was not created — please try again shortly.'
          );
        }
      }
      if (created?.id) {
        await auditAccount(cfg, session, 'ACCOUNT_CREATED', String(created.id), {
          role,
          username,
          organizerId,
          requiresVerification: needsVerification,
        });
      }
      return NextResponse.json(
        {
          success: true,
          requiresVerification: needsVerification,
          data: created,
          message: needsVerification
            ? `6-digit verification OTP sent to ${username}. Account will activate once the user verifies the OTP.`
            : 'Account created.',
        },
        { headers: cors(req) }
      );
    }

    if (!id || !UUID_RE.test(id)) return authError(req, 400, 'Valid account id is required');

    // Verify ownership before any mutation for non-admin roles and capture prior state for audit.
    const existingRes = await fetch(
      `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(id)}&select=id,organizer_id,role,status,username&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!existingRes.ok) return authError(req, 502, await readSupabaseError(existingRes, 'accounts/manage ownership'));
    const existingRows = await existingRes.json();
    const existing = Array.isArray(existingRows) ? existingRows[0] : null;
    if (!existing) return authError(req, 404, 'Account not found');
    if (session.role !== 'admin' && (existing.organizer_id !== session.sub || existing.role !== 'scorer')) {
      return authError(req, 403, 'You can only manage scorers you created');
    }

    if (action === 'status') {
      const status = String(body.status || '').trim();
      if (!['active', 'disabled', 'suspended'].includes(status)) {
        return authError(req, 400, 'Invalid account status');
      }
      if (existing.status === 'pending_verification' && status === 'active' && session.role !== 'admin') {
        return authError(req, 403, 'Account email must be verified via 6-digit OTP before activation');
      }
      const res = await fetch(
        `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(id)}`,
        { method: 'PATCH', headers, body: JSON.stringify({ status, updated_at: new Date().toISOString() }) }
      );
      if (!res.ok) return authError(req, 502, await readSupabaseError(res, 'accounts/manage status'));
      await auditAccount(cfg, session, 'ACCOUNT_STATUS_CHANGED', id, {
        previousStatus: existing.status || null,
        status,
        username: existing.username || null,
      });
      return NextResponse.json({ success: true }, { headers: cors(req) });
    }

    if (action === 'update') {
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      const auditDetails: Record<string, unknown> = {};
      if (body.name !== undefined) {
        const cleanName = String(body.name || '').trim().slice(0, 120);
        if (!cleanName) return authError(req, 400, 'Name cannot be empty');
        patch.name = cleanName;
      }
      if (body.username !== undefined) {
        if (session.role !== 'admin') {
          return authError(req, 403, 'Only administrators can change account email or username');
        }
        const cleanUsername = String(body.username || '').trim().toLowerCase().slice(0, 160);
        if (!cleanUsername || !/^[a-z0-9@._+-]+$/.test(cleanUsername)) {
          return authError(req, 400, 'Valid email or username is required');
        }
        if (cleanUsername !== String(existing.username || '').toLowerCase()) {
          patch.username = cleanUsername;
          auditDetails.previousUsername = existing.username || null;
          auditDetails.username = cleanUsername;
        }
      }
      if (body.phone !== undefined) {
        patch.phone = String(body.phone || '').trim().slice(0, 30);
      }
      if (body.role !== undefined) {
        if (session.role !== 'admin') {
          return authError(req, 403, 'Only administrators can change account roles');
        }
        const cleanRole = String(body.role || '').trim().toLowerCase();
        if (!['organizer', 'team_manager', 'scorer', 'player'].includes(cleanRole)) {
          return authError(req, 400, 'Invalid account role');
        }
        patch.role = cleanRole;
        auditDetails.previousRole = existing.role || null;
        auditDetails.role = cleanRole;
      }
      if (body.status !== undefined) {
        const cleanStatus = String(body.status || '').trim().toLowerCase();
        if (!['active', 'disabled', 'suspended'].includes(cleanStatus)) {
          return authError(req, 400, 'Invalid account status');
        }
        patch.status = cleanStatus;
        auditDetails.previousStatus = existing.status || null;
        auditDetails.status = cleanStatus;
      }
      if (body.tournamentName !== undefined) {
        patch.tournament_name = String(body.tournamentName || '').trim().slice(0, 160);
      }
      if (body.assignedMatch !== undefined) {
        patch.assigned_match = String(body.assignedMatch || '').trim().slice(0, 120);
      }
      const nextPassword = body.newPassword !== undefined ? String(body.newPassword || '') : body.password !== undefined ? String(body.password || '') : '';
      if (nextPassword) {
        if (nextPassword.length < 8) {
          return authError(req, 400, 'New password must be at least 8 characters');
        }
        patch.password = await hashPasswordSha256(nextPassword);
        auditDetails.passwordChanged = true;
      }
      const res = await fetch(
        `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(id)}&select=${SAFE_COLUMNS}`,
        { method: 'PATCH', headers, body: JSON.stringify(patch) }
      );
      if (!res.ok) {
        const errText = await readSupabaseError(res, 'accounts/manage update');
        if (res.status === 409) {
          return authError(
            req,
            409,
            'Another account already uses this email/username. Choose a different one or permanently delete the old account.'
          );
        }
        return authError(req, 502, errText);
      }
      const updatedRows = await res.json().catch(() => null);
      const updated = Array.isArray(updatedRows) ? updatedRows[0] : updatedRows;
      await auditAccount(cfg, session, 'ACCOUNT_UPDATED', id, {
        username: (patch.username as string) || existing.username || null,
        fields: Object.keys(patch).filter((k) => k !== 'updated_at' && k !== 'password'),
        ...auditDetails,
      });
      return NextResponse.json({ success: true, data: updated }, { headers: cors(req) });
    }

    if (action === 'reset_password') {
      const newPassword = String(body.newPassword || body.password || '');
      if (newPassword.length < 8) {
        return authError(req, 400, 'New password must be at least 8 characters');
      }
      const res = await fetch(
        `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            password: await hashPasswordSha256(newPassword),
            updated_at: new Date().toISOString(),
          }),
        }
      );
      if (!res.ok) return authError(req, 502, await readSupabaseError(res, 'accounts/manage reset_password'));
      await auditAccount(cfg, session, 'ACCOUNT_PASSWORD_RESET', id, {
        username: existing.username || null,
      });
      return NextResponse.json({ success: true }, { headers: cors(req) });
    }

    if (action === 'role') {
      if (session.role !== 'admin') return authError(req, 403, 'Only administrators can change account roles');
      const role = String(body.role || '').trim().toLowerCase();
      if (!['organizer', 'team_manager', 'scorer', 'player'].includes(role)) {
        return authError(req, 400, 'Invalid account role');
      }
      const res = await fetch(
        `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(id)}`,
        { method: 'PATCH', headers, body: JSON.stringify({ role, updated_at: new Date().toISOString() }) }
      );
      if (!res.ok) return authError(req, 502, await readSupabaseError(res, 'accounts/manage role'));
      await auditAccount(cfg, session, 'ACCOUNT_ROLE_CHANGED', id, {
        previousRole: existing.role || null,
        role,
        username: existing.username || null,
      });
      return NextResponse.json({ success: true }, { headers: cors(req) });
    }

    if (action === 'delete') {
      // Archive-first: retain the account row and revoke access by disabling it.
      const res = await fetch(
        `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            status: 'disabled',
            archived_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }),
        }
      );
      if (!res.ok) return authError(req, 502, await readSupabaseError(res, 'accounts/manage archive'));
      await auditAccount(cfg, session, 'ACCOUNT_ARCHIVED', id, {
        username: existing.username || null,
        previousRole: existing.role || null,
      });
      return NextResponse.json({ success: true, archived: true }, { headers: cors(req) });
    }

    if (action === 'delete_permanent') {
      // Detach scorer from assigned matches before hard-deleting so the
      // username/email ID is immediately freed and can be reused.
      await fetch(`${cfg.url}/rest/v1/matches?scorer_id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
        body: JSON.stringify({ scorer_id: null, updated_at: new Date().toISOString() }),
      }).catch(() => null);

      const delRes = await fetch(
        `${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(id)}`,
        { method: 'DELETE', headers: adminHeaders(cfg, { Prefer: 'return=minimal' }) }
      );
      if (!delRes.ok) {
        const msg = await readSupabaseError(delRes, 'accounts/manage delete_permanent');
        return authError(
          req,
          delRes.status === 409 ? 409 : 502,
          delRes.status === 409
            ? 'Cannot permanently delete this account because it is still referenced by other records. Archive it instead.'
            : msg
        );
      }
      await auditAccount(cfg, session, 'ACCOUNT_PERMANENTLY_DELETED', id, {
        username: existing.username || null,
        previousRole: existing.role || null,
      });
      return NextResponse.json({ success: true, deleted: true }, { headers: cors(req) });
    }

    return authError(req, 400, 'Unsupported account action');
  } catch (err: unknown) {
    return serverError('accounts/manage', err);
  }
}
