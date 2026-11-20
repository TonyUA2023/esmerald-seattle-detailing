'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Trash2, Plus } from 'lucide-react';
import s from './admin.module.css';
import { Field, Modal, PriceInput, adminFetch, errorMessage, parsePrice, useToast } from './ui';
import { money } from './labels';

export interface AddonItem {
  id: number;
  slug: string;
  name: string;
  description: string;
  price: number;
  active: boolean;
  sortOrder: number;
}

const EMPTY = { slug: '', name: '', description: '', price: '', sortOrder: '0', active: true };

export default function AddonsManager({ items }: { items: AddonItem[] }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<AddonItem | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function openNew() {
    setEditing(null);
    setForm({ ...EMPTY, sortOrder: String((items.at(-1)?.sortOrder ?? 0) + 1) });
    setError('');
    setOpen(true);
  }
  function openEdit(item: AddonItem) {
    setEditing(item);
    setForm({ slug: item.slug, name: item.name, description: item.description, price: String(item.price), sortOrder: String(item.sortOrder), active: item.active });
    setError('');
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const price = parsePrice(form.price);
    if (!form.name.trim()) return setError('El nombre es obligatorio.');
    if (price === null || Number.isNaN(price)) return setError('Ingresa un precio válido (0 o más).');
    setSaving(true);
    setError('');
    try {
      const body = { slug: editing ? form.slug || undefined : undefined, name: form.name, description: form.description, price, sortOrder: Number(form.sortOrder) || 0, active: form.active };
      await adminFetch(editing ? `/api/admin/addons/${editing.id}` : '/api/admin/addons', { method: editing ? 'PUT' : 'POST', body });
      setOpen(false);
      toast.show('success', editing ? 'Extra actualizado.' : 'Extra creado.');
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: AddonItem) {
    if (!window.confirm(`¿Eliminar "${item.name}"? Si ya fue usado en citas, solo se desactivará.`)) return;
    try {
      const res = await adminFetch<{ result: string }>(`/api/admin/addons/${item.id}`, { method: 'DELETE' });
      toast.show('success', res.result === 'archived' ? 'Extra desactivado (tiene historial).' : 'Extra eliminado.');
      router.refresh();
    } catch (err) {
      toast.show('error', errorMessage(err));
    }
  }

  async function toggle(item: AddonItem) {
    try {
      await adminFetch(`/api/admin/addons/${item.id}`, {
        method: 'PUT',
        body: { name: item.name, description: item.description, price: item.price, sortOrder: item.sortOrder, active: !item.active },
      });
      router.refresh();
    } catch (err) {
      toast.show('error', errorMessage(err));
    }
  }

  return (
    <>
      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle}>Extras (add-ons)</h1>
          <p className={s.pageSubtitle}>Servicios adicionales con precio fijo que el cliente puede agregar a cualquier paquete.</p>
        </div>
        <button type="button" className={`${s.btn} ${s.btnPrimary}`} onClick={openNew}><Plus size={16} /> Nuevo extra</button>
      </div>

      <div className={s.tableWrap}>
        <table className={s.table}>
          <thead><tr><th>Orden</th><th>Extra</th><th className={s.num}>Precio</th><th>Estado</th><th /></tr></thead>
          <tbody>
            {items.length === 0 && <tr><td colSpan={5} className={s.empty}>No hay extras registrados.</td></tr>}
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.sortOrder}</td>
                <td><div className={s.cellStrong}>{item.name}</div><div className={s.cellMuted}>{item.description || '—'}</div></td>
                <td className={s.num}><strong>{money(item.price)}</strong></td>
                <td>
                  <button type="button" className={`${s.badge} ${item.active ? s.badge_confirmed : s.badge_inactive}`} style={{ border: 'none', cursor: 'pointer' }} onClick={() => toggle(item)} title="Clic para activar/desactivar">
                    {item.active ? 'Activo' : 'Inactivo'}
                  </button>
                </td>
                <td>
                  <div className={s.actions}>
                    <button type="button" className={s.iconBtn} onClick={() => openEdit(item)} aria-label={`Editar ${item.name}`}><Pencil size={15} /></button>
                    <button type="button" className={`${s.iconBtn} ${s.iconBtnDanger}`} onClick={() => remove(item)} aria-label={`Eliminar ${item.name}`}><Trash2 size={15} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal title={editing ? `Editar: ${editing.name}` : 'Nuevo extra'} open={open} onClose={() => setOpen(false)}>
        <form className={s.form} onSubmit={save}>
          {error && <div className={`${s.alert} ${s.alertError}`}>{error}</div>}
          <div className={s.formGrid}>
            <Field label="Nombre *" className={s.span2}>
              <input className={s.input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={160} required />
            </Field>
            <Field label="Descripción" className={s.span2}>
              <textarea className={s.textarea} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={500} />
            </Field>
            <Field label="Precio (USD) *">
              <PriceInput value={form.price} onChange={(v) => setForm({ ...form, price: v })} placeholder="0" />
            </Field>
            <Field label="Orden">
              <input className={s.input} type="number" min={0} value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
            </Field>
          </div>
          <label className={s.checkbox}>
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Activo (visible al reservar)
          </label>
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
