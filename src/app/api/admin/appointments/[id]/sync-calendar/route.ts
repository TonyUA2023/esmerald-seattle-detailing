import { adminHandler, HttpError, json, parseId } from '@/lib/server/http';
import { syncCalendar } from '@/lib/server/appointments';

type Ctx = { params: Promise<{ id: string }> };

export const POST = adminHandler<Ctx>(async (_request, { params }) => {
  const result = await syncCalendar(parseId((await params).id));
  if (!result.ok && !result.skipped) throw new HttpError(502, `Google Calendar: ${result.error}`);
  if (result.skipped && result.error) throw new HttpError(400, 'Google Calendar no está configurado en el servidor.');
  return json(result);
});
