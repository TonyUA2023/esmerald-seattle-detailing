import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import s from '@/components/admin/admin.module.css';
import AppointmentForm from '@/components/admin/AppointmentForm';
import { loadAppointmentFormData } from '@/lib/server/admin-form-data';
import { getCustomer } from '@/lib/server/customers';

export const metadata: Metadata = { title: 'Nueva cita' };
export const dynamic = 'force-dynamic';

export default async function NewAppointmentPage({ searchParams }: { searchParams: Promise<{ customer?: string }> }) {
  const { customer } = await searchParams;
  const [data, preset] = await Promise.all([
    loadAppointmentFormData(),
    customer && Number(customer) > 0 ? getCustomer(Number(customer)) : Promise.resolve(null),
  ]);

  return (
    <>
      <Link href="/admin/appointments" className={s.backLink}><ChevronLeft size={15} /> Citas</Link>
      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle}>Nueva cita</h1>
          <p className={s.pageSubtitle}>Registra reservas tomadas por teléfono, WhatsApp o en persona.</p>
        </div>
      </div>
      {data.packages.length === 0 || data.sizes.length === 0 ? (
        <div className={`${s.alert} ${s.alertWarn}`}>
          Primero crea al menos un <Link href="/admin/packages" style={{ textDecoration: 'underline' }}>paquete</Link> y un{' '}
          <Link href="/admin/vehicle-sizes" style={{ textDecoration: 'underline' }}>tamaño de vehículo</Link>.
        </div>
      ) : (
        <div className={s.card} style={{ maxWidth: 900 }}>
          <AppointmentForm
            packages={data.packages}
            sizes={data.sizes}
            addons={data.addons}
            presetCustomer={
              preset
                ? { id: preset.id, first_name: preset.first_name, last_name: preset.last_name, email: preset.email, phone: preset.phone, address: preset.address }
                : null
            }
          />
        </div>
      )}
    </>
  );
}
