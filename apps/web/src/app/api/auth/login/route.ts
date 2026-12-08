import { NextResponse } from 'next/server';
import { verifyPasswordHash } from '../../../../shared/validation/passwordHash';

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url, key };
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const identifier = String(body?.identifier || '').trim().toLowerCase();
    const password = String(body?.password || '').trim();

    if (!identifier || !password) {
      return NextResponse.json(
        { success: false, message: 'Please provide both Login ID and Password.' },
        { status: 400 }
      );
    }

    const cfg = getSupabaseConfig();
    if (!cfg) {
      return NextResponse.json(
        { success: false, notFound: true, message: 'Database not configured.' },
        { status: 404 }
      );
    }

    const safeId = identifier.replace(/[,()*%]/g, '');
    if (!safeId) {
      return NextResponse.json(
        { success: false, message: 'Invalid Login ID format.' },
        { status: 400 }
      );
    }

    const headers = {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
    };

    // 1. Check organizer_managed_accounts on server (never return password hash to client)
    const managedRes = await fetch(
      `${cfg.url}/rest/v1/organizer_managed_accounts?or=(username.ilike.${encodeURIComponent(
        safeId
      )},phone.ilike.*${encodeURIComponent(safeId)}*)&select=id,organizer_name,tournament_name,role,name,username,password,phone,assigned_match,status,avatar_url&limit=1`,
      { headers, cache: 'no-store' }
    );

    if (managedRes.ok) {
      const rows = await managedRes.json();
      const acc = Array.isArray(rows) ? rows[0] : null;
      if (acc) {
        if (acc.status === 'suspended' || acc.status === 'disabled') {
          return NextResponse.json(
            { success: false, message: 'This account is currently disabled.' },
            { status: 403 }
          );
        }
        const passOk = await verifyPasswordHash(password, acc.password || '');
        if (!passOk) {
          return NextResponse.json(
            { success: false, message: 'Invalid credentials. Please check your Login ID and Password.' },
            { status: 401 }
          );
        }
        return NextResponse.json({
          success: true,
          user: {
            id: acc.id,
            username: acc.username,
            name: acc.name,
            role: acc.role,
            phone: acc.phone || '',
            email: acc.username?.includes('@') ? acc.username : undefined,
            tournament_name: acc.tournament_name || '',
            assigned_match: acc.assigned_match || '',
            avatar_url: acc.avatar_url || undefined,
          },
        });
      }
    }

    // 2. Check users table on server
    const usersRes = await fetch(
      `${cfg.url}/rest/v1/users?or=(email.ilike.${encodeURIComponent(
        safeId
      )},phone.ilike.*${encodeURIComponent(safeId)}*)&select=id,name,email,phone,role,password_hash&limit=1`,
      { headers, cache: 'no-store' }
    );

    if (usersRes.ok) {
      const userRows = await usersRes.json();
      const u = Array.isArray(userRows) ? userRows[0] : null;
      if (u && u.password_hash) {
        const passOk = await verifyPasswordHash(password, u.password_hash);
        if (!passOk) {
          return NextResponse.json(
            { success: false, message: 'Invalid credentials. Please check your Login ID and Password.' },
            { status: 401 }
          );
        }
        return NextResponse.json({
          success: true,
          user: {
            id: u.id,
            username: u.email || u.phone || safeId,
            name: u.name || safeId,
            role: u.role || 'player',
            phone: u.phone || '',
            email: u.email || undefined,
            tournament_name: '',
            assigned_match: '',
          },
        });
      }
    }

    return NextResponse.json(
      { success: false, notFound: true, message: 'Invalid credentials. Please check your Login ID and Password.' },
      { status: 401 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || 'Authentication error.' },
      { status: 500 }
    );
  }
}
