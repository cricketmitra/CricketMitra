const SUPABASE_URL = 'https://lhecaldvnvlxaffjfcnh.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxoZWNhbGR2bnZseGFmZmpmY25oIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQyMTM2OTIsImV4cCI6MjEwOTc4OTY5Mn0.7HrLpORdFABucWnFnXY99VXDTkgO9jmxPAR9nmfZhZ4';

const headers = {
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  'Content-Type': 'application/json',
};

export async function fetchSupabaseTournaments() {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/tournaments?select=*&neq=status.draft&order=start_date.desc`,
    { headers }
  );
  if (!res.ok) return null;
  return res.json();
}

export async function fetchSupabasePlayers() {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/players?select=*&order=runs.desc`,
    { headers }
  );
  if (!res.ok) return null;
  return res.json();
}

export async function insertSupabaseRegistration(payload: {
  tournament_id: string;
  team_name: string;
  captain_name: string;
  captain_phone: string;
  city_village: string;
}) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/tournament_registrations`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'return=representation' },
      body: JSON.stringify({
        ...payload,
        status: 'pending_approval',
        payment_status: 'pay_on_ground',
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
