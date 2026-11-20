import { adminHandler, HttpError, json } from '@/lib/server/http';
import { getAvailability } from '@/lib/server/appointments';
import { queryOne } from '@/lib/server/db';
import { isValidDateKey } from '@/lib/schedule';

export const GET = adminHandler(async (request) => {
  const sp = new URL(request.url).searchParams;
  const date = sp.get('date') || '';
  if (!isValidDateKey(date)) throw new HttpError(400, 'Fecha inválida.');
  const packageId = Number(sp.get('packageId')) || 0;
  const excludeId = Number(sp.get('excludeId')) || undefined;
  const pkg = packageId ? await queryOne<{ duration_minutes: number }>('SELECT duration_minutes FROM packages WHERE id = ?', [packageId]) : null;
  return json(await getAvailability(date, pkg?.duration_minutes ?? 180, excludeId));
});
