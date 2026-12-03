import { adminHandler, json, parseBody, parseId } from '@/lib/server/http';
import { removeCategory, saveCategory } from '@/lib/server/admin-catalog';
import { categorySchema } from '@/lib/server/validation';

type Ctx = { params: Promise<{ id: string }> };

export const PUT = adminHandler<Ctx>(async (request, { params }) => {
  const id = parseId((await params).id);
  await saveCategory(await parseBody(request, categorySchema), id);
  return json({ id });
});

export const DELETE = adminHandler<Ctx>(async (_request, { params }) => {
  const result = await removeCategory(parseId((await params).id));
  return json({ result });
});
