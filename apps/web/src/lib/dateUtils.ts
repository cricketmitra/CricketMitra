const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/**
 * Formats an ISO / YYYY-MM-DD date string into `DD MMM YYYY` (Date Month Year) format.
 */
export function formatDateDMY(value?: string | null): string {
  if (!value) return 'TBD';
  const raw = String(value).trim();
  if (!raw) return 'TBD';

  // Match YYYY-MM-DD prefix to avoid timezone shifts
  const ymdMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymdMatch) {
    const year = ymdMatch[1];
    const monthIdx = parseInt(ymdMatch[2], 10) - 1;
    const day = ymdMatch[3];
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${day} ${MONTHS_SHORT[monthIdx]} ${year}`;
    }
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  const day = String(parsed.getDate()).padStart(2, '0');
  const month = MONTHS_SHORT[parsed.getMonth()];
  const year = parsed.getFullYear();
  return `${day} ${month} ${year}`;
}

export function formatDateRangeDMY(start?: string | null, end?: string | null): string {
  const s = formatDateDMY(start);
  const e = formatDateDMY(end);
  if (s === 'TBD' && e === 'TBD') return 'Dates TBD';
  if (e === 'TBD' || s === e) return s;
  return `${s} – ${e}`;
}
