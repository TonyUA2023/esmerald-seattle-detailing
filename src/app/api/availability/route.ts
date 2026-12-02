import { NextResponse } from 'next/server';
import { isDbConfigured, queryOne } from '@/lib/server/db';
import { getAvailability, getAvailabilityRange } from '@/lib/server/appointments';
import { errorResponse } from '@/lib/server/http';
import { TIME_SLOTS, addDays, businessNow, isValidDateKey } from '@/lib/schedule';

export const dynamic = 'force-dynamic';

/**
 * GET /api/availability?date=YYYY-MM-DD&package=slug         → one day, every slot with available flag
 * GET /api/availability?from=YYYY-MM-DD&days=14&package=slug → several days, only free slots (fast booking)
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const pkg = url.searchParams.get('package') || '';
  const date = url.searchParams.get('date') || '';
  const fromParam = url.searchParams.get('from') || '';
  const days = Math.min(Math.max(Number(url.searchParams.get('days')) || 14, 1), 60);
  const isRange = Boolean(fromParam || url.searchParams.get('days'));
  const from = fromParam || businessNow().date;

  if (isRange ? !isValidDateKey(from) : !isValidDateKey(date)) {
    return NextResponse.json({ error: 'Invalid date' }, { status: 400 });
  }

  // Without a database we can't know the schedule: everything is open and the team confirms manually.
  const openFallback = () =>
    isRange
      ? NextResponse.json({ live: false, days: Array.from({ length: days }, (_, i) => ({ date: addDays(from, i), closed: null, slots: [...TIME_SLOTS] })) })
      : NextResponse.json({ live: false, date, closed: null, slots: TIME_SLOTS.map((time) => ({ time, available: true })) });

  if (!isDbConfigured()) return openFallback();

  try {
    let duration = 180;
    if (pkg) {
      const row = await queryOne<{ duration_minutes: number }>('SELECT duration_minutes FROM packages WHERE slug = ?', [pkg]);
      if (row) duration = row.duration_minutes;
    }
    const body = isRange
      ? { live: true, days: await getAvailabilityRange(from, days, duration) }
      : { live: true, ...(await getAvailability(date, duration)) };
    return NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    const res = errorResponse(err);
    return res.status === 503 ? openFallback() : res;
  }
}
