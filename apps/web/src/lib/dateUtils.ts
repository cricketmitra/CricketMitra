export const IST_TIMEZONE = 'Asia/Kolkata';

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function getIstParts(date: Date): {
  day: string;
  month: string;
  year: string;
  hour24: number;
  minute: string;
} {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const pick = (type: string) => parts.find((p) => p.type === type)?.value || '';
  const monthIdx = Math.max(0, Math.min(11, parseInt(pick('month'), 10) - 1));
  const rawHour = parseInt(pick('hour'), 10);
  return {
    day: pick('day').padStart(2, '0'),
    month: MONTHS_SHORT[monthIdx],
    year: pick('year'),
    hour24: Number.isFinite(rawHour) ? rawHour % 24 : 0,
    minute: pick('minute').padStart(2, '0'),
  };
}

/** Returns today's date in YYYY-MM-DD format in Asia/Kolkata (IST). */
export function getTodayIstYMD(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: IST_TIMEZONE }).format(new Date());
}

/**
 * Formats an ISO / YYYY-MM-DD date string into `DD MMM YYYY` in Asia/Kolkata (IST).
 */
export function formatDateDMY(value?: string | null): string {
  if (!value) return 'TBD';
  const raw = String(value).trim();
  if (!raw) return 'TBD';

  // Pure date string YYYY-MM-DD (no time component) — keep exact calendar date.
  const dateOnlyMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    const year = dateOnlyMatch[1];
    const monthIdx = parseInt(dateOnlyMatch[2], 10) - 1;
    const day = dateOnlyMatch[3];
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${day} ${MONTHS_SHORT[monthIdx]} ${year}`;
    }
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  const ist = getIstParts(parsed);
  return `${ist.day} ${ist.month} ${ist.year}`;
}

export function formatDateRangeDMY(start?: string | null, end?: string | null): string {
  const s = formatDateDMY(start);
  const e = formatDateDMY(end);
  if (s === 'TBD' && e === 'TBD') return 'Dates TBD';
  if (e === 'TBD' || s === e) return s;
  return `${s} – ${e}`;
}

/**
 * Formats an ISO / Date value into `DD MMM YYYY, h:mm AM/PM IST` in Asia/Kolkata timezone.
 */
export function formatDateTimeDMY(value?: string | Date | null): string {
  if (!value) return 'TBD';
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) return formatDateDMY(String(value));
  const ist = getIstParts(parsed);
  const ampm = ist.hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = ist.hour24 % 12 || 12;
  return `${ist.day} ${ist.month} ${ist.year}, ${hour12}:${ist.minute} ${ampm} IST`;
}
