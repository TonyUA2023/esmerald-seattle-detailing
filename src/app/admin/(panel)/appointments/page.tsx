import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { PlusCircle } from 'lucide-react';
import s from '@/components/admin/admin.module.css';
import AppointmentFilters from '@/components/admin/AppointmentFilters';
import { StatusBadge } from '@/components/admin/ui';
import { formatDate, money } from '@/components/admin/labels';
import { listAppointments } from '@/lib/server/appointments';
import { businessNow, formatSlot } from '@/lib/schedule';

export const metadata: Metadata = { title: 'Citas' };
export const dynamic = 'force-dynamic';

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);

export default async function AppointmentsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const status = one(sp.status);
  const q = one(sp.q);
  const from = one(sp.from);
  const to = one(sp.to);
  const sort = one(sp.sort) === 'recent' ? 'recent' : 'upcoming';
  const page = Math.max(1, Number(one(sp.page)) || 1);
  // Default view: upcoming appointments (today onward), soonest first.
  const upcomingView = !status && one(sp.view) !== 'all' && !from && !to && !q && sort !== 'recent';

  const result = await listAppointments({
    status,
    search: q,
    from: upcomingView ? businessNow().date : from,
    to,
    sort: upcomingView ? 'soonest' : sort,
    page,
    pageSize: 25,
  });
  const rows = result.rows;
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));

  const pageHref = (p: number) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === 'string') next.set(k, v);
    next.set('page', String(p));
    return `/admin/appointments?${next.toString()}`;
  };

  return (
    <>
      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle}>Citas</h1>
          <p className={s.pageSubtitle}>{result.total} cita(s) {upcomingView ? 'desde hoy' : 'encontradas'}</p>
        </div>
        <Link href="/admin/appointments/new" className={`${s.btn} ${s.btnPrimary}`}><PlusCircle size={16} /> Nueva cita</Link>
      </div>

      <Suspense>
        <AppointmentFilters />
      </Suspense>

      <div className={s.tableWrap}>
        <table className={s.table}>
          <thead>
            <tr>
              <th>Fecha y hora</th>
              <th>Cliente</th>
              <th>Servicio</th>
              <th>Estado</th>
              <th>Calendar</th>
              <th className={s.num}>Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={6} className={s.empty}>No hay citas con estos filtros.</td></tr>
            )}
            {rows.map((a) => (
              <tr key={a.id}>
                <td>
                  <Link className={s.rowLink} href={`/admin/appointments/${a.id}`}>{formatDate(a.appointment_date)}</Link>
                  <div className={s.cellMuted}>{formatSlot(a.start_time.slice(0, 5))} · {a.code}</div>
                </td>
                <td>
                  <div className={s.cellStrong}>{a.customer_name}</div>
                  <div className={s.cellMuted}>{a.customer_email}{a.customer_phone ? ` · ${a.customer_phone}` : ''}</div>
                </td>
                <td>
                  <div>{a.package_name}</div>
                  <div className={s.cellMuted}>{a.vehicle_size_name}</div>
                </td>
                <td><StatusBadge status={a.status} /></td>
                <td className={s.cellMuted}>{a.google_event_id ? '✓ Sincronizada' : a.calendar_error ? '⚠ Error' : '—'}</td>
                <td className={s.num}><strong>{money(Number(a.total))}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className={s.pagination}>
          <span>Página {result.page} de {pages}</span>
          <div className={s.headerActions}>
            {result.page > 1 && <Link className={`${s.btn} ${s.btnSecondary} ${s.btnSm}`} href={pageHref(result.page - 1)}>Anterior</Link>}
            {result.page < pages && <Link className={`${s.btn} ${s.btnSecondary} ${s.btnSm}`} href={pageHref(result.page + 1)}>Siguiente</Link>}
          </div>
        </div>
      )}
    </>
  );
}
