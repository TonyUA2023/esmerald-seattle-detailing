import { adminHandler, json, parseBody } from '@/lib/server/http';
import { savePriceMatrix } from '@/lib/server/admin-catalog';
import { priceMatrixSchema } from '@/lib/server/validation';

export const PUT = adminHandler(async (request) => {
  const { prices } = await parseBody(request, priceMatrixSchema);
  await savePriceMatrix(prices);
  return json({ ok: true, updated: prices.length });
});
