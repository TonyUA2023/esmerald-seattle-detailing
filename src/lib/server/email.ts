import 'server-only';
import { BUSINESS, SITE_URL } from '@/lib/site';
import { formatDateLong, formatSlot, formatDuration } from '@/lib/schedule';

// Overridable so the email flow can be tested against a local mock (see scripts/mock-brevo.mjs).
const BREVO_API_URL = process.env.BREVO_API_URL || 'https://api.brevo.com/v3/smtp/email';

export function companyEmail(): string {
  return process.env.COMPANY_EMAIL || 'jstackinfo@gmail.com';
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.BREVO_API_KEY);
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface SendEmailInput {
  to: { email: string; name?: string }[];
  subject: string;
  html: string;
  replyTo?: { email: string; name?: string };
}

/** Sends a transactional email through Brevo. Never throws. */
export async function sendEmail(input: SendEmailInput): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) {
    console.warn(`[email] BREVO_API_KEY not set — skipped "${input.subject}" to ${input.to.map((t) => t.email).join(', ')}`);
    return { ok: false, error: 'Email service not configured' };
  }
  try {
    const res = await fetch(BREVO_API_URL, {
      method: 'POST',
      headers: { accept: 'application/json', 'api-key': apiKey, 'content-type': 'application/json' },
      body: JSON.stringify({
        sender: { name: process.env.EMAIL_SENDER_NAME || BUSINESS.name, email: process.env.EMAIL_SENDER || companyEmail() },
        to: input.to,
        subject: input.subject,
        htmlContent: input.html,
        replyTo: input.replyTo,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      console.error('[email] Brevo error', res.status, text);
      return { ok: false, error: `Brevo ${res.status}: ${text.slice(0, 200)}` };
    }
    return { ok: true };
  } catch (err) {
    console.error('[email] Send failed:', (err as Error).message);
    return { ok: false, error: (err as Error).message };
  }
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

export interface EmailAppointment {
  code: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  packageName: string;
  vehicleSizeName: string;
  durationMinutes: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  address: string;
  notes: string | null;
  waterAccess: string | null;
  powerAccess: string | null;
  addons: { name: string; price: number }[];
  basePrice: number;
  total: number;
  status: string;
}

const money = (n: number) => `$${Number(n).toFixed(2)}`;

function layout(title: string, preheader: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:#f4f7f6;font-family:Helvetica,Arial,sans-serif;color:#1f2937;">
<span style="display:none!important;opacity:0;color:transparent;height:0;width:0;overflow:hidden">${escapeHtml(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7f6;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,.06);">
<tr><td style="background:#0A1428;padding:28px 32px;text-align:center;">
<div style="font-size:22px;font-weight:800;color:#ffffff;letter-spacing:.5px;">Esmerald<span style="color:#10B981;">Apex</span></div>
<div style="font-size:12px;color:#9CA3AF;margin-top:4px;text-transform:uppercase;letter-spacing:2px;">Mobile Detailing · Seattle</div>
</td></tr>
<tr><td style="padding:32px;">${body}</td></tr>
<tr><td style="background:#F8F9FA;padding:20px 32px;text-align:center;font-size:12px;color:#6B7280;">
${escapeHtml(BUSINESS.name)} · Greater Seattle, WA · <a href="${SITE_URL}" style="color:#059669;text-decoration:none;">${escapeHtml(SITE_URL.replace(/^https?:\/\//, ''))}</a><br>Questions? Just reply to this email or chat with us on our website.
</td></tr>
</table></td></tr></table></body></html>`;
}

function summaryTable(a: EmailAppointment): string {
  const row = (label: string, value: string) =>
    `<tr><td style="padding:8px 0;color:#6B7280;font-size:14px;width:40%;vertical-align:top;">${label}</td><td style="padding:8px 0;font-size:14px;font-weight:600;color:#111827;">${value}</td></tr>`;
  const addons = a.addons.length
    ? a.addons.map((x) => `${escapeHtml(x.name)} (+${money(x.price)})`).join('<br>')
    : 'None';
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #E5E7EB;border-bottom:1px solid #E5E7EB;margin:20px 0;">
${row('Confirmation #', escapeHtml(a.code))}
${row('Date', escapeHtml(formatDateLong(a.date)))}
${row('Arrival window', `${escapeHtml(formatSlot(a.time))} (approx. ${escapeHtml(formatDuration(a.durationMinutes))})`)}
${row('Package', escapeHtml(a.packageName))}
${row('Vehicle size', escapeHtml(a.vehicleSizeName))}
${row('Add-ons', addons)}
${row('Service address', escapeHtml(a.address))}
${a.waterAccess ? row('Water', escapeHtml(a.waterAccess)) : ''}
${a.powerAccess ? row('Power', escapeHtml(a.powerAccess)) : ''}
${row('Estimated total', `<span style="color:#059669;font-size:16px;">${money(a.total)}</span>`)}
</table>`;
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px auto;"><tr><td style="border-radius:50px;background:#10B981;">
<a href="${escapeHtml(href)}" style="display:inline-block;padding:14px 32px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:50px;">${escapeHtml(label)}</a>
</td></tr></table>`;
}

/** Public "add to Google Calendar" link for the customer. */
export function googleCalendarTemplateUrl(a: EmailAppointment): string {
  const start = `${a.date.replace(/-/g, '')}T${a.time.replace(':', '')}00`;
  const [h, m] = a.time.split(':').map(Number);
  const endTotal = h * 60 + m + a.durationMinutes;
  const endDate = new Date(Date.UTC(Number(a.date.slice(0, 4)), Number(a.date.slice(5, 7)) - 1, Number(a.date.slice(8, 10)), 0, endTotal));
  const end = `${endDate.toISOString().slice(0, 10).replace(/-/g, '')}T${String(endDate.getUTCHours()).padStart(2, '0')}${String(endDate.getUTCMinutes()).padStart(2, '0')}00`;
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${a.packageName} — ${BUSINESS.shortName}`,
    dates: `${start}/${end}`,
    ctz: BUSINESS.timeZone,
    details: `Mobile detailing appointment #${a.code}. Questions? Reply to our email or chat with us at ${SITE_URL}.`,
    location: a.address,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function confirmationRequestEmail(a: EmailAppointment, confirmUrl: string) {
  const first = escapeHtml(a.customerName.split(' ')[0] || a.customerName);
  const body = `
<h1 style="font-size:22px;margin:0 0 12px;color:#111827;">Please confirm your appointment</h1>
<p style="font-size:15px;line-height:1.6;margin:0 0 8px;">Hi ${first}, thanks for booking with ${escapeHtml(BUSINESS.shortName)}!</p>
<p style="font-size:15px;line-height:1.6;margin:0;">To secure your time slot, please confirm your email address. Your appointment is <strong>on hold</strong> until you confirm.</p>
${button(confirmUrl, 'Confirm my appointment')}
${summaryTable(a)}
<p style="font-size:13px;color:#6B7280;line-height:1.6;margin:0;">This link expires in 72 hours. If you didn't request this booking, you can ignore this email.<br>
Button not working? Copy this link into your browser:<br><a href="${escapeHtml(confirmUrl)}" style="color:#059669;word-break:break-all;">${escapeHtml(confirmUrl)}</a></p>`;
  return {
    subject: `Confirm your detailing appointment #${a.code} — ${BUSINESS.shortName}`,
    html: layout('Confirm your appointment', 'One click to confirm your mobile detailing appointment.', body),
  };
}

export function appointmentConfirmedEmail(a: EmailAppointment) {
  const first = escapeHtml(a.customerName.split(' ')[0] || a.customerName);
  const body = `
<h1 style="font-size:22px;margin:0 0 12px;color:#111827;">You're all set! ✅</h1>
<p style="font-size:15px;line-height:1.6;margin:0;">Hi ${first}, your mobile detailing appointment is <strong>confirmed</strong>. Our team will arrive during your arrival window fully equipped.</p>
${summaryTable(a)}
${button(googleCalendarTemplateUrl(a), 'Add to my Google Calendar')}
<p style="font-size:13px;color:#6B7280;line-height:1.6;margin:0;">Need to reschedule or cancel? Just reply to this email or <a href="${SITE_URL}/?chat=open" style="color:#059669;">chat with us</a> — we usually answer within minutes.</p>`;
  return {
    subject: `Appointment confirmed #${a.code} — ${formatDateLong(a.date)} at ${formatSlot(a.time)}`,
    html: layout('Appointment confirmed', 'Your mobile detailing appointment is confirmed.', body),
  };
}

export function appointmentCancelledEmail(a: EmailAppointment) {
  const first = escapeHtml(a.customerName.split(' ')[0] || a.customerName);
  const body = `
<h1 style="font-size:22px;margin:0 0 12px;color:#111827;">Your appointment was cancelled</h1>
<p style="font-size:15px;line-height:1.6;margin:0;">Hi ${first}, your appointment <strong>#${escapeHtml(a.code)}</strong> for ${escapeHtml(formatDateLong(a.date))} at ${escapeHtml(formatSlot(a.time))} has been cancelled.</p>
<p style="font-size:15px;line-height:1.6;">We'd love to see you another time — you can book a new slot any time.</p>
${button(`${SITE_URL}/book`, 'Book a new appointment')}`;
  return {
    subject: `Appointment #${a.code} cancelled — ${BUSINESS.shortName}`,
    html: layout('Appointment cancelled', 'Your appointment has been cancelled.', body),
  };
}

export function companyNotificationEmail(a: EmailAppointment, headline: string, adminUrl?: string) {
  const body = `
<h1 style="font-size:20px;margin:0 0 12px;color:#111827;">${escapeHtml(headline)}</h1>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;">
<tr><td style="padding:4px 0;color:#6B7280;width:35%;">Customer</td><td style="padding:4px 0;font-weight:600;">${escapeHtml(a.customerName)}</td></tr>
<tr><td style="padding:4px 0;color:#6B7280;">Email</td><td style="padding:4px 0;"><a href="mailto:${escapeHtml(a.customerEmail)}" style="color:#059669;">${escapeHtml(a.customerEmail)}</a></td></tr>
<tr><td style="padding:4px 0;color:#6B7280;">Phone</td><td style="padding:4px 0;">${a.customerPhone ? `<a href="tel:${escapeHtml(a.customerPhone)}" style="color:#059669;">${escapeHtml(a.customerPhone)}</a>` : 'Not provided — contact by email/chat'}</td></tr>
<tr><td style="padding:4px 0;color:#6B7280;">Status</td><td style="padding:4px 0;font-weight:600;text-transform:capitalize;">${escapeHtml(a.status)}</td></tr>
</table>
${summaryTable(a)}
${a.notes ? `<p style="font-size:14px;"><strong>Customer notes:</strong><br>${escapeHtml(a.notes).replace(/\n/g, '<br>')}</p>` : ''}
${adminUrl ? button(adminUrl, 'Open in admin panel') : ''}`;
  return {
    subject: `📅 ${headline}: ${a.customerName} — ${formatDateLong(a.date)} ${formatSlot(a.time)}`,
    html: layout(headline, headline, body),
  };
}
