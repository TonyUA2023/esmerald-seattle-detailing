import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarCheck, CalendarClock, MailWarning, DollarSign, Users, Receipt, AlertTriangle, PlusCircle } from 'lucide-react';
import s from '@/components/admin/admin.module.css';
import { getDashboardData } from '@/lib/server/dashboard';
import { isEmailConfigured } from '@/lib/server/email';
import { isCalendarConfigured } from '@/lib/server/google-calendar';
import { formatSlot } from '@/lib/schedule';
import { StatusBadge } from '@/components/admin/ui';
import { STATUS_LABELS, formatDateLongEs, plural } from '@/components/admin/labels';

export const metadata: Metadata = { title: 'Dashboard' };
export const dynamic = 'force-dynamic';

const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
const MONTHS_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const monthLabel = (key: string) => `${MONTHS_ES[Number(key.slice(5, 7)) - 1]} ${key.slice(2, 4)}`;

function Kpi({ icon: Icon, label, value, hint }: { icon: typeof Users; label: string; value: string; hint?: React.ReactNode }) {
  return (
    <div className={s.kpi}>
      <div className={s.kpiLabel}><Icon size={16} />{label}</div>
      <div className={s.kpiValue}>{value}</div>
      {hint && <div className={s.kpiHint}>{hint}</div>}
    </div>
  );
}

function BarList({ rows, format }: { rows: { name: string; value: number; extra?: string }[]; format: (n: number) => string }) {
  if (!rows.length) return <div className={s.empty}>Aún no hay datos para este periodo.</div>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className={s.barList}>
      {rows.map((r) => (
        <div key={r.name} className={s.barRow}>
          <div className={s.barMeta}>
            <span className={s.barName}>{r.name}</span>
            <span className={s.barValue}>{format(r.value)}{r.extra ? <span className={s.cellMuted}> · {r.extra}</span> : null}</span>
          </div>
          <div className={s.barTrack}><div className={s.bar} style={{ width: `${(r.value / max) * 100}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

export default async function DashboardPage() {
  let data: Awaited<ReturnType<typeof getDashboardData>>;
  try {
    data = await getDashboardData();
  } catch (err) {
    console.error('[dashboard]', err);
    return (
      <div className={`${s.alert} ${s.alertError}`}>
        <AlertTriangle size={18} /> No se pudo cargar el dashboard. Verifica la conexión con la base de datos y que ejecutaste <code>npm run db:setup</code>.
      </div>
    );
  }
  const { kpis } = data;
  const delta = kpis.revenuePrevMonth > 0 ? (kpis.revenueMonth - kpis.revenuePrevMonth) / kpis.revenuePrevMonth : null;
  const maxMonthly = Math.max(...data.monthly.map((m) => m.revenue), 1);
  const statusOrder = ['pending', 'confirmed', 'completed', 'cancelled', 'no_show'];

  return (
    <>
      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle}>Dashboard general</h1>
          <p className={s.pageSubtitle}>Hoy es {formatDateLongEs(data.today)} (hora de Seattle)</p>
        </div>
        <div className={s.headerActions}>
          <Link href="/admin/appointments" className={`${s.btn} ${s.btnSecondary}`}>Ver agenda</Link>
          <Link href="/admin/appointments/new" className={`${s.btn} ${s.btnPrimary}`}><PlusCircle size={16} /> Nueva cita</Link>
        </div>
      </div>

      {(!isEmailConfigured() || !isCalendarConfigured() || kpis.calendarErrors > 0) && (
        <div className={`${s.alert} ${s.alertWarn}`} style={{ marginBottom: 16 }}>
          <AlertTriangle size={18} />
          <span>
            {!isEmailConfigured() && 'El envío de correos (Brevo) no está configurado: los clientes no recibirán el enlace de confirmación. '}
            {!isCalendarConfigured() && 'Google Calendar no está configurado: las citas no se agregarán al calendario. '}
            {kpis.calendarErrors > 0 && `${kpis.calendarErrors} cita(s) confirmadas no se pudieron sincronizar con Google Calendar. `}
            <Link href="/admin/settings" style={{ textDecoration: 'underline' }}>Ver configuración</Link>
          </span>
        </div>
      )}

      <div className={`${s.kpiGrid} ${s.kpiGrid3}`}>
        <Kpi icon={CalendarCheck} label="Citas de hoy" value={String(kpis.appointmentsToday)} hint={`${kpis.upcoming7} en los próximos 7 días`} />
        <Kpi
          icon={MailWarning}
          label="Pendientes de confirmar"
          value={String(kpis.pendingConfirmation)}
          hint={<Link href="/admin/appointments?status=pending" style={{ textDecoration: 'underline' }}>Revisar pendientes</Link>}
        />
        <Kpi
          icon={DollarSign}
          label="Ingresos del mes"
          value={money(kpis.revenueMonth)}
          hint={
            delta === null ? 'Confirmadas + completadas' : (
              <>
                <span className={delta >= 0 ? s.deltaUp : s.deltaDown}>{delta >= 0 ? '▲' : '▼'} {Math.abs(delta * 100).toFixed(0)}%</span> vs. mes anterior
              </>
            )
          }
        />
        <Kpi icon={Receipt} label="Ticket promedio" value={money(kpis.avgTicketMonth)} hint={`${plural(kpis.bookingsMonth, 'cita', 'citas')} este mes · ${money(kpis.completedRevenueMonth)} cobrado`} />
        <Kpi icon={Users} label="Clientes" value={String(kpis.customersTotal)} hint={`+${kpis.newCustomersMonth} nuevos este mes`} />
        <Kpi icon={CalendarClock} label="Cancelación (30 días)" value={`${(kpis.cancellationRate30 * 100).toFixed(0)}%`} hint="Canceladas + no asistió" />
      </div>

      <div className={s.grid2} style={{ marginBottom: 16 }}>
        <section className={s.card} aria-labelledby="rev-title">
          <div className={s.cardHeader}>
            <div>
              <h2 id="rev-title" className={s.cardTitle}>Ingresos por mes</h2>
              <p className={s.cardSubtitle}>Últimos 6 meses · citas confirmadas y completadas</p>
            </div>
          </div>
          <div className={s.columnChart} role="img" aria-label="Gráfico de ingresos por mes">
            {data.monthly.map((m) => (
              <div key={m.month} className={s.columnSlot} tabIndex={0}>
                <span className={s.tooltip}>{monthLabel(m.month)}: {money(m.revenue)} · {m.count} citas</span>
                {m.revenue > 0 && <span className={s.columnValue}>{money(m.revenue)}</span>}
                <div className={s.column} style={{ height: `${(m.revenue / maxMonthly) * 80}%` }} />
              </div>
            ))}
          </div>
          <div className={s.columnLabels}>
            {data.monthly.map((m) => <span key={m.month}>{monthLabel(m.month)}</span>)}
          </div>
          <details className={s.tableToggle}>
            <summary>Ver como tabla</summary>
            <table className={`${s.table} ${s.compactTable}`} style={{ marginTop: 8 }}>
              <thead><tr><th>Mes</th><th className={s.num}>Citas</th><th className={s.num}>Ingresos</th></tr></thead>
              <tbody>
                {data.monthly.map((m) => (
                  <tr key={m.month}><td>{monthLabel(m.month)}</td><td className={s.num}>{m.count}</td><td className={s.num}>{money(m.revenue)}</td></tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>

        <section className={s.card}>
          <div className={s.cardHeader}>
            <div>
              <h2 className={s.cardTitle}>Citas por estado</h2>
              <p className={s.cardSubtitle}>Mes actual</p>
            </div>
          </div>
          <BarList
            format={(n) => String(n)}
            rows={statusOrder
              .map((st) => ({ name: STATUS_LABELS[st], value: data.statusBreakdown.find((r) => r.status === st)?.count ?? 0 }))
              .filter((r) => r.value > 0)}
          />
        </section>
      </div>

      <div className={s.grid2} style={{ marginBottom: 16 }}>
        <section className={s.card}>
          <div className={s.cardHeader}>
            <div>
              <h2 className={s.cardTitle}>Paquetes más reservados</h2>
              <p className={s.cardSubtitle}>Últimos 90 días</p>
            </div>
          </div>
          <BarList format={(n) => plural(n, 'cita', 'citas')} rows={data.topPackages.map((p) => ({ name: p.name, value: p.count, extra: money(p.revenue) }))} />
        </section>
        <section className={s.card}>
          <div className={s.cardHeader}>
            <div>
              <h2 className={s.cardTitle}>Tamaños de vehículo</h2>
              <p className={s.cardSubtitle}>Últimos 90 días</p>
            </div>
          </div>
          <BarList format={(n) => plural(n, 'cita', 'citas')} rows={data.vehicleSizes.map((v) => ({ name: v.name, value: v.count }))} />
        </section>
      </div>

      <div className={s.grid2}>
        <section className={s.card}>
          <div className={s.cardHeader}>
            <h2 className={s.cardTitle}>Próximas citas</h2>
            <Link href="/admin/appointments?view=upcoming" className={`${s.btn} ${s.btnSecondary} ${s.btnSm}`}>Ver todas</Link>
          </div>
          {data.upcoming.length === 0 ? (
            <div className={s.empty}>No hay citas próximas.</div>
          ) : (
            <div className={s.tableWrap}>
              <table className={`${s.table} ${s.compactTable}`}>
                <thead><tr><th>Fecha</th><th>Cliente</th><th>Estado</th><th className={s.num}>Total</th></tr></thead>
                <tbody>
                  {data.upcoming.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <Link className={s.rowLink} href={`/admin/appointments/${a.id}`}>{a.appointment_date.slice(5).replace('-', '/')}</Link>
                        <div className={s.cellMuted}>{formatSlot(a.start_time.slice(0, 5))}</div>
                      </td>
                      <td><div className={s.cellStrong}>{a.customer_name}</div><div className={s.cellMuted}>{a.package_name}</div></td>
                      <td><StatusBadge status={a.status} /></td>
                      <td className={s.num}>{money(Number(a.total))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className={s.card}>
          <div className={s.cardHeader}>
            <h2 className={s.cardTitle}>Reservas recientes</h2>
            <Link href="/admin/appointments?sort=recent" className={`${s.btn} ${s.btnSecondary} ${s.btnSm}`}>Ver todas</Link>
          </div>
          {data.recent.length === 0 ? (
            <div className={s.empty}>Aún no hay reservas. Cuando un cliente reserve desde la web aparecerá aquí.</div>
          ) : (
            <div className={s.tableWrap}>
              <table className={`${s.table} ${s.compactTable}`}>
                <thead><tr><th>Código</th><th>Cliente</th><th>Origen</th><th>Estado</th></tr></thead>
                <tbody>
                  {data.recent.map((a) => (
                    <tr key={a.id}>
                      <td><Link className={s.rowLink} href={`/admin/appointments/${a.id}`}>{a.code}</Link></td>
                      <td><div className={s.cellStrong}>{a.customer_name}</div><div className={s.cellMuted}>{a.customer_email}</div></td>
                      <td className={s.cellMuted}>{a.source === 'website' ? 'Web' : 'Admin'}</td>
                      <td><StatusBadge status={a.status} /></td>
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
