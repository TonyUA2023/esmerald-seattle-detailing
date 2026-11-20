import type { Metadata } from 'next';
import Link from 'next/link';
import styles from './confirm.module.css';
import ConfirmButton from './ConfirmButton';
import { getAppointmentByToken, toEmailAppointment } from '@/lib/server/appointments';
import { googleCalendarTemplateUrl } from '@/lib/server/email';
import { isDbConfigured } from '@/lib/server/db';
import { formatDateLong, formatDuration, formatSlot } from '@/lib/schedule';
import { BUSINESS } from '@/lib/site';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Confirm your appointment',
  robots: { index: false, follow: false },
};

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <div className={styles.header}>
          <Link href="/" className={styles.brand}>
            Esmerald<span>Apex</span>
          </Link>
        </div>
        <div className={styles.body}>{children}</div>
      </div>
    </main>
  );
}

export default async function ConfirmPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token: rawToken } = await searchParams;
  const token = typeof rawToken === 'string' ? rawToken : '';

  let appointment = null;
  let loadError = false;
  if (token && isDbConfigured()) {
    try {
      appointment = await getAppointmentByToken(token);
    } catch (err) {
      console.error('[confirm page]', (err as Error).message);
      loadError = true;
    }
  }

  if (loadError) {
    return (
      <Shell>
        <h1 className={styles.title}>We&apos;ll be right back</h1>
        <div className={`${styles.status} ${styles.warning}`}>We couldn&apos;t load your appointment right now. Please try again in a few minutes.</div>
        <p className={styles.small}>Questions? Call us at <a href={`tel:${BUSINESS.phone}`}>{BUSINESS.phoneDisplay}</a></p>
      </Shell>
    );
  }

  if (!appointment) {
    return (
      <Shell>
        <h1 className={styles.title}>Link not valid</h1>
        <div className={`${styles.status} ${styles.error}`}>This confirmation link is invalid or has been replaced by a newer one. Please use the latest email we sent you.</div>
        <Link className={styles.btn} href="/services">Book an appointment</Link>
        <p className={styles.small}>Questions? Call us at <a href={`tel:${BUSINESS.phone}`}>{BUSINESS.phoneDisplay}</a></p>
      </Shell>
    );
  }

  const a = toEmailAppointment(appointment);
  const alreadyDone = appointment.status === 'confirmed' || appointment.status === 'completed';
  const cancelled = appointment.status === 'cancelled' || appointment.status === 'no_show';

  return (
    <Shell>
      <h1 className={styles.title}>{alreadyDone ? 'Appointment confirmed' : 'Confirm your appointment'}</h1>
      <p className={styles.lead}>
        {alreadyDone
          ? 'Your appointment is confirmed. Here are the details:'
          : `Hi ${a.customerName.split(' ')[0]}, please review the details and confirm to secure your time slot.`}
      </p>
      <table className={styles.summary}>
        <tbody>
          <tr><td>Confirmation #</td><td>{a.code}</td></tr>
          <tr><td>Date</td><td>{formatDateLong(a.date)}</td></tr>
          <tr><td>Arrival window</td><td>{formatSlot(a.time)} · approx. {formatDuration(a.durationMinutes)}</td></tr>
          <tr><td>Package</td><td>{a.packageName}</td></tr>
          <tr><td>Vehicle size</td><td>{a.vehicleSizeName}</td></tr>
          {a.addons.length > 0 && (
            <tr><td>Add-ons</td><td>{a.addons.map((x) => x.name).join(', ')}</td></tr>
          )}
          <tr><td>Address</td><td>{a.address}</td></tr>
          <tr><td>Estimated total</td><td className={styles.total}>${a.total.toFixed(2)}</td></tr>
        </tbody>
      </table>

      {cancelled ? (
        <>
          <div className={`${styles.status} ${styles.warning}`}>This appointment was cancelled.</div>
          <Link className={styles.btn} href="/services">Book a new appointment</Link>
        </>
      ) : alreadyDone ? (
        <a className={styles.btn} href={googleCalendarTemplateUrl(a)} target="_blank" rel="noopener noreferrer">Add to my Google Calendar</a>
      ) : (
        <ConfirmButton token={token} calendarUrl={googleCalendarTemplateUrl(a)} />
      )}
      <p className={styles.small}>Need to change something? Call us at <a href={`tel:${BUSINESS.phone}`}>{BUSINESS.phoneDisplay}</a></p>
    </Shell>
  );
}
