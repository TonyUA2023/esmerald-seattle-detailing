'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import s from './admin.module.css';
import { Field, Modal, adminFetch, errorMessage, useToast } from './ui';

export interface CustomerData {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  address: string | null;
  notes: string | null;
}

/** "New customer" button (no customer) or "Edit / Delete" buttons (with customer). */
export default function CustomerEditor({ customer, appointmentsCount = 0 }: { customer?: CustomerData; appointmentsCount?: number }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    firstName: customer?.first_name ?? '',
    lastName: customer?.last_name ?? '',
    email: customer?.email ?? '',
    phone: customer?.phone ?? '',
    address: customer?.address ?? '',
    notes: customer?.notes ?? '',
  });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await adminFetch<{ id: number }>(customer ? `/api/admin/customers/${customer.id}` : '/api/admin/customers', {
        method: customer ? 'PUT' : 'POST',
        body: form,
      });
      setOpen(false);
      if (customer) {
        toast.show('success', 'Cliente actualizado.');
        router.refresh();
      } else {
        router.push(`/admin/customers/${res.id}`);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!customer) return;
    const msg = appointmentsCount
      ? `¿Eliminar a ${customer.first_name}? Sus ${appointmentsCount} cita(s) se conservarán con los datos de contacto guardados.`
      : `¿Eliminar a ${customer.first_name}?`;
    if (!window.confirm(msg)) return;
    try {
      await adminFetch(`/api/admin/customers/${customer.id}`, { method: 'DELETE' });
      router.push('/admin/customers');
      router.refresh();
    } catch (err) {
      toast.show('error', errorMessage(err));
    }
  }

  return (
    <>
      {customer ? (
        <>
          <button type="button" className={`${s.btn} ${s.btnSecondary}`} onClick={() => setOpen(true)}><Pencil size={15} /> Editar</button>
          <button type="button" className={`${s.btn} ${s.btnDanger}`} onClick={remove} aria-label="Eliminar cliente"><Trash2 size={15} /></button>
        </>
      ) : (
        <button type="button" className={`${s.btn} ${s.btnPrimary}`} onClick={() => setOpen(true)}><Plus size={16} /> Nuevo cliente</button>
      )}
      <Modal title={customer ? 'Editar cliente' : 'Nuevo cliente'} open={open} onClose={() => setOpen(false)}>
        <form className={s.form} onSubmit={save}>
          {error && <div className={`${s.alert} ${s.alertError}`}>{error}</div>}
          <div className={s.formGrid}>
            <Field label="Nombre *"><input className={s.input} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required maxLength={100} /></Field>
            <Field label="Apellido"><input className={s.input} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} maxLength={100} /></Field>
            <Field label="Correo *" hint="Puede repetirse: un cliente puede tener varias cuentas o reservas"><input className={s.input} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required maxLength={190} /></Field>
            <Field label="Teléfono"><input className={s.input} type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} maxLength={40} /></Field>
            <Field label="Dirección" className={s.span2}><input className={s.input} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} maxLength={255} /></Field>
            <Field label="Notas internas" className={s.span2}><textarea className={s.textarea} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={5000} /></Field>
          </div>
          <div className={s.formActions}>
            <button type="button" className={`${s.btn} ${s.btnSecondary}`} onClick={() => setOpen(false)}>Cancelar</button>
            <button type="submit" className={`${s.btn} ${s.btnPrimary}`} disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
          </div>
        </form>
      </Modal>
      {toast.node}
    </>
  );
}
