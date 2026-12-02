import type { Metadata } from 'next';
import s from '@/components/admin/admin.module.css';
import { BookingSettingsForm, PasswordForm, TestEmailForm } from '@/components/admin/SettingsForms';
import { requireAdminPage } from '@/lib/server/auth';
import { getSettings } from '@/lib/server/settings';
import { companyEmail, isEmailConfigured } from '@/lib/server/email';
import { isCalendarConfigured } from '@/lib/server/google-calendar';
import { SITE_URL } from '@/lib/site';

export const metadata: Metadata = { title: 'Configuración' };
export const dynamic = 'force-dynamic';

function Integration({ ok, name, detail, help }: { ok: boolean; name: string; detail: string; help: string }) {
  return (
    <div className={s.integration}>
      <div>
        <div className={s.cellStrong} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className={`${s.dot} ${ok ? s.dotOk : s.dotOff}`} aria-hidden /> {name}
        </div>
        <div className={s.cellMuted}>{ok ? detail : help}</div>
      </div>
      <span className={`${s.badge} ${ok ? s.badge_confirmed : s.badge_inactive}`}>{ok ? 'Conectado' : 'No configurado'}</span>
    </div>
  );
}

export default async function SettingsPage() {
  const [settings, admin] = await Promise.all([getSettings(), requireAdminPage()]);
  const calendarId = process.env.GOOGLE_CALENDAR_ID;

  return (
    <>
      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle}>Configuración</h1>
          <p className={s.pageSubtitle}>Reglas de la agenda, integraciones y seguridad.</p>
        </div>
      </div>

      <div className={s.grid2} style={{ alignItems: 'start' }}>
        <div className={s.stack}>
          <section className={s.card}>
            <h2 className={s.cardTitle}>Reglas de la agenda</h2>
            <p className={s.cardSubtitle} style={{ marginBottom: 14 }}>Controlan qué horarios ve el cliente al reservar. Horario de atención: 8:00 AM – 10:00 PM (hora de Seattle).</p>
            <BookingSettingsForm initial={settings} />
          </section>
          <section className={s.card}>
            <h2 className={s.cardTitle} style={{ marginBottom: 14 }}>Cambiar contraseña</h2>
            <PasswordForm />
          </section>
        </div>

        <section className={s.card}>
          <h2 className={s.cardTitle}>Integraciones</h2>
          <p className={s.cardSubtitle} style={{ marginBottom: 14 }}>Se configuran con variables de entorno en el servidor (ver <span className={s.mono}>.env.example</span>).</p>
          <div className={s.integrationList}>
            <Integration ok name="Base de datos MySQL" detail="Conectada" help="" />
            <Integration
              ok={isEmailConfigured()}
              name="Correo (Brevo)"
              detail={`Notificaciones a ${companyEmail()}`}
              help="Define BREVO_API_KEY para enviar el correo de confirmación a los clientes."
            />
            <Integration
              ok={isCalendarConfigured()}
              name="Google Calendar"
              detail={`Calendario: ${calendarId}`}
              help="Define GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY y GOOGLE_CALENDAR_ID, y comparte el calendario con la cuenta de servicio."
            />
          </div>
          <h3 className={s.cardTitle} style={{ margin: '20px 0 8px', fontSize: '0.9rem' }}>Flujo de una reserva web</h3>
          <ol style={{ paddingLeft: 18, fontSize: '0.875rem', color: '#374151', lineHeight: 1.7 }}>
            <li>El cliente reserva → la cita queda <strong>Pendiente</strong> y el horario se reserva por 72 h.</li>
            <li>Recibe un correo con el enlace <span className={s.mono}>{SITE_URL}/booking/confirm</span>.</li>
            <li>Al confirmar → pasa a <strong>Confirmada</strong>, se crea el evento en Google Calendar y se le envía la confirmación.</li>
            <li>Si no confirma en 72 h, el horario se libera automáticamente.</li>
          </ol>
          {isEmailConfigured() && (
            <>
              <h3 className={s.cardTitle} style={{ margin: '20px 0 8px', fontSize: '0.9rem' }}>Probar el envío de correos</h3>
              <TestEmailForm defaultTo={admin.email} />
            </>
          )}
        </section>
      </div>
    </>
  );
}
