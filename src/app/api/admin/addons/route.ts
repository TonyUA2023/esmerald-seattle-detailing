import { adminHandler, json, parseBody } from '@/lib/server/http';
import { listAddons, saveAddon } from '@/lib/server/admin-catalog';
import { addonSchema } from '@/lib/server/validation';

export const GET = adminHandler(async () => json({ items: await listAddons() }));

export const POST = adminHandler(async (request) => {
  const id = await saveAddon(await parseBody(request, addonSchema));
  return json({ id }, 201);
});
