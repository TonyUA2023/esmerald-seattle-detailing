import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/server/session';

/**
 * Optimistic auth check for the admin area. Every admin page and API route
 * verifies the session again against the database (see lib/server/auth.ts).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);

  const isLoginPage = pathname === '/admin/login';
  const isAuthApi = pathname === '/api/admin/login' || pathname === '/api/admin/logout';

  if (pathname.startsWith('/api/admin')) {
    if (!session && !isAuthApi) {
      return NextResponse.json({ error: 'Tu sesión expiró. Inicia sesión nuevamente.' }, { status: 401 });
    }
    return NextResponse.next();
  }

  if (isLoginPage) {
    if (session) return NextResponse.redirect(new URL('/admin', request.url));
    return withNoIndex(NextResponse.next());
  }

  if (!session) {
    const url = new URL('/admin/login', request.url);
    if (pathname !== '/admin') url.searchParams.set('next', pathname);
    return NextResponse.redirect(url);
  }
  return withNoIndex(NextResponse.next());
}

function withNoIndex(res: NextResponse) {
  res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return res;
}

export const config = {
  matcher: ['/admin', '/admin/:path*', '/api/admin/:path*'],
};
