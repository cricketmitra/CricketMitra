#!/usr/bin/env node
/**
 * CricketMitra Supabase JSON/CSV Backup Helper
 *
 * Exports core tournament tables to a timestamped folder under ./backups/
 * using SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from the environment.
 *
 * Usage:
 *   SUPABASE_URL="https://xxxx.supabase.co" \
 *   SUPABASE_SERVICE_ROLE_KEY="your-service-role-key" \
 *   node scripts/export-supabase-backup.js
 */

const fs = require('fs');
const path = require('path');

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const TABLES = [
  'tournaments',
  'teams',
  'players',
  'tournament_registrations',
  'tournament_teams',
  'matches',
  'match_score_snapshots',
  'ball_events',
  'accounts',
];

function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const str = typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return '';
  const headers = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const lines = [
    headers.map(csvEscape).join(','),
    ...rows.map((row) => headers.map((h) => csvEscape(row[h])).join(',')),
  ];
  return lines.join('\n') + '\n';
}

async function fetchTable(table) {
  const url = `${SUPABASE_URL}/rest/v1/${table}?select=*&limit=50000`;
  const res = await fetch(url, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${table}: ${await res.text()}`);
  }
  return res.json();
}

async function main() {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.error('Error: Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your environment before running.');
    process.exit(1);
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outDir = path.join(process.cwd(), 'backups', `supabase-${stamp}`);
  fs.mkdirSync(outDir, { recursive: true });

  console.log(`Exporting CricketMitra backup to ${outDir} ...`);
  for (const table of TABLES) {
    try {
      const rows = await fetchTable(table);
      fs.writeFileSync(path.join(outDir, `${table}.json`), JSON.stringify(rows, null, 2), 'utf8');
      if (Array.isArray(rows) && rows.length > 0) {
        fs.writeFileSync(path.join(outDir, `${table}.csv`), toCsv(rows), 'utf8');
      }
      console.log(`  ✓ ${table}: ${Array.isArray(rows) ? rows.length : 0} rows`);
    } catch (err) {
      console.warn(`  ! ${table}: skipped (${err.message})`);
    }
  }
  console.log('Backup complete. Store this folder securely (do not commit backups/ to git).');
}

main();
