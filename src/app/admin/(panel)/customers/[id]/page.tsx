import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft, PlusCircle } from 'lucide-react';
import s from '@/components/admin/admin.module.css';
import CustomerEditor from '@/components/admin/CustomerEditor';
import { StatusBadge } from '@/components/admin/ui';
import { formatDate, formatDateTimeUtc, money } from '@/components/admin/labels';
import { getCustomer } from '@/lib/server/customers';
import { listAppointments } from '@/lib/server/appointments';
import { formatSlot } from '@/lib/schedule';

export const metadata: Metadata = { title: 'Cliente' };
export const dynamic = 'force-dynamic';

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [customer, history] = await Promise.all([getCustomer(id), listAppointments({ customerId: id, pageSize: 200 })]);
  if (!customer) notFound();

  const billable = history.rows.filter((a) => a.status === 'confirmed' || a.status === 'completed');
  const spent = billable.reduce((sum, a) => sum + Number(a.total), 0);

  return (
    <>
      <Link href="/admin/customers" className={s.backLink}><ChevronLeft size={15} /> Clientes</Link>
      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle}>{customer.first_name} {customer.last_name}</h1>
          <p className={s.pageSubtitle}>Cliente desde {formatDateTimeUtc(customer.created_at)}</p>
        </div>
        <div className={s.headerActions}>
          <Link href={`/admin/appointments/new?customer=${customer.id}`} className={`${s.btn} ${s.btnPrimary}`}><PlusCircle size={16} /> Nueva cita</Link>
          <CustomerEditor customer={customer} appointmentsCount={history.total} />
        </div>
      </div>

      <div className={s.kpiGrid}>
        <div className={s.kpi}><div className={s.kpiLabel}>Citas totales</div><div className={s.kpiValue}>{history.total}</div></div>
        <div className={s.kpi}><div className={s.kpiLabel}>Total gastado</div><div className={s.kpiValue}>{money(spent)}</div><div className={s.kpiHint}>Confirmadas + completadas</div></div>
        <div className={s.kpi}><div className={s.kpiLabel}>Ticket promedio</div><div className={s.kpiValue}>{money(billable.length ? spent / billable.length : 0)}</div></div>
        <div className={s.kpi}><div className={s.kpiLabel}>Canceladas</div><div className={s.kpiValue}>{history.rows.filter((a) => a.status === 'cancelled').length}</div></div>
      </div>

      <div className={s.grid2} style={{ alignItems: 'start' }}>
        <section className={s.card}>
          <h2 className={s.cardTitle} style={{ marginBottom: 14 }}>Datos de contacto</h2>
          <dl className={s.dl}>
            <dt>Correo</dt><dd><a className={s.rowLink} href={`mailto:${customer.email}`}>{customer.email}</a></dd>
            <dt>Teléfono</dt><dd>{customer.phone ? <a className={s.rowLink} href={`tel:${customer.phone}`}>{customer.phone}</a> : '—'}</dd>
            <dt>Dirección</dt><dd>{customer.address || '—'}</dd>
            <dt>Notas</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{customer.notes || '—'}</dd>
          </dl>
        </section>
        <section className={s.card}>
          <h2 className={s.cardTitle} style={{ marginBottom: 14 }}>Historial de citas</h2>
          {history.rows.length === 0 ? (
            <div className={s.empty}>Este cliente aún no tiene citas.</div>
          ) : (
            <div className={s.tableWrap}>
              <table className={`${s.table} ${s.compactTable}`}>
                <thead><tr><th>Fecha</th><th>Servicio</th><th>Estado</th><th className={s.num}>Total</th></tr></thead>
                <tbody>
                  {history.rows.map((a) => (
                    <tr key={a.id}>
                      <td><Link className={s.rowLink} href={`/admin/appointments/${a.id}`}>{formatDate(a.appointment_date)}</Link><div className={s.cellMuted}>{formatSlot(a.start_time.slice(0, 5))}</div></td>
                      <td>{a.package_name}<div className={s.cellMuted}>{a.vehicle_size_name}</div></td>
                      <td><StatusBadge status={a.status} /></td>
                      <td className={s.num}>{money(Number(a.total))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
