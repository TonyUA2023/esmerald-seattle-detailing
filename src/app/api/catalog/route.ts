import { NextResponse } from 'next/server';
import { getCatalog } from '@/lib/server/catalog';

export const dynamic = 'force-dynamic';

export async function GET() {
  const catalog = await getCatalog();
  return NextResponse.json(catalog, {
    headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' },
  });
}
