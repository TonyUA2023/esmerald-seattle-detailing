import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft, AlertTriangle, CheckCircle2 } from 'lucide-react';
import s from '@/components/admin/admin.module.css';
import AppointmentActions from '@/components/admin/AppointmentActions';
import { StatusBadge } from '@/components/admin/ui';
import { formatDateLongEs, formatDateTimeUtc, money } from '@/components/admin/labels';
import { getAppointment } from '@/lib/server/appointments';
import { loadAppointmentFormData } from '@/lib/server/admin-form-data';
import { isCalendarConfigured } from '@/lib/server/google-calendar';
import { formatDuration, formatSlot } from '@/lib/schedule';

export const metadata: Metadata = { title: 'Detalle de cita' };
export const dynamic = 'force-dynamic';

export default async function AppointmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ warn?: string; created?: string }>;
}) {
  const { id: rawId } = await params;
  const { warn, created } = await searchParams;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [a, formData] = await Promise.all([getAppointment(id), loadAppointmentFormData()]);
  if (!a) notFound();
  const calendarConfigured = isCalendarConfigured();
  const time = a.start_time.slice(0, 5);

  return (
    <>
      <Link href="/admin/appointments" className={s.backLink}><ChevronLeft size={15} /> Citas</Link>
      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            Cita {a.code} <StatusBadge status={a.status} />
          </h1>
          <p className={s.pageSubtitle}>{formatDateLongEs(a.appointment_date)} · {formatSlot(time)} · {a.customer_name}</p>
        </div>
        <AppointmentActions
          id={a.id}
          status={a.status}
          hasCalendarEvent={Boolean(a.google_event_id)}
          calendarConfigured={calendarConfigured}
          packages={formData.packages}
          sizes={formData.sizes}
          addons={formData.addons}
          initial={{
            id: a.id,
            customerName: a.customer_name,
            customerEmail: a.customer_email,
            customerPhone: a.customer_phone ?? '',
            address: a.address,
            notes: a.notes ?? '',
            adminNotes: a.admin_notes ?? '',
            packageId: a.package_id,
            vehicleSizeId: a.vehicle_size_id,
            addonIds: a.addons.map((x) => x.addon_id).filter((x): x is number => x !== null),
            date: a.appointment_date,
            time,
            total: Number(a.total),
          }}
        />
      </div>

      {created && <div className={`${s.alert} ${s.alertSuccess}`} style={{ marginBottom: 16 }}><CheckCircle2 size={18} /> Cita creada correctamente.</div>}
      {warn && <div className={`${s.alert} ${s.alertWarn}`} style={{ marginBottom: 16 }}><AlertTriangle size={18} /> Cita creada, con advertencias: {warn}.</div>}
      {a.status === 'pending' && (
        <div className={`${s.alert} ${s.alertWarn}`} style={{ marginBottom: 16 }}>
          <AlertTriangle size={18} />
          <span>
            Esperando que el cliente confirme su correo
            {a.confirmation_expires_at ? ` (el enlace vence el ${formatDateTimeUtc(a.confirmation_expires_at)})` : ''}. Puedes confirmarla manualmente si ya hablaste con el cliente.
          </span>
        </div>
      )}
      {a.calendar_error && (
        <div className={`${s.alert} ${s.alertError}`} style={{ marginBottom: 16 }}>
          <AlertTriangle size={18} /> Error de Google Calendar: {a.calendar_error}
        </div>
      )}

      <div className={s.grid2}>
        <section className={s.card}>
          <h2 className={s.cardTitle} style={{ marginBottom: 14 }}>Servicio</h2>
          <dl className={s.dl}>
            <dt>Paquete</dt><dd>{a.package_name}</dd>
            <dt>Vehículo</dt><dd>{a.vehicle_size_name}</dd>
            <dt>Fecha</dt><dd>{formatDateLongEs(a.appointment_date)}</dd>
            <dt>Llegada</dt><dd>{formatSlot(time)} · bloquea {formatDuration(a.duration_minutes)}</dd>
            <dt>Dirección</dt>
            <dd>
              <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a.address)}`} target="_blank" rel="noopener noreferrer" className={s.rowLink}>{a.address}</a>
            </dd>
            <dt>Agua</dt><dd>{a.water_access || '—'}</dd>
            <dt>Electricidad</dt><dd>{a.power_access || '—'}</dd>
            <dt>Notas del cliente</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{a.notes || '—'}</dd>
            <dt>Notas internas</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{a.admin_notes || '—'}</dd>
          </dl>
        </section>

        <div className={s.stack}>
          <section className={s.card}>
            <h2 className={s.cardTitle} style={{ marginBottom: 14 }}>Cliente</h2>
            <dl className={s.dl}>
              <dt>Nombre</dt>
              <dd>{a.customer_id ? <Link className={s.rowLink} href={`/admin/customers/${a.customer_id}`}>{a.customer_name}</Link> : a.customer_name}</dd>
              <dt>Correo</dt><dd><a className={s.rowLink} href={`mailto:${a.customer_email}`}>{a.customer_email}</a></dd>
              <dt>Teléfono</dt><dd>{a.customer_phone ? <a className={s.rowLink} href={`tel:${a.customer_phone}`}>{a.customer_phone}</a> : '—'}</dd>
              <dt>Correo verificado</dt><dd>{a.email_verified_at ? `Sí · ${formatDateTimeUtc(a.email_verified_at)}` : 'No'}</dd>
            </dl>
          </section>

          <section className={s.card}>
            <h2 className={s.cardTitle} style={{ marginBottom: 14 }}>Precio</h2>
            <table className={`${s.table} ${s.compactTable}`}>
              <tbody>
                <tr><td>{a.package_name} ({a.vehicle_size_name})</td><td className={s.num}>{money(Number(a.base_price))}</td></tr>
                {a.addons.map((x) => (
                  <tr key={x.id}><td>+ {x.name}</td><td className={s.num}>{money(Number(x.price))}</td></tr>
                ))}
                {Number(a.total) !== Number(a.base_price) + Number(a.addons_total) && (
                  <tr><td className={s.cellMuted}>Ajuste manual</td><td className={s.num}>{money(Number(a.total) - Number(a.base_price) - Number(a.addons_total))}</td></tr>
                )}
                <tr><td><strong>Total</strong></td><td className={s.num}><strong>{money(Number(a.total))}</strong></td></tr>
              </tbody>
            </table>
          </section>

          <section className={s.card}>
            <h2 className={s.cardTitle} style={{ marginBottom: 14 }}>Registro</h2>
            <dl className={s.dl}>
              <dt>Origen</dt><dd>{a.source === 'website' ? 'Sitio web' : 'Panel admin'}</dd>
              <dt>Creada</dt><dd>{formatDateTimeUtc(a.created_at)}</dd>
              <dt>Actualizada</dt><dd>{formatDateTimeUtc(a.updated_at)}</dd>
              <dt>Google Calendar</dt>
              <dd>{!calendarConfigured ? 'No configurado' : a.google_event_id ? `Sincronizada · ${formatDateTimeUtc(a.calendar_synced_at)}` : 'Sin evento'}</dd>
              {a.cancelled_at && (<><dt>Cancelada</dt><dd>{formatDateTimeUtc(a.cancelled_at)}</dd></>)}
              {a.completed_at && (<><dt>Completada</dt><dd>{formatDateTimeUtc(a.completed_at)}</dd></>)}
            </dl>
          </section>
        </div>
      </div>
    </>
  );
}
