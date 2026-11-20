/**
 * Scheduling helpers shared by the booking modal (client) and the API (server).
 * All business times are in America/Los_Angeles.
 */
export const BUSINESS_TIME_ZONE = 'America/Los_Angeles';

/** Bookable start times, 24h "HH:MM". */
export const TIME_SLOTS = [
  '08:00', '09:00', '10:00', '11:00',
  '12:00', '13:00', '14:00', '15:00', '16:00', '17:00',
  '18:00', '19:00', '20:00', '21:00', '22:00',
] as const;

export const SLOT_GROUPS: { label: string; slots: string[] }[] = [
  { label: 'Morning', slots: ['08:00', '09:00', '10:00', '11:00'] },
  { label: 'Afternoon', slots: ['12:00', '13:00', '14:00', '15:00', '16:00', '17:00'] },
  { label: 'Evening', slots: ['18:00', '19:00', '20:00', '21:00', '22:00'] },
];

export function isValidSlot(time: string): boolean {
  return (TIME_SLOTS as readonly string[]).includes(time);
}

/** "13:00" -> "01:00 PM" */
export function formatSlot(time: string): string {
  const [hStr, mStr = '00'] = time.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${mStr.slice(0, 2)} ${suffix}`;
}

/** "01:00 PM" -> "13:00" (accepts already-24h strings too). */
export function parseSlot(label: string): string | null {
  const trimmed = label.trim().toUpperCase();
  const m24 = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(trimmed);
  if (m24) return `${m24[1].padStart(2, '0')}:${m24[2]}`;
  const m12 = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/.exec(trimmed);
  if (!m12) return null;
  let h = Number(m12[1]) % 12;
  if (m12[3] === 'PM') h += 12;
  return `${String(h).padStart(2, '0')}:${m12[2]}`;
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + (m || 0);
}

/** Local calendar date of a Date object as YYYY-MM-DD (no UTC shift). */
export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Current date/time in the business time zone. */
export function businessNow(now: Date = new Date()): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
  };
}

export function addDays(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** "2026-11-20" -> "Friday, November 20, 2026" */
export function formatDateLong(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDateShort(dateKey: string, locale = 'en-US'): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  return `${m}m`;
}
