import { z } from 'zod';
import { adminHandler, HttpError, json, parseBody } from '@/lib/server/http';
import { appointmentConfirmedEmail, confirmationRequestEmail, isEmailConfigured, sendEmail, type EmailAppointment } from '@/lib/server/email';
import { emailSchema } from '@/lib/server/validation';
import { addDays, businessNow } from '@/lib/schedule';
import { SITE_URL } from '@/lib/site';

const schema = z.object({ to: emailSchema });

/** Sends real sample emails through Brevo so the admin can verify delivery in production. */
export const POST = adminHandler(async (request) => {
  if (!isEmailConfigured()) throw new HttpError(400, 'BREVO_API_KEY no está configurado en el servidor.');
  const { to } = await parseBody(request, schema);

  const sample: EmailAppointment = {
    code: 'ESM-TEST01',
    customerName: 'Test Customer',
    customerEmail: to,
    customerPhone: null,
    packageName: 'Signature Exterior Detail',
    vehicleSizeName: 'Mid-Size SUV',
    durationMinutes: 150,
    date: addDays(businessNow().date, 2),
    time: '10:00',
    address: '500 Bellevue Way NE, Bellevue, WA 98004',
    notes: 'This is a test email sent from the admin panel.',
    waterAccess: 'Van pure-water tanks',
    powerAccess: 'Van quiet generator',
    addons: [{ name: 'Spray Wax', price: 30 }],
    basePrice: 150,
    total: 180,
    status: 'confirmed',
  };

  const request1 = confirmationRequestEmail(sample, `${SITE_URL}/booking/confirm?token=TEST-LINK-DOES-NOT-CONFIRM-ANYTHING`);
  const request2 = appointmentConfirmedEmail(sample);
  const results = [];
  for (const mail of [request1, request2]) {
    const r = await sendEmail({ to: [{ email: to }], subject: `[TEST] ${mail.subject}`, html: mail.html });
    results.push({ subject: mail.subject, ok: r.ok, error: r.error });
  }
  const failed = results.filter((r) => !r.ok);
  if (failed.length) throw new HttpError(502, `Brevo rechazó el envío: ${failed[0].error}`, { results });
  return json({ ok: true, results });
});
