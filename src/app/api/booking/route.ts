import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { isDbConfigured } from '@/lib/server/db';
import { createAppointment, notifyCompany, sendConfirmationRequest } from '@/lib/server/appointments';
import { companyEmail, companyNotificationEmail, sendEmail, type EmailAppointment } from '@/lib/server/email';
import { HttpError, errorResponse } from '@/lib/server/http';
import { clientIp, rateLimit } from '@/lib/server/rate-limit';
import { publicBookingSchema, type PublicBookingInput } from '@/lib/server/validation';
import { getFallbackCatalog } from '@/lib/catalog-types';
import { checkServiceArea } from '@/lib/service-area';

const WATER_YES = 'Spigot connection on site';
const WATER_NO = 'Van pure-water tanks';
const POWER_YES = 'Property outlet';
const POWER_NO = 'Van quiet generator';

function isDbDownError(err: unknown): boolean {
  const code = (err as { code?: string })?.code ?? '';
  return ['ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND', 'PROTOCOL_CONNECTION_LOST', 'ER_ACCESS_DENIED_ERROR', 'ER_BAD_DB_ERROR', 'ER_NO_SUCH_TABLE'].includes(code);
}

/**
 * Last-resort path when the database is not configured or down: the request is
 * emailed to the company so no lead is lost, and the team confirms manually.
 */
async function emailOnlyFallback(input: PublicBookingInput) {
  const catalog = getFallbackCatalog();
  const pkg = catalog.packages.find((p) => p.slug === input.packageId);
  const size = catalog.vehicleSizes.find((s) => s.slug === input.vehicleSize);
  const addons = catalog.addons.filter((a) => input.addons.includes(a.slug));
  const base = pkg?.prices[input.vehicleSize] ?? 0;
  const appt: EmailAppointment = {
    code: 'MANUAL',
    customerName: `${input.firstName} ${input.lastName}`,
    customerEmail: input.email,
    customerPhone: input.phone,
    packageName: pkg?.name ?? input.packageId,
    vehicleSizeName: size?.name ?? input.vehicleSize,
    durationMinutes: pkg?.durationMinutes ?? 180,
    date: input.date,
    time: input.time,
    address: input.address,
    notes: input.notes || null,
    waterAccess: input.hasWaterAccess ? WATER_YES : WATER_NO,
    powerAccess: input.hasPowerAccess ? POWER_YES : POWER_NO,
    addons: addons.map((a) => ({ name: a.name, price: a.price })),
    basePrice: base,
    total: base + addons.reduce((s, a) => s + a.price, 0),
    status: 'pending (not saved — database unavailable)',
  };
  const mail = companyNotificationEmail(appt, 'New booking request — confirm manually');
  const result = await sendEmail({
    to: [{ email: companyEmail() }],
    subject: mail.subject,
    html: mail.html,
    replyTo: { email: input.email, name: appt.customerName },
  });
  if (!result.ok) {
    throw new HttpError(503, 'We could not process your booking right now. Please try again in a few minutes or chat with us on our website.');
  }
  return NextResponse.json({ success: true, mode: 'manual' });
}

export async function POST(request: Request) {
  // Anti-spam: bookings per IP per 10 minutes (raise BOOKING_RATE_LIMIT only for automated tests).
  const limit = rateLimit(`booking:${clientIp(request)}`, Number(process.env.BOOKING_RATE_LIMIT) || 6, 10 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: `Too many booking attempts. Please try again in ${Math.ceil(limit.retryAfter / 60)} minute(s).` },
      { status: 429 },
    );
  }

  let input: PublicBookingInput;
  try {
    const body = await request.json().catch(() => {
      throw new HttpError(400, 'Invalid request.');
    });
    input = publicBookingSchema.parse(body);
  } catch (err) {
    if (err instanceof ZodError || err instanceof HttpError) return errorResponse(err);
    return errorResponse(err);
  }

  // Honeypot: bots fill hidden fields. Pretend success, store nothing.
  if (input.website) return NextResponse.json({ success: true, mode: 'verify' });

  // ZIP is optional. When given, only ZIPs clearly outside Washington (e.g. New York) are refused.
  if (input.zip) {
    const area = checkServiceArea(input.zip);
    if (!area.ok) {
      return NextResponse.json({ error: area.message, code: 'OUT_OF_AREA', fields: { zip: area.message } }, { status: 422 });
    }
    // Store a complete address: "123 Pine St, Seattle, WA 98101"
    if (!input.address.includes(area.zip)) {
      const hasCity = new RegExp(`,\\s*${area.city}\\b`, 'i').test(input.address);
      const cityPart = area.citySlug && !hasCity ? `, ${area.city}` : '';
      input.address = `${input.address}${cityPart}, WA ${area.zip}`.slice(0, 255);
    }
  }

  if (!isDbConfigured()) return emailOnlyFallback(input).catch(errorResponse);

  try {
    const { appointment, token } = await createAppointment({
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      phone: input.phone,
      address: input.address,
      notes: input.notes,
      selection: { packageSlug: input.packageId, vehicleSizeSlug: input.vehicleSize, addonSlugs: input.addons },
      date: input.date,
      time: input.time,
      waterAccess: input.hasWaterAccess ? WATER_YES : WATER_NO,
      powerAccess: input.hasPowerAccess ? POWER_YES : POWER_NO,
      status: 'pending',
      source: 'website',
      enforcePublicRules: true,
    });

    const [customerMail] = await Promise.all([
      sendConfirmationRequest(appointment, token!),
      notifyCompany(appointment, 'New booking (awaiting email confirmation)'),
    ]);

    return NextResponse.json({
      success: true,
      mode: 'verify',
      code: appointment.code,
      total: Number(appointment.total),
      emailSent: customerMail.ok,
    });
  } catch (err) {
    if (isDbDownError(err)) {
      console.error('[booking] Database unavailable, using email fallback:', (err as Error).message);
      return emailOnlyFallback(input).catch(errorResponse);
    }
    return errorResponse(err);
  }
}
