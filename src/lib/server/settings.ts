import 'server-only';
import { execute, isDbConfigured, query } from './db';

export interface BookingSettings {
  /** How many appointments can run at the same time (number of crews/vans). */
  bookingCapacity: number;
  /** Minimum hours between "now" and a same-day appointment. */
  minLeadHours: number;
  /** How far ahead customers can book. */
  maxDaysAhead: number;
  /** When true an appointment blocks the slots covered by its duration. */
  blockOverlapping: boolean;
}

export const DEFAULT_SETTINGS: BookingSettings = {
  bookingCapacity: 1,
  minLeadHours: 2,
  maxDaysAhead: 90,
  blockOverlapping: true,
};

const KEY_MAP: Record<keyof BookingSettings, string> = {
  bookingCapacity: 'booking_capacity',
  minLeadHours: 'min_lead_hours',
  maxDaysAhead: 'max_days_ahead',
  blockOverlapping: 'block_overlapping',
};

export async function getSettings(): Promise<BookingSettings> {
  if (!isDbConfigured()) return { ...DEFAULT_SETTINGS };
  try {
    const rows = await query<{ setting_key: string; setting_value: string | null }>('SELECT setting_key, setting_value FROM settings');
    const map = new Map(rows.map((r) => [r.setting_key, r.setting_value ?? '']));
    const num = (key: string, fallback: number) => {
      const n = Number(map.get(key));
      return Number.isFinite(n) && map.has(key) ? n : fallback;
    };
    return {
      bookingCapacity: Math.max(1, num(KEY_MAP.bookingCapacity, DEFAULT_SETTINGS.bookingCapacity)),
      minLeadHours: Math.max(0, num(KEY_MAP.minLeadHours, DEFAULT_SETTINGS.minLeadHours)),
      maxDaysAhead: Math.max(1, num(KEY_MAP.maxDaysAhead, DEFAULT_SETTINGS.maxDaysAhead)),
      blockOverlapping: map.has(KEY_MAP.blockOverlapping)
        ? map.get(KEY_MAP.blockOverlapping) === 'true'
        : DEFAULT_SETTINGS.blockOverlapping,
    };
  } catch (err) {
    console.error('[settings] Using defaults:', (err as Error).message);
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(values: BookingSettings): Promise<void> {
  for (const [key, column] of Object.entries(KEY_MAP) as [keyof BookingSettings, string][]) {
    await execute(
      'INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)',
      [column, String(values[key])],
    );
  }
}
