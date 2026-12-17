/**
 * Central configuration for public site URLs and contact addresses.
 * Values can be overridden per deployment; the fallbacks are the product's
 * long-standing public website/support defaults (never secrets).
 */
export function getSiteUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || 'https://cricketmitra.vercel.app').split(',')[0];
  return raw.trim().replace(/\/+$/, '') || 'https://cricketmitra.vercel.app';
}

export function getSupportEmail(): string {
  return (
    process.env.FROM_EMAIL ||
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL ||
    'cricketmitraofficial@gmail.com'
  ).trim();
}

export function getAdminNotificationEmail(): string {
  return (process.env.ADMIN_NOTIFICATION_EMAIL || process.env.FROM_EMAIL || getSupportEmail()).trim();
}
