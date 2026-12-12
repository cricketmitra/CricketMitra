/**
 * CricketMitra – Central application base URL.
 *
 * Emails, notifications, QR codes and share links used to hardcode a single
 * deployment host, so every link pointed at a stale domain after a deploy or
 * domain change. Resolve the public base URL from the environment instead.
 *
 * Priority: NEXT_PUBLIC_APP_URL -> NEXT_PUBLIC_SITE_URL -> production fallback.
 * Safe on both server and client (NEXT_PUBLIC_* values are inlined at build).
 */
const RAW_BASE_URL =
  process.env.NEXT_PUBLIC_APP_URL ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  'https://cricketmitra.live';

export const APP_BASE_URL = RAW_BASE_URL.replace(/\/+$/, '');

/** Build an absolute URL for an app path, e.g. appUrl('/login'). */
export function appUrl(path = ''): string {
  if (!path) return APP_BASE_URL;
  return `${APP_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}
