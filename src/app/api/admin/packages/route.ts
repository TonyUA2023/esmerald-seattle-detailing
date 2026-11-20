import { adminHandler, json, parseBody } from '@/lib/server/http';
import { listPackages, savePackage } from '@/lib/server/admin-catalog';
import { packageSchema } from '@/lib/server/validation';

export const GET = adminHandler(async () => json({ items: await listPackages() }));

export const POST = adminHandler(async (request) => {
  const id = await savePackage(await parseBody(request, packageSchema));
  return json({ id }, 201);
});
