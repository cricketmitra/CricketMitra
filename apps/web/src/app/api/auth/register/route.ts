import { NextResponse } from 'next/server';
import { hashPasswordSha256 } from '@cricketmitra/shared';
import { createServerSession, SESSION_COOKIE_NAME, sessionCookieOptions } from '../../../../lib/serverSession';
import { adminHeaders, getSupabaseAdminConfig, readSupabaseError, serverError } from '../../../../lib/apiAuth';
import { sendAccountVerificationEmail } from '../../../../lib/emailVerification';

const recent = new Map<string, number[]>();

function rateLimitOk(ip: string): boolean {
  const now = Date.now();
  const list = (recent.get(ip) || []).filter((t) => now - t < 15 * 60 * 1000);
  if (list.length >= 10) {
    recent.set(ip, list);
    return false;
  }
  list.push(now);
  recent.set(ip, list);
  if (recent.size > 5000) recent.clear();
  return true;
}

export async function POST(req: Request) {
  try {
    const ip = (req.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
    if (!rateLimitOk(ip)) {
      return NextResponse.json({ success: false, error: 'Too many registration attempts. Please try later.' }, { status: 429 });
    }
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, error: 'Invalid JSON body' }, { status: 400 });
    }
    const name = String(body.name || '').trim().slice(0, 120);
    const email = String(body.email || '').trim().toLowerCase().slice(0, 160);
    const digits = String(body.phone || '').replace(/\D/g, '');
    const password = String(body.password || '');
    const roleChoice = String(body.roleChoice || '').trim().toLowerCase();

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || digits.length < 10 || password.length < 8) {
      return NextResponse.json(
        { success: false, error: 'Fill valid Name, Email, 10-digit Mobile & 8+ character Password.' },
        { status: 400 }
      );
    }
    if (!['organizer', 'team_manager', 'both'].includes(roleChoice)) {
      return NextResponse.json({ success: false, error: 'Invalid registration role.' }, { status: 400 });
    }
    const dbRole = roleChoice === 'both' ? 'organizer' : roleChoice;
    const needsVerification = dbRole === 'organizer';
    const phone = String(body.phone || '').trim().slice(0, 30);

    const cfg = getSupabaseAdminConfig();
    if (!cfg) return NextResponse.json({ success: false, error: 'Registration service unavailable.' }, { status: 503 });
    const headers = adminHeaders(cfg, { 'Content-Type': 'application/json', Prefer: 'return=representation' });

    const existingRes = await fetch(
      `${cfg.url}/rest/v1/organizer_managed_accounts?or=(username.ilike.${encodeURIComponent(email)},phone.ilike.*${encodeURIComponent(
        digits.slice(-10)
      )}*)&select=id,role,status&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!existingRes.ok) {
      return NextResponse.json(
        { success: false, error: await readSupabaseError(existingRes, 'auth/register duplicate check') },
        { status: 502 }
      );
    }
    const existing = await existingRes.json();
    if (Array.isArray(existing) && existing.length > 0) {
      return NextResponse.json({ success: false, error: 'An account with this email or mobile already exists.' }, { status: 409 });
    }

    const insertRes = await fetch(
      `${cfg.url}/rest/v1/organizer_managed_accounts?select=id,role,name,username,phone,tournament_name,assigned_match,avatar_url,status`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          role: dbRole,
          name,
          username: email,
          password: await hashPasswordSha256(password),
          phone,
          organizer_name: name,
          tournament_name: '',
          assigned_match: roleChoice === 'both' ? 'Dual Role (Organizer + Captain)' : 'Official',
          status: needsVerification ? 'pending_verification' : 'active',
        }),
      }
    );
    if (!insertRes.ok) {
      const status = insertRes.status === 409 ? 409 : 502;
      return NextResponse.json({ success: false, error: await readSupabaseError(insertRes, 'auth/register create') }, { status });
    }
    const rows = await insertRes.json();
    const row = Array.isArray(rows) ? rows[0] : rows;
    if (!row) return NextResponse.json({ success: false, error: 'Registration failed.' }, { status: 502 });

    if (needsVerification) {
      const dispatch = await sendAccountVerificationEmail({
        id: String(row.id),
        name,
        email,
        role: dbRole,
      });
      if (!dispatch.success) {
        // Fail closed: remove unverified pending row if email could not be sent
        await fetch(`${cfg.url}/rest/v1/organizer_managed_accounts?id=eq.${encodeURIComponent(row.id)}`, {
          method: 'DELETE',
          headers: adminHeaders(cfg),
        }).catch(() => {});
        return NextResponse.json(
          { success: false, error: 'Could not send verification email right now. Please try again shortly.' },
          { status: 502 }
        );
      }
      return NextResponse.json({
        success: true,
        requiresVerification: true,
        email,
        message: `Verification link sent to ${email}. Please click the link in your email to activate your Organizer account before signing in.`,
      });
    }

    const sessionToken = createServerSession({ id: row.id, username: row.username, role: dbRole });
    const response = NextResponse.json({
      success: true,
      sessionToken,
      user: {
        id: row.id,
        username: row.username,
        loginId: row.username,
        name: row.name,
        phone: row.phone || phone,
        role: dbRole,
        tournamentName: row.tournament_name || '',
        assignedMatch: row.assigned_match || '',
        avatarUrl: row.avatar_url || null,
        hasDualRole: roleChoice === 'both',
      },
    });
    response.cookies.set(SESSION_COOKIE_NAME, sessionToken, sessionCookieOptions());
    return response;
  } catch (err: unknown) {
    return serverError('auth/register', err);
  }
}
