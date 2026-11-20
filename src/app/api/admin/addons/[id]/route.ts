import { adminHandler, json, parseBody, parseId } from '@/lib/server/http';
import { removeAddon, saveAddon } from '@/lib/server/admin-catalog';
import { addonSchema } from '@/lib/server/validation';

type Ctx = { params: Promise<{ id: string }> };

export const PUT = adminHandler<Ctx>(async (request, { params }) => {
  const id = parseId((await params).id);
  await saveAddon(await parseBody(request, addonSchema), id);
  return json({ id });
});

export const DELETE = adminHandler<Ctx>(async (_request, { params }) => {
  const result = await removeAddon(parseId((await params).id));
  return json({ result });
});
