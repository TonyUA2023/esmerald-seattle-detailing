import { adminHandler, json, parseBody } from '@/lib/server/http';
import { listVehicleSizes, saveVehicleSize } from '@/lib/server/admin-catalog';
import { vehicleSizeSchema } from '@/lib/server/validation';

export const GET = adminHandler(async () => json({ items: await listVehicleSizes() }));

export const POST = adminHandler(async (request) => {
  const data = await parseBody(request, vehicleSizeSchema);
  const id = await saveVehicleSize(data);
  return json({ id }, 201);
});
