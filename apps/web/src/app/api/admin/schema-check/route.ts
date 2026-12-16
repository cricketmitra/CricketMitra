import { NextResponse } from 'next/server';
import { adminHeaders, getSupabaseAdminConfig, isAdminOrServerSecretVerified } from '@/lib/apiAuth';

const REQUIRED_TABLES = [
  'tournaments',
  'matches',
  'teams',
  'players',
  'match_score_snapshots',
  'match_ball_events',
  'match_innings',
  'match_squads',
  'tournament_registrations',
  'tournament_teams',
  'team_players',
  'tournament_rules',
  'venues',
  'localities',
  'districts',
  'blocks',
  'platform_settings',
  'feature_flags',
  'organizer_managed_accounts',
  'organizer_profiles',
  'organizer_verifications',
  'organizer_whatsapp_connections',
  'player_match_stats',
  'player_team_history',
  'team_tournament_stats',
  'profiles',
  'user_roles',
  'user_preferences',
  'user_devices',
  'verified_contacts',
  'audit_logs',
  'content_reports',
  'match_officials',
  'email_preferences',
  'email_message_logs',
  'notification_subscriptions',
  'notification_jobs',
  'notification_events',
  'notification_delivery_logs',
  'whatsapp_opt_ins',
  'whatsapp_opt_outs',
  'whatsapp_message_logs',
  'whatsapp_session_metadata',
];

export async function GET(req: Request) {
  if (!(await isAdminOrServerSecretVerified(req))) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  const cfg = getSupabaseAdminConfig();
  if (!cfg) {
    return NextResponse.json({ success: false, error: 'Supabase service role not configured' }, { status: 500 });
  }
  const url = cfg.url;
  const headers = adminHeaders(cfg);

  const tableResults = await Promise.all(
    REQUIRED_TABLES.map(async (table) => {
      try {
        const res = await fetch(`${url}/rest/v1/${table}?select=*&limit=0`, { headers, cache: 'no-store' });
        return { table, ok: res.ok, status: res.status };
      } catch {
        return { table, ok: false, status: 0 };
      }
    })
  );

  const optionalColumns = [
    { table: 'organizer_managed_accounts', column: 'avatar_url', migration: '20261206_accounts_avatar_url.sql' },
    { table: 'players', column: 'phone', migration: '20261206_players_phone_column.sql' },
    { table: 'players', column: 'jersey_number', migration: 'optional player jersey number' },
    { table: 'players', column: 'profile_photo_url', migration: 'initial players schema' },
    { table: 'teams', column: 'logo_url', migration: 'optional team crest' },
    { table: 'matches', column: 'scorer_name', migration: 'optional scorer assignment' },
    { table: 'tournaments', column: 'prize_details', migration: 'initial tournaments schema' },
  ];

  const columnResults = await Promise.all(
    optionalColumns.map(async (item) => {
      try {
        const res = await fetch(`${url}/rest/v1/${item.table}?select=${item.column}&limit=0`, {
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
    tables: tableResults,
    columns: columnResults,
    tablesChecked: tableResults.length,
    columnsChecked: columnResults.length,
  });
}
