'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import s from './admin.module.css';
import { Field, adminFetch, errorMessage, useToast } from './ui';

interface Settings {
  bookingCapacity: number;
  minLeadHours: number;
  maxDaysAhead: number;
  blockOverlapping: boolean;
}

export function BookingSettingsForm({ initial }: { initial: Settings }) {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState({
    bookingCapacity: String(initial.bookingCapacity),
    minLeadHours: String(initial.minLeadHours),
    maxDaysAhead: String(initial.maxDaysAhead),
    blockOverlapping: initial.blockOverlapping,
  });
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await adminFetch('/api/admin/settings', {
        method: 'PUT',
        body: {
          bookingCapacity: Number(form.bookingCapacity),
          minLeadHours: Number(form.minLeadHours),
          maxDaysAhead: Number(form.maxDaysAhead),
          blockOverlapping: form.blockOverlapping,
        },
      });
      toast.show('success', 'Configuración guardada.');
      router.refresh();
    } catch (err) {
      toast.show('error', errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className={s.form} onSubmit={save}>
      <div className={s.formGrid}>
        <Field label="Equipos / vans simultáneos" hint="Cuántas citas pueden ocurrir al mismo tiempo">
          <input className={s.input} type="number" min={1} max={50} value={form.bookingCapacity} onChange={(e) => setForm({ ...form, bookingCapacity: e.target.value })} required />
        </Field>
        <Field label="Anticipación mínima (horas)" hint="Para reservas del mismo día">
          <input className={s.input} type="number" min={0} max={240} step="0.5" value={form.minLeadHours} onChange={(e) => setForm({ ...form, minLeadHours: e.target.value })} required />
        </Field>
        <Field label="Días máximos de anticipación" hint="Hasta cuántos días adelante se puede reservar">
          <input className={s.input} type="number" min={1} max={730} value={form.maxDaysAhead} onChange={(e) => setForm({ ...form, maxDaysAhead: e.target.value })} required />
        </Field>
      </div>
      <label className={s.checkbox}>
        <input type="checkbox" checked={form.blockOverlapping} onChange={(e) => setForm({ ...form, blockOverlapping: e.target.checked })} />
        Bloquear horarios según la duración del paquete (evita citas encimadas)
      </label>
      <div className={s.formActions}>
        <button type="submit" className={`${s.btn} ${s.btnPrimary}`} disabled={saving}>{saving ? 'Guardando…' : 'Guardar configuración'}</button>
      </div>
      {toast.node}
    </form>
  );
}

export function PasswordForm() {
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (next !== confirm) return toast.show('error', 'Las contraseñas nuevas no coinciden.');
    if (next.length < 8) return toast.show('error', 'La nueva contraseña debe tener al menos 8 caracteres.');
    setSaving(true);
    try {
      await adminFetch('/api/admin/password', { method: 'PUT', body: { currentPassword: current, newPassword: next } });
      setCurrent('');
      setNext('');
      setConfirm('');
      toast.show('success', 'Contraseña actualizada.');
    } catch (err) {
      toast.show('error', errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className={s.form} onSubmit={save}>
      <Field label="Contraseña actual"><input className={s.input} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required /></Field>
      <div className={s.formGrid}>
        <Field label="Nueva contraseña"><input className={s.input} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} /></Field>
        <Field label="Repetir nueva contraseña"><input className={s.input} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} /></Field>
      </div>
      <div className={s.formActions}>
        <button type="submit" className={`${s.btn} ${s.btnSecondary}`} disabled={saving}>{saving ? 'Guardando…' : 'Cambiar contraseña'}</button>
      </div>
      {toast.node}
    </form>
  );
}

/** Sends real sample emails (confirmation request + confirmed) through Brevo. */
export function TestEmailForm({ defaultTo }: { defaultTo: string }) {
  const toast = useToast();
  const [to, setTo] = useState(defaultTo);
  const [sending, setSending] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      await adminFetch('/api/admin/test-email', { method: 'POST', body: { to } });
      toast.show('success', `Se enviaron 2 correos de prueba a ${to}. Revisa la bandeja de entrada (y spam).`);
    } catch (err) {
      toast.show('error', errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <form className={s.form} onSubmit={send}>
      <Field label="Enviar correos de prueba a" hint="Envía el correo de confirmación y el de cita confirmada tal como los recibe un cliente.">
        <input className={s.input} type="email" value={to} onChange={(e) => setTo(e.target.value)} required />
      </Field>
      <div className={s.formActions}>
        <button type="submit" className={`${s.btn} ${s.btnSecondary}`} disabled={sending}>{sending ? 'Enviando…' : 'Enviar correos de prueba'}</button>
      </div>
      {toast.node}
    </form>
  );
}
