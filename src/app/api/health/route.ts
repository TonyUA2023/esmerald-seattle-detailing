import { NextResponse } from 'next/server';
import { isDbConfigured, query } from '@/lib/server/db';

export const dynamic = 'force-dynamic';

/**
 * Liveness check for Docker / the hosting platform.
 * Always 200 while the server is up (the site works without the DB thanks to the
 * fallback catalog); the body reports the database status for monitoring.
 */
export async function GET() {
  let database: 'ok' | 'not_configured' | 'unreachable' = 'not_configured';
  if (isDbConfigured()) {
    try {
      await query('SELECT 1');
      database = 'ok';
    } catch {
      database = 'unreachable';
    }
  }
  return NextResponse.json({ status: 'ok', database, time: new Date().toISOString() }, { headers: { 'Cache-Control': 'no-store' } });
}
