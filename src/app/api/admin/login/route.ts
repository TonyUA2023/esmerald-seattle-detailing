import { NextResponse } from 'next/server';
import { z } from 'zod';
import { execute, isDbConfigured, queryOne } from '@/lib/server/db';
import { verifyPassword } from '@/lib/server/auth';
import { SESSION_COOKIE, SESSION_MAX_AGE, createSessionToken, isAuthConfigured } from '@/lib/server/session';
import { errorResponse, parseBody } from '@/lib/server/http';
import { clientIp, rateLimit } from '@/lib/server/rate-limit';

const schema = z.object({
  email: z.string().trim().toLowerCase().max(190),
  password: z.string().min(1).max(200),
});

export async function POST(request: Request) {
  try {
    if (!isAuthConfigured()) {
      return NextResponse.json({ error: 'AUTH_SECRET no está configurado en el servidor (mínimo 32 caracteres).' }, { status: 503 });
    }
    if (!isDbConfigured()) {
      return NextResponse.json({ error: 'La base de datos no está configurada en el servidor.' }, { status: 503 });
    }
    const ip = clientIp(request);
    const limit = rateLimit(`login:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.ok) {
      return NextResponse.json({ error: `Demasiados intentos. Intenta en ${Math.ceil(limit.retryAfter / 60)} min.` }, { status: 429 });
    }

    const { email, password } = await parseBody(request, schema);
    const user = await queryOne<{ id: number; email: string; password_hash: string }>(
      'SELECT id, email, password_hash FROM admin_users WHERE email = ?',
      [email],
    );
    const valid = user ? await verifyPassword(password, user.password_hash) : false;
    if (!user || !valid) {
      return NextResponse.json({ error: 'Correo o contraseña incorrectos.' }, { status: 401 });
    }

    await execute('UPDATE admin_users SET last_login_at = UTC_TIMESTAMP() WHERE id = ?', [user.id]);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, createSessionToken(user.id, user.email), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: SESSION_MAX_AGE,
    });
    return res;
  } catch (err) {
    return errorResponse(err);
  }
}
