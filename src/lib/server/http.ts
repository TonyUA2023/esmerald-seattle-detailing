import 'server-only';
import { NextResponse } from 'next/server';
import { ZodError, type ZodType } from 'zod';
import { getCurrentAdmin, type AdminUser } from './auth';
import { DatabaseNotConfiguredError } from './db';

export class HttpError extends Error {
  constructor(public status: number, message: string, public details?: unknown) {
    super(message);
  }
}

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function errorResponse(err: unknown) {
  if (err instanceof HttpError) {
    return NextResponse.json({ error: err.message, details: err.details }, { status: err.status });
  }
  if (err instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of err.issues) {
      const key = issue.path.join('.') || '_';
      if (!fields[key]) fields[key] = issue.message;
    }
    const first = Object.entries(fields)[0];
    return NextResponse.json(
      { error: first ? first[1] : 'Invalid data.', fields },
      { status: 400 },
    );
  }
  if (err instanceof DatabaseNotConfiguredError) {
    return NextResponse.json({ error: 'The database is not configured on the server.' }, { status: 503 });
  }
  const code = (err as { code?: string })?.code;
  if (code === 'ECONNREFUSED' || code === 'ETIMEDOUT' || code === 'PROTOCOL_CONNECTION_LOST' || code === 'ER_ACCESS_DENIED_ERROR') {
    console.error('[api] Database unavailable:', err);
    return NextResponse.json({ error: 'The database is temporarily unavailable. Please try again.' }, { status: 503 });
  }
  console.error('[api] Unexpected error:', err);
  return NextResponse.json({ error: 'Unexpected server error. Please try again.' }, { status: 500 });
}

export async function parseBody<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new HttpError(400, 'Invalid JSON body.');
  }
  return schema.parse(body);
}

/** Rejects cross-site mutating requests (defense in depth on top of SameSite cookies). */
function assertSameOrigin(request: Request) {
  if (request.method === 'GET' || request.method === 'HEAD') return;
  const origin = request.headers.get('origin');
  if (!origin) return;
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new HttpError(403, 'Invalid origin.');
  }
  if (host && originHost !== host) throw new HttpError(403, 'Cross-origin request blocked.');
}

/** Wraps an admin API handler: auth + origin check + uniform error handling. */
export function adminHandler<Ctx>(fn: (request: Request, ctx: Ctx, admin: AdminUser) => Promise<Response>) {
  return async (request: Request, ctx: Ctx): Promise<Response> => {
    try {
      assertSameOrigin(request);
      const admin = await getCurrentAdmin();
      if (!admin) return NextResponse.json({ error: 'Tu sesión expiró. Inicia sesión nuevamente.' }, { status: 401 });
      return await fn(request, ctx, admin);
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export function parseId(value: string): number {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Invalid id.');
  return id;
}
