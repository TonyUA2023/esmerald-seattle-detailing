import 'server-only';
import { query, queryOne } from './db';
import type { AppointmentRow } from './appointments';
import { addDays, businessNow } from '@/lib/schedule';

export interface DashboardData {
  today: string;
  kpis: {
    appointmentsToday: number;
    upcoming7: number;
    pendingConfirmation: number;
    revenueMonth: number;
    revenuePrevMonth: number;
    completedRevenueMonth: number;
    avgTicketMonth: number;
    bookingsMonth: number;
    customersTotal: number;
    newCustomersMonth: number;
    cancellationRate30: number;
    calendarErrors: number;
  };
  monthly: { month: string; revenue: number; count: number }[];
  statusBreakdown: { status: string; count: number }[];
  topPackages: { name: string; count: number; revenue: number }[];
  vehicleSizes: { name: string; count: number }[];
  upcoming: AppointmentRow[];
  recent: AppointmentRow[];
}

function monthStart(dateKey: string, offsetMonths = 0): string {
  const [y, m] = dateKey.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + offsetMonths, 1));
  return d.toISOString().slice(0, 10);
}

const n = (v: unknown) => Number(v ?? 0);
const REVENUE_STATUSES = "status IN ('confirmed','completed')";

export async function getDashboardData(): Promise<DashboardData> {
  const today = businessNow().date;
  const thisMonth = monthStart(today);
  const nextMonth = monthStart(today, 1);
  const prevMonth = monthStart(today, -1);
  const sixMonthsAgo = monthStart(today, -5);
  const in7 = addDays(today, 7);
  const minus30 = addDays(today, -30);
  const minus90 = addDays(today, -90);

  const [
    todayRow,
    upcomingRow,
    pendingRow,
    revenueRow,
    prevRevenueRow,
    customersRow,
    newCustomersRow,
    cancelRow,
    calendarRow,
    monthlyRows,
    statusRows,
    packageRows,
    sizeRows,
    upcoming,
    recent,
  ] = await Promise.all([
    queryOne<{ c: number }>("SELECT COUNT(*) AS c FROM appointments WHERE appointment_date = ? AND status NOT IN ('cancelled','no_show')", [today]),
    queryOne<{ c: number }>("SELECT COUNT(*) AS c FROM appointments WHERE appointment_date BETWEEN ? AND ? AND status IN ('pending','confirmed')", [today, in7]),
    queryOne<{ c: number }>("SELECT COUNT(*) AS c FROM appointments WHERE status = 'pending' AND appointment_date >= ?", [today]),
    queryOne<{ total: number; completed: number; avg: number; c: number }>(
      `SELECT COALESCE(SUM(total),0) AS total,
              COALESCE(SUM(CASE WHEN status = 'completed' THEN total ELSE 0 END),0) AS completed,
              COALESCE(AVG(total),0) AS avg, COUNT(*) AS c
       FROM appointments WHERE appointment_date >= ? AND appointment_date < ? AND ${REVENUE_STATUSES}`,
      [thisMonth, nextMonth],
    ),
    queryOne<{ total: number }>(
      `SELECT COALESCE(SUM(total),0) AS total FROM appointments WHERE appointment_date >= ? AND appointment_date < ? AND ${REVENUE_STATUSES}`,
      [prevMonth, thisMonth],
    ),
    queryOne<{ c: number }>('SELECT COUNT(*) AS c FROM customers'),
    queryOne<{ c: number }>('SELECT COUNT(*) AS c FROM customers WHERE created_at >= ?', [`${thisMonth} 00:00:00`]),
    queryOne<{ cancelled: number; total: number }>(
      `SELECT COALESCE(SUM(CASE WHEN status IN ('cancelled','no_show') THEN 1 ELSE 0 END),0) AS cancelled, COUNT(*) AS total
       FROM appointments WHERE appointment_date BETWEEN ? AND ?`,
      [minus30, today],
    ),
    queryOne<{ c: number }>("SELECT COUNT(*) AS c FROM appointments WHERE calendar_error IS NOT NULL AND status IN ('confirmed','completed')"),
    query<{ month: string; revenue: number; c: number }>(
      `SELECT DATE_FORMAT(appointment_date, '%Y-%m') AS month, COALESCE(SUM(total),0) AS revenue, COUNT(*) AS c
       FROM appointments WHERE appointment_date >= ? AND appointment_date < ? AND ${REVENUE_STATUSES}
       GROUP BY month ORDER BY month`,
      [sixMonthsAgo, nextMonth],
    ),
    query<{ status: string; c: number }>(
      'SELECT status, COUNT(*) AS c FROM appointments WHERE appointment_date >= ? AND appointment_date < ? GROUP BY status',
      [thisMonth, nextMonth],
    ),
    query<{ name: string; c: number; revenue: number }>(
      `SELECT package_name AS name, COUNT(*) AS c, COALESCE(SUM(CASE WHEN ${REVENUE_STATUSES} THEN total ELSE 0 END),0) AS revenue
       FROM appointments WHERE appointment_date >= ? AND status NOT IN ('cancelled')
       GROUP BY package_name ORDER BY c DESC LIMIT 6`,
      [minus90],
    ),
    query<{ name: string; c: number }>(
      `SELECT vehicle_size_name AS name, COUNT(*) AS c FROM appointments
       WHERE appointment_date >= ? AND status NOT IN ('cancelled') GROUP BY vehicle_size_name ORDER BY c DESC`,
      [minus90],
    ),
    query<AppointmentRow>(
      `SELECT * FROM appointments WHERE appointment_date >= ? AND status IN ('pending','confirmed')
       ORDER BY appointment_date, start_time LIMIT 8`,
      [today],
    ),
    query<AppointmentRow>('SELECT * FROM appointments ORDER BY created_at DESC LIMIT 6'),
  ]);

  // Fill the 6-month series so months without bookings show as 0.
  const monthly: DashboardData['monthly'] = [];
  for (let i = -5; i <= 0; i++) {
    const key = monthStart(today, i).slice(0, 7);
    const row = monthlyRows.find((r) => r.month === key);
    monthly.push({ month: key, revenue: n(row?.revenue), count: n(row?.c) });
  }

  const cancelTotal = n(cancelRow?.total);
  return {
    today,
    kpis: {
      appointmentsToday: n(todayRow?.c),
      upcoming7: n(upcomingRow?.c),
      pendingConfirmation: n(pendingRow?.c),
      revenueMonth: n(revenueRow?.total),
      revenuePrevMonth: n(prevRevenueRow?.total),
      completedRevenueMonth: n(revenueRow?.completed),
      avgTicketMonth: n(revenueRow?.avg),
      bookingsMonth: n(revenueRow?.c),
      customersTotal: n(customersRow?.c),
      newCustomersMonth: n(newCustomersRow?.c),
      cancellationRate30: cancelTotal ? n(cancelRow?.cancelled) / cancelTotal : 0,
      calendarErrors: n(calendarRow?.c),
    },
    monthly,
    statusBreakdown: statusRows.map((r) => ({ status: r.status, count: n(r.c) })),
    topPackages: packageRows.map((r) => ({ name: r.name, count: n(r.c), revenue: n(r.revenue) })),
    vehicleSizes: sizeRows.map((r) => ({ name: r.name, count: n(r.c) })),
    upcoming,
    recent,
  };
}
