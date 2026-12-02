import 'server-only';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import type { PoolConnection } from 'mysql2/promise';
import { execute, isDuplicateKeyError, query, queryOne, transaction } from './db';
import { getSettings, type BookingSettings } from './settings';
import { HttpError } from './http';
import {
  appointmentCancelledEmail,
  appointmentConfirmedEmail,
  companyEmail,
  companyNotificationEmail,
  confirmationRequestEmail,
  sendEmail,
  type EmailAppointment,
} from './email';
import { deleteCalendarEvent, isCalendarConfigured, upsertCalendarEvent } from './google-calendar';
import type { AppointmentStatus } from './validation';
import { SITE_URL } from '@/lib/site';
import { TIME_SLOTS, addDays, businessNow, isValidSlot, timeToMinutes } from '@/lib/schedule';

export const TOKEN_TTL_HOURS = 72;

export interface AppointmentRow {
  id: number;
  code: string;
  customer_id: number | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string | null;
  package_id: number | null;
  vehicle_size_id: number | null;
  package_name: string;
  vehicle_size_name: string;
  duration_minutes: number;
  appointment_date: string;
  start_time: string; // HH:MM:SS
  address: string;
  notes: string | null;
  water_access: string | null;
  power_access: string | null;
  base_price: number;
  addons_total: number;
  total: number;
  status: AppointmentStatus;
  source: string;
  email_verified_at: string | null;
  confirmation_expires_at: string | null;
  confirmation_sent_at: string | null;
  google_event_id: string | null;
  calendar_synced_at: string | null;
  calendar_error: string | null;
  admin_notes: string | null;
  cancelled_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AppointmentAddonRow {
  id: number;
  appointment_id: number;
  addon_id: number | null;
  name: string;
  price: number;
}

export type AppointmentWithAddons = AppointmentRow & { addons: AppointmentAddonRow[] };

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function newToken() {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashToken(token) };
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return `ESM-${code}`;
}

function utcSqlDate(offsetMs = 0): string {
  return new Date(Date.now() + offsetMs).toISOString().slice(0, 19).replace('T', ' ');
}

export function adminAppointmentUrl(id: number) {
  return `${SITE_URL}/admin/appointments/${id}`;
}

export function confirmUrl(token: string) {
  return `${SITE_URL}/booking/confirm?token=${encodeURIComponent(token)}`;
}

export function toEmailAppointment(a: AppointmentWithAddons): EmailAppointment {
  return {
    code: a.code,
    customerName: a.customer_name,
    customerEmail: a.customer_email,
    customerPhone: a.customer_phone,
    packageName: a.package_name,
    vehicleSizeName: a.vehicle_size_name,
    durationMinutes: a.duration_minutes,
    date: a.appointment_date,
    time: a.start_time.slice(0, 5),
    address: a.address,
    notes: a.notes,
    waterAccess: a.water_access,
    powerAccess: a.power_access,
    addons: a.addons.map((x) => ({ name: x.name, price: Number(x.price) })),
    basePrice: Number(a.base_price),
    total: Number(a.total),
    status: a.status,
  };
}

/** SQL condition: appointments that hold a slot in the schedule. */
const ACTIVE_CONDITION = `(status IN ('confirmed','completed') OR (status = 'pending' AND (confirmation_expires_at IS NULL OR confirmation_expires_at > UTC_TIMESTAMP())))`;

// ---------------------------------------------------------------------------
// Availability
// ---------------------------------------------------------------------------

export interface SlotAvailability {
  time: string;
  available: boolean;
  reason?: 'past' | 'full' | 'lead_time';
}

interface BusyInterval {
  id: number;
  start: number;
  end: number;
}

async function busyIntervals(date: string, conn?: PoolConnection, excludeId?: number, lock = false): Promise<BusyInterval[]> {
  const rows = await query<{ id: number; start_time: string; duration_minutes: number }>(
    `SELECT id, start_time, duration_minutes FROM appointments
     WHERE appointment_date = ? AND ${ACTIVE_CONDITION} ${excludeId ? 'AND id <> ?' : ''}
     ${lock ? 'FOR UPDATE' : ''}`,
    excludeId ? [date, excludeId] : [date],
    conn,
  );
  return rows.map((r) => {
    const start = timeToMinutes(r.start_time);
    return { id: r.id, start, end: start + Math.max(15, r.duration_minutes) };
  });
}

function overlaps(busy: BusyInterval[], start: number, duration: number, settings: BookingSettings): number {
  if (!settings.blockOverlapping) {
    return busy.filter((b) => b.start === start).length;
  }
  const end = start + Math.max(15, duration);
  return busy.filter((b) => b.start < end && start < b.end).length;
}

/** Validates the date window rules. Returns an error message or null. */
export function dateRuleError(date: string, settings: BookingSettings): string | null {
  const now = businessNow();
  if (date < now.date) return 'That date is in the past. Please choose another day.';
  if (date > addDays(now.date, settings.maxDaysAhead)) {
    return `Bookings are available up to ${settings.maxDaysAhead} days in advance.`;
  }
  return null;
}

function slotRuleReason(date: string, time: string, settings: BookingSettings): SlotAvailability['reason'] | undefined {
  const now = businessNow();
  if (date !== now.date) return undefined;
  const slotMinutes = timeToMinutes(time);
  if (slotMinutes <= now.minutes) return 'past';
  if (slotMinutes < now.minutes + settings.minLeadHours * 60) return 'lead_time';
  return undefined;
}

export async function getAvailability(date: string, durationMinutes: number, excludeId?: number) {
  const settings = await getSettings();
  const closedReason = dateRuleError(date, settings);
  if (closedReason) {
    return { date, closed: closedReason, slots: TIME_SLOTS.map((time) => ({ time, available: false, reason: 'past' as const })) };
  }
  const busy = await busyIntervals(date, undefined, excludeId);
  const slots: SlotAvailability[] = TIME_SLOTS.map((time) => {
    const ruleReason = slotRuleReason(date, time, settings);
    if (ruleReason) return { time, available: false, reason: ruleReason };
    const used = overlaps(busy, timeToMinutes(time), durationMinutes, settings);
    return used >= settings.bookingCapacity ? { time, available: false, reason: 'full' } : { time, available: true };
  });
  return { date, closed: null, slots };
}

/** Availability for several consecutive days with a single query (fast booking date strip). */
export async function getAvailabilityRange(from: string, days: number, durationMinutes: number) {
  const settings = await getSettings();
  const to = addDays(from, Math.max(0, days - 1));
  const rows = await query<{ appointment_date: string; start_time: string; duration_minutes: number }>(
    `SELECT appointment_date, start_time, duration_minutes FROM appointments
     WHERE appointment_date BETWEEN ? AND ? AND ${ACTIVE_CONDITION}`,
    [from, to],
  );
  const byDate = new Map<string, BusyInterval[]>();
  rows.forEach((r, i) => {
    const start = timeToMinutes(r.start_time);
    const list = byDate.get(r.appointment_date) ?? [];
    list.push({ id: i, start, end: start + Math.max(15, r.duration_minutes) });
    byDate.set(r.appointment_date, list);
  });

  const result: { date: string; closed: string | null; slots: string[] }[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(from, i);
    const closed = dateRuleError(date, settings);
    if (closed) {
      result.push({ date, closed, slots: [] });
      continue;
    }
    const busy = byDate.get(date) ?? [];
    const slots = TIME_SLOTS.filter(
      (time) => !slotRuleReason(date, time, settings) && overlaps(busy, timeToMinutes(time), durationMinutes, settings) < settings.bookingCapacity,
    );
    result.push({ date, closed: null, slots });
  }
  return result;
}

// ---------------------------------------------------------------------------
// Pricing
// ---------------------------------------------------------------------------

interface PricedSelection {
  packageId: number;
  packageName: string;
  durationMinutes: number;
  vehicleSizeId: number;
  vehicleSizeName: string;
  basePrice: number;
  addons: { id: number; name: string; price: number }[];
  addonsTotal: number;
  total: number;
}

/** Recomputes price from the database (never trust the client's total). */
export async function priceSelection(
  ref: { packageId?: number; packageSlug?: string; vehicleSizeId?: number; vehicleSizeSlug?: string; addonIds?: number[]; addonSlugs?: string[] },
  opts: { activeOnly: boolean; conn?: PoolConnection },
): Promise<PricedSelection> {
  const activeSql = opts.activeOnly ? ' AND active = 1' : '';
  const pkg = ref.packageId
    ? await queryOne<{ id: number; name: string; duration_minutes: number }>(`SELECT id, name, duration_minutes FROM packages WHERE id = ?${activeSql}`, [ref.packageId], opts.conn)
    : await queryOne<{ id: number; name: string; duration_minutes: number }>(`SELECT id, name, duration_minutes FROM packages WHERE slug = ?${activeSql}`, [ref.packageSlug ?? ''], opts.conn);
  if (!pkg) throw new HttpError(400, 'The selected package is not available.');

  const size = ref.vehicleSizeId
    ? await queryOne<{ id: number; name: string }>(`SELECT id, name FROM vehicle_sizes WHERE id = ?${activeSql}`, [ref.vehicleSizeId], opts.conn)
    : await queryOne<{ id: number; name: string }>(`SELECT id, name FROM vehicle_sizes WHERE slug = ?${activeSql}`, [ref.vehicleSizeSlug ?? ''], opts.conn);
  if (!size) throw new HttpError(400, 'The selected vehicle size is not available.');

  const price = await queryOne<{ price: number }>(
    'SELECT price FROM package_prices WHERE package_id = ? AND vehicle_size_id = ?',
    [pkg.id, size.id],
    opts.conn,
  );
  if (!price) throw new HttpError(400, `"${pkg.name}" is not offered for "${size.name}".`);

  let addons: { id: number; name: string; price: number }[] = [];
  const ids = [...new Set(ref.addonIds ?? [])];
  const slugs = [...new Set(ref.addonSlugs ?? [])];
  if (ids.length || slugs.length) {
    const column = ids.length ? 'id' : 'slug';
    const values = ids.length ? ids : slugs;
    addons = await query<{ id: number; name: string; price: number }>(
      `SELECT id, name, price FROM addons WHERE ${column} IN (${values.map(() => '?').join(',')})${activeSql} ORDER BY sort_order, id`,
      values,
      opts.conn,
    );
    if (addons.length !== values.length) throw new HttpError(400, 'One of the selected add-ons is no longer available.');
  }

  const basePrice = Number(price.price);
  const addonsTotal = addons.reduce((sum, a) => sum + Number(a.price), 0);
  return {
    packageId: pkg.id,
    packageName: pkg.name,
    durationMinutes: pkg.duration_minutes,
    vehicleSizeId: size.id,
    vehicleSizeName: size.name,
    basePrice,
    addons: addons.map((a) => ({ ...a, price: Number(a.price) })),
    addonsTotal,
    total: Math.round((basePrice + addonsTotal) * 100) / 100,
  };
}

// ---------------------------------------------------------------------------
// Create
// ---------------------------------------------------------------------------

export interface CreateAppointmentInput {
  customerId?: number | null;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  notes: string;
  adminNotes?: string;
  selection: Parameters<typeof priceSelection>[0];
  date: string;
  time: string;
  waterAccess: string;
  powerAccess: string;
  status: 'pending' | 'confirmed';
  source: 'website' | 'admin';
  totalOverride?: number | null;
  ignoreCapacity?: boolean;
  /** enforce the public booking rules (dates in the past, lead time, active items) */
  enforcePublicRules: boolean;
}

async function findOrCreateCustomer(conn: PoolConnection, input: CreateAppointmentInput): Promise<number> {
  if (input.customerId) {
    const existing = await queryOne<{ id: number }>('SELECT id FROM customers WHERE id = ?', [input.customerId], conn);
    if (existing) return existing.id;
  }
  // Same email may book again: we re-use the latest record and refresh contact data.
  const existing = await queryOne<{ id: number }>(
    'SELECT id FROM customers WHERE email = ? ORDER BY id DESC LIMIT 1 FOR UPDATE',
    [input.email],
    conn,
  );
  if (existing) {
    await execute(
      `UPDATE customers SET first_name = ?, last_name = ?, phone = COALESCE(NULLIF(?, ''), phone), address = COALESCE(NULLIF(?, ''), address) WHERE id = ?`,
      [input.firstName, input.lastName, input.phone, input.address, existing.id],
      conn,
    );
    return existing.id;
  }
  const res = await execute(
    'INSERT INTO customers (first_name, last_name, email, phone, address) VALUES (?, ?, ?, ?, ?)',
    [input.firstName, input.lastName, input.email, input.phone || null, input.address || null],
    conn,
  );
  return res.insertId;
}

export async function createAppointment(input: CreateAppointmentInput): Promise<{ appointment: AppointmentWithAddons; token: string | null }> {
  if (!isValidSlot(input.time) && input.enforcePublicRules) throw new HttpError(400, 'Please choose a valid arrival window.');
  const settings = await getSettings();

  if (input.enforcePublicRules) {
    const dateError = dateRuleError(input.date, settings);
    if (dateError) throw new HttpError(400, dateError);
    const reason = slotRuleReason(input.date, input.time, settings);
    if (reason) {
      throw new HttpError(
        400,
        reason === 'past'
          ? 'That arrival window has already passed. Please choose a later time.'
          : `Same-day bookings need at least ${settings.minLeadHours} hour(s) notice. Please choose a later time.`,
      );
    }
  }

  const tokenPair = input.status === 'pending' ? newToken() : null;

  const appointmentId = await transaction(async (conn) => {
    const priced = await priceSelection(input.selection, { activeOnly: input.enforcePublicRules, conn });

    if (!input.ignoreCapacity) {
      // Locks the day's rows so two simultaneous bookings can't take the same slot.
      const busy = await busyIntervals(input.date, conn, undefined, true);
      if (overlaps(busy, timeToMinutes(input.time), priced.durationMinutes, settings) >= settings.bookingCapacity) {
        throw new HttpError(
          409,
          input.source === 'admin'
            ? 'Ese horario ya está ocupado por otra cita.'
            : 'Sorry, that time was just booked. Please choose another arrival window.',
          { code: 'SLOT_TAKEN' },
        );
      }
    }

    const customerId = await findOrCreateCustomer(conn, input);
    const total = input.totalOverride ?? priced.total;
    const now = utcSqlDate();

    let insertId = 0;
    for (let attempt = 0; attempt < 5 && !insertId; attempt++) {
      try {
        const res = await execute(
          `INSERT INTO appointments
            (code, customer_id, customer_name, customer_email, customer_phone, package_id, vehicle_size_id,
             package_name, vehicle_size_name, duration_minutes, appointment_date, start_time, address, notes,
             water_access, power_access, base_price, addons_total, total, status, source, email_verified_at,
             confirmation_token_hash, confirmation_expires_at, confirmation_sent_at, admin_notes)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            newCode(),
            customerId,
            `${input.firstName} ${input.lastName}`.trim(),
            input.email,
            input.phone || null,
            priced.packageId,
            priced.vehicleSizeId,
            priced.packageName,
            priced.vehicleSizeName,
            priced.durationMinutes,
            input.date,
            `${input.time}:00`,
            input.address,
            input.notes || null,
            input.waterAccess || null,
            input.powerAccess || null,
            priced.basePrice,
            priced.addonsTotal,
            total,
            input.status,
            input.source,
            null, // email_verified_at is set when the customer clicks the email link
            tokenPair?.hash ?? null,
            tokenPair ? utcSqlDate(TOKEN_TTL_HOURS * 3600 * 1000) : null,
            tokenPair ? now : null,
            input.adminNotes || null,
          ],
          conn,
        );
        insertId = res.insertId;
      } catch (err) {
        if (!isDuplicateKeyError(err)) throw err; // code collision → retry
      }
    }
    if (!insertId) throw new HttpError(500, 'Could not generate a booking code. Please try again.');

    for (const addon of priced.addons) {
      await execute(
        'INSERT INTO appointment_addons (appointment_id, addon_id, name, price) VALUES (?, ?, ?, ?)',
        [insertId, addon.id, addon.name, addon.price],
        conn,
      );
    }
    return insertId;
  });

  const appointment = await getAppointment(appointmentId);
  if (!appointment) throw new HttpError(500, 'Appointment was saved but could not be loaded.');
  return { appointment, token: tokenPair?.token ?? null };
}

// ---------------------------------------------------------------------------
// Read
// ---------------------------------------------------------------------------

export async function getAppointment(id: number): Promise<AppointmentWithAddons | null> {
  const row = await queryOne<AppointmentRow>('SELECT * FROM appointments WHERE id = ?', [id]);
  if (!row) return null;
  const addons = await query<AppointmentAddonRow>('SELECT * FROM appointment_addons WHERE appointment_id = ? ORDER BY id', [id]);
  return { ...row, addons };
}

export async function getAppointmentByToken(token: string): Promise<AppointmentWithAddons | null> {
  if (!token || token.length < 20 || token.length > 100) return null;
  const row = await queryOne<{ id: number }>('SELECT id FROM appointments WHERE confirmation_token_hash = ?', [hashToken(token)]);
  return row ? getAppointment(row.id) : null;
}

export interface AppointmentFilters {
  status?: string;
  from?: string;
  to?: string;
  search?: string;
  customerId?: number;
  page?: number;
  pageSize?: number;
  sort?: 'upcoming' | 'recent' | 'soonest';
}

export async function listAppointments(f: AppointmentFilters) {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (f.status && f.status !== 'all') {
    where.push('status = ?');
    params.push(f.status);
  }
  if (f.from) {
    where.push('appointment_date >= ?');
    params.push(f.from);
  }
  if (f.to) {
    where.push('appointment_date <= ?');
    params.push(f.to);
  }
  if (f.customerId) {
    where.push('customer_id = ?');
    params.push(f.customerId);
  }
  if (f.search) {
    const like = `%${f.search.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
    where.push('(customer_name LIKE ? OR customer_email LIKE ? OR customer_phone LIKE ? OR code LIKE ? OR address LIKE ?)');
    params.push(like, like, like, like, like);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const pageSize = Math.min(Math.max(f.pageSize ?? 25, 1), 200);
  const page = Math.max(f.page ?? 1, 1);
  const order =
    f.sort === 'recent' ? 'created_at DESC' : f.sort === 'soonest' ? 'appointment_date ASC, start_time ASC' : 'appointment_date DESC, start_time DESC';

  const [rows, countRow] = await Promise.all([
    query<AppointmentRow>(`SELECT * FROM appointments ${whereSql} ORDER BY ${order} LIMIT ? OFFSET ?`, [
      ...params,
      pageSize,
      (page - 1) * pageSize,
    ]),
    queryOne<{ c: number }>(`SELECT COUNT(*) AS c FROM appointments ${whereSql}`, params),
  ]);
  return { rows, total: Number(countRow?.c ?? 0), page, pageSize };
}

// ---------------------------------------------------------------------------
// Side effects (emails + calendar) — never throw, record errors instead
// ---------------------------------------------------------------------------

export async function syncCalendar(id: number): Promise<{ ok: boolean; error?: string; skipped?: boolean }> {
  const appt = await getAppointment(id);
  if (!appt) return { ok: false, error: 'Appointment not found' };
  if (!isCalendarConfigured()) return { ok: false, skipped: true, error: 'Google Calendar is not configured' };

  try {
    if (appt.status === 'cancelled' || appt.status === 'no_show') {
      if (appt.google_event_id) await deleteCalendarEvent(appt.google_event_id);
      await execute('UPDATE appointments SET google_event_id = NULL, calendar_synced_at = UTC_TIMESTAMP(), calendar_error = NULL WHERE id = ?', [id]);
      return { ok: true };
    }
    if (appt.status === 'pending' && !appt.google_event_id) {
      return { ok: true, skipped: true }; // only confirmed appointments go to the calendar
    }
    const eventId = await upsertCalendarEvent(toEmailAppointment(appt), appt.google_event_id, adminAppointmentUrl(id));
    await execute('UPDATE appointments SET google_event_id = ?, calendar_synced_at = UTC_TIMESTAMP(), calendar_error = NULL WHERE id = ?', [eventId, id]);
    return { ok: true };
  } catch (err) {
    const message = (err as Error).message.slice(0, 480);
    console.error('[calendar] sync failed for appointment', id, message);
    await execute('UPDATE appointments SET calendar_error = ? WHERE id = ?', [message, id]).catch(() => {});
    return { ok: false, error: message };
  }
}

export async function sendConfirmationRequest(appt: AppointmentWithAddons, token: string) {
  const mail = confirmationRequestEmail(toEmailAppointment(appt), confirmUrl(token));
  return sendEmail({ to: [{ email: appt.customer_email, name: appt.customer_name }], subject: mail.subject, html: mail.html });
}

export async function notifyCompany(appt: AppointmentWithAddons, headline: string) {
  const mail = companyNotificationEmail(toEmailAppointment(appt), headline, adminAppointmentUrl(appt.id));
  return sendEmail({
    to: [{ email: companyEmail(), name: 'Esmerald Apex' }],
    subject: mail.subject,
    html: mail.html,
    replyTo: { email: appt.customer_email, name: appt.customer_name },
  });
}

export async function sendConfirmedEmail(appt: AppointmentWithAddons) {
  const mail = appointmentConfirmedEmail(toEmailAppointment(appt));
  return sendEmail({ to: [{ email: appt.customer_email, name: appt.customer_name }], subject: mail.subject, html: mail.html });
}

// ---------------------------------------------------------------------------
// Confirmation by email link
// ---------------------------------------------------------------------------

export type ConfirmResult =
  | { status: 'confirmed' | 'already_confirmed'; appointment: AppointmentWithAddons }
  | { status: 'expired' | 'cancelled'; appointment: AppointmentWithAddons }
  | { status: 'slot_taken'; appointment: AppointmentWithAddons }
  | { status: 'invalid' };

export async function confirmByToken(token: string): Promise<ConfirmResult> {
  const appt = await getAppointmentByToken(token);
  if (!appt) return { status: 'invalid' };
  if (appt.status === 'confirmed' || appt.status === 'completed') return { status: 'already_confirmed', appointment: appt };
  if (appt.status === 'cancelled' || appt.status === 'no_show') return { status: 'cancelled', appointment: appt };

  const settings = await getSettings();
  const expired = appt.confirmation_expires_at && appt.confirmation_expires_at < utcSqlDate();

  if (expired) {
    // The hold expired: confirm anyway only if the slot is still free.
    const busy = await busyIntervals(appt.appointment_date, undefined, appt.id);
    const used = overlaps(busy, timeToMinutes(appt.start_time), appt.duration_minutes, settings);
    if (used >= settings.bookingCapacity || appt.appointment_date < businessNow().date) {
      return { status: used >= settings.bookingCapacity ? 'slot_taken' : 'expired', appointment: appt };
    }
  }

  const res = await execute(
    `UPDATE appointments SET status = 'confirmed', email_verified_at = UTC_TIMESTAMP() WHERE id = ? AND status = 'pending'`,
    [appt.id],
  );
  const fresh = (await getAppointment(appt.id))!;
  if (res.affectedRows === 0) return { status: 'already_confirmed', appointment: fresh };

  await syncCalendar(appt.id);
  await Promise.allSettled([sendConfirmedEmail(fresh), notifyCompany(fresh, 'Appointment confirmed')]);
  return { status: 'confirmed', appointment: (await getAppointment(appt.id))! };
}

// ---------------------------------------------------------------------------
// Admin mutations
// ---------------------------------------------------------------------------

export async function resendConfirmation(id: number) {
  const appt = await getAppointment(id);
  if (!appt) throw new HttpError(404, 'Cita no encontrada.');
  if (appt.status !== 'pending') throw new HttpError(400, 'Solo se puede reenviar la confirmación a citas pendientes.');
  const { token, hash } = newToken();
  await execute(
    'UPDATE appointments SET confirmation_token_hash = ?, confirmation_expires_at = ?, confirmation_sent_at = UTC_TIMESTAMP() WHERE id = ?',
    [hash, utcSqlDate(TOKEN_TTL_HOURS * 3600 * 1000), id],
  );
  const result = await sendConfirmationRequest((await getAppointment(id))!, token);
  if (!result.ok) throw new HttpError(502, `No se pudo enviar el correo: ${result.error}`);
}

export async function updateAppointment(
  id: number,
  input: {
    date?: string;
    time?: string;
    address?: string;
    notes?: string;
    adminNotes?: string;
    customerName?: string;
    customerEmail?: string;
    customerPhone?: string;
    packageId?: number;
    vehicleSizeId?: number;
    addonIds?: number[];
    totalOverride?: number | null;
    status?: AppointmentStatus;
    notifyCustomer?: boolean;
    ignoreCapacity?: boolean;
  },
) {
  const current = await getAppointment(id);
  if (!current) throw new HttpError(404, 'Cita no encontrada.');
  const settings = await getSettings();

  await transaction(async (conn) => {
    const sets: string[] = [];
    const params: (string | number | null)[] = [];
    const set = (col: string, value: string | number | null) => {
      sets.push(`${col} = ?`);
      params.push(value);
    };

    const repricing = input.packageId !== undefined || input.vehicleSizeId !== undefined || input.addonIds !== undefined;
    let duration = current.duration_minutes;
    if (repricing) {
      const priced = await priceSelection(
        {
          packageId: input.packageId ?? current.package_id ?? undefined,
          vehicleSizeId: input.vehicleSizeId ?? current.vehicle_size_id ?? undefined,
          addonIds: input.addonIds ?? current.addons.map((a) => a.addon_id).filter((x): x is number => x !== null),
        },
        { activeOnly: false, conn },
      );
      duration = priced.durationMinutes;
      set('package_id', priced.packageId);
      set('package_name', priced.packageName);
      set('vehicle_size_id', priced.vehicleSizeId);
      set('vehicle_size_name', priced.vehicleSizeName);
      set('duration_minutes', priced.durationMinutes);
      set('base_price', priced.basePrice);
      set('addons_total', priced.addonsTotal);
      set('total', input.totalOverride ?? priced.total);
      await execute('DELETE FROM appointment_addons WHERE appointment_id = ?', [id], conn);
      for (const addon of priced.addons) {
        await execute('INSERT INTO appointment_addons (appointment_id, addon_id, name, price) VALUES (?, ?, ?, ?)', [id, addon.id, addon.name, addon.price], conn);
      }
    } else if (input.totalOverride !== undefined && input.totalOverride !== null) {
      set('total', input.totalOverride);
    }

    const newDate = input.date ?? current.appointment_date;
    const newTime = input.time ?? current.start_time.slice(0, 5);
    const scheduleChanged = newDate !== current.appointment_date || newTime !== current.start_time.slice(0, 5) || duration !== current.duration_minutes;
    const inactive = ['cancelled', 'no_show'];
    const willBeActive = !inactive.includes(input.status ?? current.status);
    const reactivating = inactive.includes(current.status) && willBeActive;
    if ((scheduleChanged || reactivating) && willBeActive && !input.ignoreCapacity) {
      const busy = await busyIntervals(newDate, conn, id, true);
      if (overlaps(busy, timeToMinutes(newTime), duration, settings) >= settings.bookingCapacity) {
        throw new HttpError(409, 'Ese horario ya está ocupado por otra cita.', { code: 'SLOT_TAKEN' });
      }
    }
    if (input.date !== undefined) set('appointment_date', input.date);
    if (input.time !== undefined) set('start_time', `${input.time}:00`);
    if (input.address !== undefined) set('address', input.address);
    if (input.notes !== undefined) set('notes', input.notes || null);
    if (input.adminNotes !== undefined) set('admin_notes', input.adminNotes || null);
    if (input.customerName !== undefined) set('customer_name', input.customerName);
    if (input.customerEmail !== undefined) set('customer_email', input.customerEmail);
    if (input.customerPhone !== undefined) set('customer_phone', input.customerPhone || null);

    if (input.status && input.status !== current.status) {
      set('status', input.status);
      sets.push(input.status === 'cancelled' ? 'cancelled_at = UTC_TIMESTAMP()' : 'cancelled_at = NULL');
      sets.push(input.status === 'completed' ? 'completed_at = UTC_TIMESTAMP()' : 'completed_at = NULL');
    }

    if (sets.length) {
      await execute(`UPDATE appointments SET ${sets.join(', ')} WHERE id = ?`, [...params, id], conn);
    }
  });

  const updated = (await getAppointment(id))!;
  const statusChanged = input.status && input.status !== current.status;

  // Keep Google Calendar in sync.
  const calendar = await syncCalendar(id);

  if (input.notifyCustomer) {
    if (statusChanged && input.status === 'cancelled') {
      const mail = appointmentCancelledEmail(toEmailAppointment(updated));
      await sendEmail({ to: [{ email: updated.customer_email, name: updated.customer_name }], subject: mail.subject, html: mail.html });
    } else if (updated.status === 'confirmed') {
      await sendConfirmedEmail(updated);
    }
  }
  return { appointment: (await getAppointment(id))!, calendar };
}

export async function deleteAppointment(id: number) {
  const appt = await getAppointment(id);
  if (!appt) throw new HttpError(404, 'Cita no encontrada.');
  if (appt.google_event_id && isCalendarConfigured()) {
    try {
      await deleteCalendarEvent(appt.google_event_id);
    } catch (err) {
      console.error('[calendar] could not delete event', (err as Error).message);
    }
  }
  await execute('DELETE FROM appointments WHERE id = ?', [id]);
}
