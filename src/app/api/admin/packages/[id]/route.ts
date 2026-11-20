import { adminHandler, json, parseBody, parseId } from '@/lib/server/http';
import { removePackage, savePackage } from '@/lib/server/admin-catalog';
import { packageSchema } from '@/lib/server/validation';

type Ctx = { params: Promise<{ id: string }> };

export const PUT = adminHandler<Ctx>(async (request, { params }) => {
  const id = parseId((await params).id);
  await savePackage(await parseBody(request, packageSchema), id);
  return json({ id });
});

export const DELETE = adminHandler<Ctx>(async (_request, { params }) => {
  const result = await removePackage(parseId((await params).id));
  return json({ result });
});
