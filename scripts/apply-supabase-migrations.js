const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

require('dotenv').config({ path: path.resolve(__dirname, '../.env.local') });

const dbHost = process.env.SUPABASE_DB_HOST;
if (!dbHost) {
  console.error('SUPABASE_DB_HOST is required (set it explicitly; no project host is hardcoded).');
  process.exit(1);
}
const dbPort = parseInt(process.env.SUPABASE_DB_PORT || '5432', 10);

const client = new Client({
  host: dbHost,
  port: dbPort,
  user: process.env.SUPABASE_DB_USER || 'postgres',
  password: process.env.SUPABASE_DB_PASSWORD || process.env.PGPASSWORD,
  database: process.env.SUPABASE_DB_NAME || 'postgres',
  ssl: { rejectUnauthorized: process.env.DB_SSL_INSECURE !== 'true' },
  connectionTimeoutMillis: 15000,
  query_timeout: 60000
});

async function runMigrations() {
  try {
    console.log(`Connecting to Supabase PostgreSQL at ${dbHost}:${dbPort}...`);
    await client.connect();
    console.log(' Connected to PostgreSQL successfully!\n');

    const migrationFiles = [
      'supabase/migrations/001_initial_schema.sql',
      'supabase/migrations/002_rls_policies.sql',
      'supabase/migrations/003_seed_data.sql',
      'supabase/migrations/004_cms_and_registrations.sql',
      'supabase/migrations/004_youtube_live_and_realtime.sql',
      'supabase/migrations/005_crud_policies_and_persistence.sql',
      'supabase/migrations/005_organizer_managed_accounts.sql',
      'supabase/migrations/20261205_rls_security_hardening.sql',
    ];

    for (const file of migrationFiles) {
      const fullPath = path.resolve(__dirname, '..', file);
      console.log(`Running migration: ${file}...`);
      const sql = fs.readFileSync(fullPath, 'utf8');
      
      const startTime = Date.now();
      await client.query(sql);
      const duration = ((Date.now() - startTime) / 1000).toFixed(2);
      console.log(` Completed ${file} in ${duration}s\n`);
    }

    console.log('Verifying created tables and seed data...');
    const tablesRes = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name;
    `);
    console.log(` Total public tables found: ${tablesRes.rows.length}`);
    console.log('Sample tables:', tablesRes.rows.slice(0, 15).map(r => r.table_name).join(', '));

    const tournamentsRes = await client.query('SELECT count(*) FROM tournaments;');
    const teamsRes = await client.query('SELECT count(*) FROM teams;');
    const playersRes = await client.query('SELECT count(*) FROM players;');
    const matchesRes = await client.query('SELECT count(*) FROM matches;');

    console.log(`\n Records summary:`);
    console.log(`- Tournaments: ${tournamentsRes.rows[0].count}`);
    console.log(`- Teams: ${teamsRes.rows[0].count}`);
    console.log(`- Players: ${playersRes.rows[0].count}`);
    console.log(`- Matches: ${matchesRes.rows[0].count}`);

    await client.end();
    console.log('\n ALL MIGRATIONS APPLIED SUCCESSFULLY!');
  } catch (err) {
    console.error(' Migration failed:', err);
    try { await client.end(); } catch (e) {}
    process.exit(1);
  }
}

runMigrations();
