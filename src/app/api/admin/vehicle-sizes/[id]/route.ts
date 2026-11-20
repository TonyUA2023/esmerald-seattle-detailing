import { adminHandler, json, parseBody, parseId } from '@/lib/server/http';
import { removeVehicleSize, saveVehicleSize } from '@/lib/server/admin-catalog';
import { vehicleSizeSchema } from '@/lib/server/validation';

type Ctx = { params: Promise<{ id: string }> };

export const PUT = adminHandler<Ctx>(async (request, { params }) => {
  const id = parseId((await params).id);
  await saveVehicleSize(await parseBody(request, vehicleSizeSchema), id);
  return json({ id });
});

export const DELETE = adminHandler<Ctx>(async (_request, { params }) => {
  const result = await removeVehicleSize(parseId((await params).id));
  return json({ result });
});
