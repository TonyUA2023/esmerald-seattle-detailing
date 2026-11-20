'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, XCircle, Flag, UserX, Mail, CalendarSync, Pencil, Trash2, RotateCcw } from 'lucide-react';
import s from './admin.module.css';
import { ApiError, Modal, adminFetch, errorMessage, useToast } from './ui';
import AppointmentForm, { type AppointmentFormInitial } from './AppointmentForm';
import type { PackageItem, SizeOption } from './PackagesManager';
import type { AddonItem } from './AddonsManager';

export default function AppointmentActions({
  id,
  status,
  hasCalendarEvent,
  calendarConfigured,
  initial,
  packages,
  sizes,
  addons,
}: {
  id: number;
  status: string;
  hasCalendarEvent: boolean;
  calendarConfigured: boolean;
  initial: AppointmentFormInitial;
  packages: PackageItem[];
  sizes: SizeOption[];
  addons: AddonItem[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  async function run(label: string, fn: () => Promise<unknown>, success: string) {
    setBusy(label);
    try {
      await fn();
      toast.show('success', success);
      router.refresh();
    } catch (err) {
      toast.show('error', errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  async function changeStatus(next: string, label: string) {
    if (next === 'cancelled' && !window.confirm('¿Confirmas cancelar esta cita? Se eliminará de Google Calendar.')) return;
    const notify =
      next === 'cancelled' || next === 'confirmed'
        ? window.confirm(next === 'cancelled' ? '¿Enviar correo de cancelación al cliente?' : '¿Enviar correo de confirmación al cliente?')
        : false;
    const patch = (ignoreCapacity: boolean) =>
      adminFetch<{ calendar: { ok: boolean; error?: string; skipped?: boolean } }>(`/api/admin/appointments/${id}`, {
        method: 'PATCH',
        body: { status: next, notifyCustomer: notify, ignoreCapacity },
      });
    await run(
      next,
      async () => {
        let res;
        try {
          res = await patch(false);
        } catch (err) {
          // Reactivating into a slot that is now taken: let the admin decide.
          if (err instanceof ApiError && err.status === 409 && window.confirm(`${err.message}\n\n¿Reactivarla de todos modos?`)) {
            res = await patch(true);
          } else {
            throw err;
          }
        }
        if (res.calendar && !res.calendar.ok && !res.calendar.skipped) {
          throw new Error(`Estado actualizado, pero Google Calendar falló: ${res.calendar.error}`);
        }
      },
      `Cita marcada como ${label}.`,
    );
  }

  async function remove() {
    if (!window.confirm('¿Eliminar definitivamente esta cita? Esta acción no se puede deshacer. (Para conservar el historial, mejor cancélala.)')) return;
    setBusy('delete');
    try {
      await adminFetch(`/api/admin/appointments/${id}`, { method: 'DELETE' });
      router.push('/admin/appointments');
      router.refresh();
    } catch (err) {
      toast.show('error', errorMessage(err));
      setBusy(null);
    }
  }

  const btn = `${s.btn} ${s.btnSecondary} ${s.btnSm}`;
  return (
    <>
      <div className={s.headerActions}>
        {status === 'pending' && (
          <>
            <button type="button" className={`${s.btn} ${s.btnPrimary} ${s.btnSm}`} disabled={!!busy} onClick={() => changeStatus('confirmed', 'confirmada')}>
              <CheckCircle2 size={15} /> Confirmar
            </button>
            <button type="button" className={btn} disabled={!!busy} onClick={() => run('resend', () => adminFetch(`/api/admin/appointments/${id}/resend`, { method: 'POST' }), 'Correo de confirmación reenviado.')}>
              <Mail size={15} /> Reenviar confirmación
            </button>
          </>
        )}
        {status === 'confirmed' && (
          <>
            <button type="button" className={`${s.btn} ${s.btnPrimary} ${s.btnSm}`} disabled={!!busy} onClick={() => changeStatus('completed', 'completada')}>
              <Flag size={15} /> Marcar completada
            </button>
            <button type="button" className={btn} disabled={!!busy} onClick={() => changeStatus('no_show', 'no asistió')}>
              <UserX size={15} /> No asistió
            </button>
          </>
        )}
        {(status === 'cancelled' || status === 'no_show' || status === 'completed') && (
          <button type="button" className={btn} disabled={!!busy} onClick={() => changeStatus('confirmed', 'confirmada')}>
            <RotateCcw size={15} /> Reactivar
          </button>
        )}
        {(status === 'confirmed' || status === 'completed') && calendarConfigured && (
          <button type="button" className={btn} disabled={!!busy} onClick={() => run('sync', () => adminFetch(`/api/admin/appointments/${id}/sync-calendar`, { method: 'POST' }), 'Sincronizado con Google Calendar.')}>
            <CalendarSync size={15} /> {hasCalendarEvent ? 'Re-sincronizar Calendar' : 'Enviar a Calendar'}
          </button>
        )}
        <button type="button" className={btn} disabled={!!busy} onClick={() => setEditOpen(true)}>
          <Pencil size={15} /> Editar
        </button>
        {status !== 'cancelled' && (
          <button type="button" className={`${s.btn} ${s.btnDanger} ${s.btnSm}`} disabled={!!busy} onClick={() => changeStatus('cancelled', 'cancelada')}>
            <XCircle size={15} /> Cancelar cita
          </button>
        )}
        <button type="button" className={`${s.btn} ${s.btnDanger} ${s.btnSm}`} disabled={!!busy} onClick={remove} aria-label="Eliminar cita">
          <Trash2 size={15} />
        </button>
      </div>
      <Modal title="Editar cita" open={editOpen} onClose={() => setEditOpen(false)} wide>
        <AppointmentForm
          packages={packages}
          sizes={sizes}
          addons={addons}
          initial={initial}
          onCancel={() => setEditOpen(false)}
          onSaved={() => {
            setEditOpen(false);
            toast.show('success', 'Cita actualizada.');
          }}
        />
      </Modal>
      {toast.node}
    </>
  );
}
