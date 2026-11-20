import 'server-only';
import { createSign } from 'node:crypto';
import { BUSINESS_TIME_ZONE } from '@/lib/schedule';
import { BUSINESS } from '@/lib/site';
import type { EmailAppointment } from './email';

/**
 * Google Calendar integration through a Service Account (no user OAuth flow).
 *
 * Setup:
 *  1. Google Cloud Console → enable "Google Calendar API".
 *  2. Create a Service Account and a JSON key.
 *  3. In Google Calendar → Settings of the business calendar → "Share with specific
 *     people" → add the service account email with "Make changes to events".
 *  4. Set GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY and GOOGLE_CALENDAR_ID.
 */

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/calendar.events';

let cachedToken: { token: string; expiresAt: number } | null = null;

function credentials() {
  let email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  let key = process.env.GOOGLE_PRIVATE_KEY;
  const json = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if ((!email || !key) && json) {
    try {
      const decoded = json.trim().startsWith('{') ? json : Buffer.from(json, 'base64').toString('utf8');
      const parsed = JSON.parse(decoded);
      email = email || parsed.client_email;
      key = key || parsed.private_key;
    } catch {
      console.error('[calendar] GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON/base64 JSON');
    }
  }
  const calendarId = process.env.GOOGLE_CALENDAR_ID;
  if (!email || !key || !calendarId) return null;
  return { email, key: key.replace(/\\n/g, '\n'), calendarId, subject: process.env.GOOGLE_CALENDAR_IMPERSONATE };
}

export function isCalendarConfigured(): boolean {
  return credentials() !== null;
}

export function buildServiceAccountJwt(email: string, privateKey: string, subject?: string, now = Math.floor(Date.now() / 1000)): string {
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claims: Record<string, unknown> = { iss: email, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 };
  if (subject) claims.sub = subject;
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${payload}`);
  return `${header}.${payload}.${signer.sign(privateKey).toString('base64url')}`;
}

async function getAccessToken(): Promise<string> {
  const creds = credentials();
  if (!creds) throw new Error('Google Calendar is not configured');
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.token;
  const assertion = buildServiceAccountJwt(creds.email, creds.key, creds.subject);
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
    signal: AbortSignal.timeout(10_000),
  });
  const data = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error_description?: string; error?: string };
  if (!res.ok || !data.access_token) {
    throw new Error(`Google auth failed: ${data.error_description || data.error || res.status}`);
  }
  cachedToken = { token: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 };
  return data.access_token;
}

function addMinutes(date: string, time: string, minutes: number): string {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  const dt = new Date(Date.UTC(y, mo - 1, d, h, mi + minutes));
  return dt.toISOString().slice(0, 19); // floating local time, timezone given separately
}

function eventBody(a: EmailAppointment, adminUrl?: string) {
  const addons = a.addons.length ? a.addons.map((x) => `${x.name} (+$${x.price})`).join(', ') : 'None';
  const description = [
    `Confirmation #${a.code}`,
    `Status: ${a.status}`,
    '',
    `Customer: ${a.customerName}`,
    `Email: ${a.customerEmail}`,
    `Phone: ${a.customerPhone || '—'}`,
    '',
    `Package: ${a.packageName}`,
    `Vehicle: ${a.vehicleSizeName}`,
    `Add-ons: ${addons}`,
    `Total: $${a.total.toFixed(2)}`,
    a.waterAccess ? `Water: ${a.waterAccess}` : '',
    a.powerAccess ? `Power: ${a.powerAccess}` : '',
    a.notes ? `\nNotes: ${a.notes}` : '',
    adminUrl ? `\nAdmin: ${adminUrl}` : '',
  ]
    .filter((l) => l !== '')
    .join('\n');

  return {
    summary: `${a.status === 'pending' ? '[PENDING] ' : ''}${a.packageName} — ${a.customerName} (${a.vehicleSizeName})`,
    location: a.address,
    description,
    start: { dateTime: `${a.date}T${a.time}:00`, timeZone: BUSINESS_TIME_ZONE },
    end: { dateTime: addMinutes(a.date, a.time, a.durationMinutes), timeZone: BUSINESS_TIME_ZONE },
    colorId: a.status === 'confirmed' ? '10' : a.status === 'completed' ? '2' : '5',
    extendedProperties: { private: { appointmentCode: a.code, source: BUSINESS.shortName } },
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 60 }] },
  };
}

async function calendarFetch(path: string, init: RequestInit): Promise<Response> {
  const creds = credentials();
  if (!creds) throw new Error('Google Calendar is not configured');
  const token = await getAccessToken();
  return fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(creds.calendarId)}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(init.headers || {}) },
    signal: AbortSignal.timeout(10_000),
  });
}

/** Creates the event, or updates it when `eventId` is given. Returns the event id. */
export async function upsertCalendarEvent(a: EmailAppointment, eventId?: string | null, adminUrl?: string): Promise<string> {
  const body = JSON.stringify(eventBody(a, adminUrl));
  if (eventId) {
    const res = await calendarFetch(`/events/${encodeURIComponent(eventId)}`, { method: 'PUT', body });
    if (res.ok) return ((await res.json()) as { id: string }).id;
    // The event was deleted manually in Google Calendar → create a fresh one.
    if (res.status !== 404 && res.status !== 410) {
      throw new Error(`Calendar update failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
    }
  }
  const res = await calendarFetch('/events', { method: 'POST', body });
  if (!res.ok) throw new Error(`Calendar create failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  return ((await res.json()) as { id: string }).id;
}

export async function deleteCalendarEvent(eventId: string): Promise<void> {
  const res = await calendarFetch(`/events/${encodeURIComponent(eventId)}`, { method: 'DELETE' });
  if (!res.ok && res.status !== 404 && res.status !== 410) {
    throw new Error(`Calendar delete failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  }
}
