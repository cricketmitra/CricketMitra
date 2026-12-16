/**
 * CricketMitra - Server-backed Player Registry & Duplicate Prevention.
 * Player search and creation go through authenticated/server APIs; no
 * localStorage registry or direct anon table writes are used.
 */

import { Player } from '@cricketmitra/shared';

export function normalizePhone(phone?: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export async function searchPlayersInRegistry(query: string): Promise<Player[]> {
  try {
    const res = await fetch(`/api/players/search?q=${encodeURIComponent(query.trim())}`, {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || json?.success === false || !Array.isArray(json?.data)) return [];
    return json.data as Player[];
  } catch {
    return [];
  }
}

export function findDuplicatePlayer(
  name: string,
  _phone?: string,
  city?: string,
  candidates: Player[] = []
): Player | null {
  const cleanName = name.trim().toLowerCase();
  const cleanCity = (city || '').trim().toLowerCase();
  for (const p of candidates) {
    if (!cleanName || p.full_name.trim().toLowerCase() !== cleanName) continue;
    if (!cleanCity || p.city.trim().toLowerCase() === cleanCity) return p;
  }
  return null;
}

export async function getOrCreatePlayer(input: {
  fullName: string;
  phone?: string;
  city: string;
  playingRole: Player['playing_role'];
  battingStyle?: Player['batting_style'];
  bowlingStyle?: Player['bowling_style'];
  teamName?: string;
  venueName?: string;
}): Promise<{ player: Player; isExisting: boolean; message: string }> {
  const candidates = await searchPlayersInRegistry(input.fullName);
  const existing = findDuplicatePlayer(input.fullName, input.phone, input.city, candidates);
  if (existing) {
    return {
      player: existing,
      isExisting: true,
      message: `Existing player profile found for ${existing.full_name} (${existing.city}).`,
    };
  }

  const suffix =
    typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function'
      ? Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('')
      : '';
  const slugBase = `${input.fullName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${input.city
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')}`;
  const slug = `${slugBase}-${suffix || Date.now().toString(36)}`.slice(0, 120);

  try {
    const res = await fetch('/api/entities/manage', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        entity: 'players',
        action: 'create',
        payload: {
          full_name: input.fullName.trim(),
          slug,
          city: input.city.trim(),
          playing_role: input.playingRole,
          batting_style: input.battingStyle || 'Right-hand bat',
          bowling_style: input.bowlingStyle || 'None',
        },
      }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || json?.success === false || !json?.data) {
      throw new Error(json?.error || `Player could not be created (HTTP ${res.status})`);
    }
    const player = json.data as Player;
    return {
      player,
      isExisting: false,
      message: `New player ${player.full_name} registered on the server.`,
    };
  } catch (err) {
    throw err instanceof Error ? err : new Error('Player registration failed');
  }
}
