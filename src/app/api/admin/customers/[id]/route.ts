import { adminHandler, HttpError, json, parseBody, parseId } from '@/lib/server/http';
import { deleteCustomer, getCustomer, saveCustomer } from '@/lib/server/customers';
import { listAppointments } from '@/lib/server/appointments';
import { customerSchema } from '@/lib/server/validation';

type Ctx = { params: Promise<{ id: string }> };

export const GET = adminHandler<Ctx>(async (_request, { params }) => {
  const id = parseId((await params).id);
  const customer = await getCustomer(id);
  if (!customer) throw new HttpError(404, 'Cliente no encontrado.');
  const appointments = await listAppointments({ customerId: id, pageSize: 100 });
  return json({ customer, appointments: appointments.rows });
});

export const PUT = adminHandler<Ctx>(async (request, { params }) => {
  const id = parseId((await params).id);
  await saveCustomer(await parseBody(request, customerSchema), id);
  return json({ id });
});

export const DELETE = adminHandler<Ctx>(async (_request, { params }) => {
  await deleteCustomer(parseId((await params).id));
  return json({ ok: true });
});
