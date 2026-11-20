import { adminHandler, json, parseBody } from '@/lib/server/http';
import {
  createAppointment,
  listAppointments,
  sendConfirmationRequest,
  sendConfirmedEmail,
  syncCalendar,
} from '@/lib/server/appointments';
import { adminAppointmentCreateSchema } from '@/lib/server/validation';

export const GET = adminHandler(async (request) => {
  const url = new URL(request.url);
  const sp = url.searchParams;
  const result = await listAppointments({
    status: sp.get('status') || undefined,
    from: sp.get('from') || undefined,
    to: sp.get('to') || undefined,
    search: sp.get('q')?.trim() || undefined,
    page: Number(sp.get('page')) || 1,
    pageSize: Number(sp.get('pageSize')) || 25,
    sort: sp.get('sort') === 'recent' ? 'recent' : 'upcoming',
  });
  return json(result);
});

export const POST = adminHandler(async (request) => {
  const input = await parseBody(request, adminAppointmentCreateSchema);
  const { appointment, token } = await createAppointment({
    customerId: input.customerId,
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    phone: input.phone,
    address: input.address,
    notes: input.notes,
    adminNotes: input.adminNotes,
    selection: { packageId: input.packageId, vehicleSizeId: input.vehicleSizeId, addonIds: input.addonIds },
    date: input.date,
    time: input.time,
    waterAccess: input.waterAccess,
    powerAccess: input.powerAccess,
    status: input.status,
    source: 'admin',
    totalOverride: input.totalOverride,
    ignoreCapacity: input.ignoreCapacity,
    enforcePublicRules: false,
  });

  let emailSent: boolean | null = null;
  let calendar: Awaited<ReturnType<typeof syncCalendar>> | null = null;
  if (appointment.status === 'confirmed') {
    calendar = await syncCalendar(appointment.id);
    if (input.sendEmail) emailSent = (await sendConfirmedEmail(appointment)).ok;
  } else if (token && input.sendEmail) {
    emailSent = (await sendConfirmationRequest(appointment, token)).ok;
  }
  return json({ id: appointment.id, code: appointment.code, emailSent, calendar }, 201);
});
