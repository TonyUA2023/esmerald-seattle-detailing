import { adminHandler, HttpError, json, parseBody } from '@/lib/server/http';
import { hashPassword, verifyPassword } from '@/lib/server/auth';
import { execute, queryOne } from '@/lib/server/db';
import { passwordChangeSchema } from '@/lib/server/validation';

export const PUT = adminHandler(async (request, _ctx, admin) => {
  const { currentPassword, newPassword } = await parseBody(request, passwordChangeSchema);
  const row = await queryOne<{ password_hash: string }>('SELECT password_hash FROM admin_users WHERE id = ?', [admin.id]);
  if (!row || !(await verifyPassword(currentPassword, row.password_hash))) {
    throw new HttpError(400, 'La contraseña actual no es correcta.');
  }
  await execute('UPDATE admin_users SET password_hash = ? WHERE id = ?', [await hashPassword(newPassword), admin.id]);
  return json({ ok: true });
});
