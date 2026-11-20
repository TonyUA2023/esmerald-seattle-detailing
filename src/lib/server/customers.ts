import 'server-only';
import type { z } from 'zod';
import { execute, query, queryOne } from './db';
import { HttpError } from './http';
import type { customerSchema } from './validation';
import { businessNow } from '@/lib/schedule';

export interface CustomerRow {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  address: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerListItem extends CustomerRow {
  appointments_count: number;
  total_spent: number;
  last_appointment: string | null;
  next_appointment: string | null;
}

export async function listCustomers(opts: { search?: string; page?: number; pageSize?: number; sort?: string }) {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (opts.search) {
    const like = `%${opts.search.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
    where.push("(CONCAT(c.first_name, ' ', c.last_name) LIKE ? OR c.email LIKE ? OR c.phone LIKE ? OR c.address LIKE ?)");
    params.push(like, like, like, like);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const today = businessNow().date;
  const pageSize = Math.min(Math.max(opts.pageSize ?? 25, 1), 200);
  const page = Math.max(opts.page ?? 1, 1);
  const orderBy =
    opts.sort === 'spent' ? 'total_spent DESC' : opts.sort === 'name' ? 'c.first_name, c.last_name' : opts.sort === 'visits' ? 'appointments_count DESC' : 'c.created_at DESC';

  const [rows, count] = await Promise.all([
    query<CustomerListItem>(
      `SELECT c.*,
         (SELECT COUNT(*) FROM appointments a WHERE a.customer_id = c.id) AS appointments_count,
         (SELECT COALESCE(SUM(a.total), 0) FROM appointments a WHERE a.customer_id = c.id AND a.status IN ('confirmed','completed')) AS total_spent,
         (SELECT MAX(a.appointment_date) FROM appointments a WHERE a.customer_id = c.id AND a.status <> 'cancelled' AND a.appointment_date <= ?) AS last_appointment,
         (SELECT MIN(a.appointment_date) FROM appointments a WHERE a.customer_id = c.id AND a.status IN ('pending','confirmed') AND a.appointment_date >= ?) AS next_appointment
       FROM customers c ${whereSql}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [today, today, ...params, pageSize, (page - 1) * pageSize],
    ),
    queryOne<{ c: number }>(`SELECT COUNT(*) AS c FROM customers c ${whereSql}`, params),
  ]);
  return {
    rows: rows.map((r) => ({ ...r, appointments_count: Number(r.appointments_count), total_spent: Number(r.total_spent) })),
    total: Number(count?.c ?? 0),
    page,
    pageSize,
  };
}

export async function getCustomer(id: number): Promise<CustomerRow | null> {
  return queryOne<CustomerRow>('SELECT * FROM customers WHERE id = ?', [id]);
}

export async function saveCustomer(data: z.infer<typeof customerSchema>, id?: number): Promise<number> {
  if (id) {
    const res = await execute(
      'UPDATE customers SET first_name = ?, last_name = ?, email = ?, phone = ?, address = ?, notes = ? WHERE id = ?',
      [data.firstName, data.lastName, data.email, data.phone || null, data.address || null, data.notes || null, id],
    );
    if (!res.affectedRows) throw new HttpError(404, 'Cliente no encontrado.');
    return id;
  }
  const res = await execute(
    'INSERT INTO customers (first_name, last_name, email, phone, address, notes) VALUES (?, ?, ?, ?, ?, ?)',
    [data.firstName, data.lastName, data.email, data.phone || null, data.address || null, data.notes || null],
  );
  return res.insertId;
}

/** Appointments keep a snapshot of the contact data, so deleting is safe. */
export async function deleteCustomer(id: number) {
  const res = await execute('DELETE FROM customers WHERE id = ?', [id]);
  if (!res.affectedRows) throw new HttpError(404, 'Cliente no encontrado.');
}
