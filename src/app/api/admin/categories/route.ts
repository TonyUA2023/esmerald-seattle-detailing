import { adminHandler, json, parseBody } from '@/lib/server/http';
import { listCategories, saveCategory } from '@/lib/server/admin-catalog';
import { categorySchema } from '@/lib/server/validation';

export const GET = adminHandler(async () => json({ items: await listCategories() }));

export const POST = adminHandler(async (request) => {
  const id = await saveCategory(await parseBody(request, categorySchema));
  return json({ id }, 201);
});
