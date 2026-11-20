import { adminHandler, json, parseBody } from '@/lib/server/http';
import { listCustomers, saveCustomer } from '@/lib/server/customers';
import { customerSchema } from '@/lib/server/validation';

export const GET = adminHandler(async (request) => {
  const url = new URL(request.url);
  const result = await listCustomers({
    search: url.searchParams.get('q')?.trim() || undefined,
    page: Number(url.searchParams.get('page')) || 1,
    pageSize: Number(url.searchParams.get('pageSize')) || 25,
    sort: url.searchParams.get('sort') || undefined,
  });
  return json(result);
});

export const POST = adminHandler(async (request) => {
  const id = await saveCustomer(await parseBody(request, customerSchema));
  return json({ id }, 201);
});
