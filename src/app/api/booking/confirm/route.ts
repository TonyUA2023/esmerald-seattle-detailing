import { NextResponse } from 'next/server';
import { confirmByToken } from '@/lib/server/appointments';
import { errorResponse } from '@/lib/server/http';
import { clientIp, rateLimit } from '@/lib/server/rate-limit';

export async function POST(request: Request) {
  const limit = rateLimit(`confirm:${clientIp(request)}`, 20, 10 * 60 * 1000);
  if (!limit.ok) return NextResponse.json({ error: 'Too many attempts. Please wait a few minutes.' }, { status: 429 });
  try {
    const body = (await request.json().catch(() => ({}))) as { token?: unknown };
    const token = typeof body.token === 'string' ? body.token : '';
    const result = await confirmByToken(token);
    if (result.status === 'invalid') {
      return NextResponse.json({ status: 'invalid', error: 'This confirmation link is invalid.' }, { status: 404 });
    }
    return NextResponse.json({ status: result.status, code: result.appointment.code });
  } catch (err) {
    return errorResponse(err);
  }
}
