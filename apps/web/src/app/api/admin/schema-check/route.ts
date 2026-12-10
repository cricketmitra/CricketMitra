import { NextResponse } from 'next/server';

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    return NextResponse.json({ success: false, error: 'Supabase not configured' }, { status: 500 });
  }

  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
  };

  const requiredTables = [
    'tournaments',
    'teams',
    'players',
    'matches',
    'match_score_snapshots',
    'tournament_registrations',
    'organizer_managed_accounts',
    'platform_settings',
    'audit_logs',
  ];

  const tableResults = await Promise.all(
    requiredTables.map(async (table) => {
      try {
        const res = await fetch(`${url}/rest/v1/${table}?select=id&limit=1`, { headers, cache: 'no-store' });
        return { table, ok: res.ok, status: res.status };
      } catch {
        return { table, ok: false, status: 0 };
      }
    })
  );

  const optionalColumns = [
    { table: 'organizer_managed_accounts', column: 'avatar_url', migration: '20261206_accounts_avatar_url.sql' },
    { table: 'players', column: 'phone', migration: '20261206_players_phone_column.sql' },
  ];

  const columnResults = await Promise.all(
    optionalColumns.map(async (item) => {
      try {
        const res = await fetch(`${url}/rest/v1/${item.table}?select=${item.column}&limit=1`, {
          headers,
          cache: 'no-store',
        });
        return { ...item, ok: res.ok, status: res.status };
      } catch {
        return { ...item, ok: false, status: 0 };
      }
    })
  );

  const missingTables = tableResults.filter((r) => !r.ok).map((r) => r.table);
  const missingOptionalColumns = columnResults.filter((r) => !r.ok);

  return NextResponse.json({
    success: missingTables.length === 0,
    missingTables,
    missingOptionalColumns,
    tablesChecked: tableResults.length,
    columnsChecked: columnResults.length,
  });
}
