import { NextResponse } from 'next/server';
import { isDbConfigured, queryOne } from '@/lib/server/db';
import { getAvailability } from '@/lib/server/appointments';
import { errorResponse } from '@/lib/server/http';
import { TIME_SLOTS, isValidDateKey } from '@/lib/schedule';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const date = url.searchParams.get('date') || '';
  const pkg = url.searchParams.get('package') || '';
  if (!isValidDateKey(date)) return NextResponse.json({ error: 'Invalid date' }, { status: 400 });

  // Without a database we can't know the schedule: everything is "available"
  // and the team confirms manually.
  if (!isDbConfigured()) {
    return NextResponse.json({ date, closed: null, slots: TIME_SLOTS.map((time) => ({ time, available: true })), live: false });
  }

  try {
    let duration = 180;
    if (pkg) {
      const row = await queryOne<{ duration_minutes: number }>('SELECT duration_minutes FROM packages WHERE slug = ?', [pkg]);
      if (row) duration = row.duration_minutes;
    }
    const availability = await getAvailability(date, duration);
    return NextResponse.json({ ...availability, live: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    const res = errorResponse(err);
    if (res.status === 503) {
      return NextResponse.json({ date, closed: null, slots: TIME_SLOTS.map((time) => ({ time, available: true })), live: false });
    }
    return res;
  }
}
