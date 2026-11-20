import { adminHandler, json, parseId } from '@/lib/server/http';
import { resendConfirmation } from '@/lib/server/appointments';

type Ctx = { params: Promise<{ id: string }> };

export const POST = adminHandler<Ctx>(async (_request, { params }) => {
  await resendConfirmation(parseId((await params).id));
  return json({ ok: true });
});
