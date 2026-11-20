import { adminHandler, HttpError, json, parseBody, parseId } from '@/lib/server/http';
import { deleteAppointment, getAppointment, updateAppointment } from '@/lib/server/appointments';
import { adminAppointmentUpdateSchema } from '@/lib/server/validation';

type Ctx = { params: Promise<{ id: string }> };

export const GET = adminHandler<Ctx>(async (_request, { params }) => {
  const appointment = await getAppointment(parseId((await params).id));
  if (!appointment) throw new HttpError(404, 'Cita no encontrada.');
  return json({ appointment });
});

export const PATCH = adminHandler<Ctx>(async (request, { params }) => {
  const id = parseId((await params).id);
  const input = await parseBody(request, adminAppointmentUpdateSchema);
  const result = await updateAppointment(id, input);
  return json(result);
});

export const DELETE = adminHandler<Ctx>(async (_request, { params }) => {
  await deleteAppointment(parseId((await params).id));
  return json({ ok: true });
});
