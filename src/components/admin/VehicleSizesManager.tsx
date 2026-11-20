'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Trash2, Plus } from 'lucide-react';
import s from './admin.module.css';
import { Field, Modal, adminFetch, errorMessage, useToast } from './ui';

export interface VehicleSizeItem {
  id: number;
  slug: string;
  name: string;
  shortName: string;
  description: string;
  sortOrder: number;
  active: boolean;
  usage: number;
}

const EMPTY = { slug: '', name: '', shortName: '', description: '', sortOrder: '0', active: true };

export default function VehicleSizesManager({ items }: { items: VehicleSizeItem[] }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<VehicleSizeItem | null>(null);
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
  function openEdit(item: VehicleSizeItem) {
    setEditing(item);
    setForm({ slug: item.slug, name: item.name, shortName: item.shortName, description: item.description, sortOrder: String(item.sortOrder), active: item.active });
    setError('');
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return setError('El nombre es obligatorio.');
    setSaving(true);
    setError('');
    try {
      const body = {
        slug: editing ? form.slug || undefined : undefined,
        name: form.name,
        shortName: form.shortName,
        description: form.description,
        sortOrder: Number(form.sortOrder) || 0,
        active: form.active,
      };
      await adminFetch(editing ? `/api/admin/vehicle-sizes/${editing.id}` : '/api/admin/vehicle-sizes', { method: editing ? 'PUT' : 'POST', body });
      setOpen(false);
      toast.show('success', editing ? 'Tamaño actualizado.' : 'Tamaño creado. Recuerda asignarle precios en cada paquete.');
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: VehicleSizeItem) {
    const msg = item.usage > 0
      ? `"${item.name}" tiene ${item.usage} cita(s) registradas, así que se desactivará (no se borrará el historial). ¿Continuar?`
      : `¿Eliminar "${item.name}"? También se eliminarán sus precios.`;
    if (!window.confirm(msg)) return;
    try {
      const res = await adminFetch<{ result: string }>(`/api/admin/vehicle-sizes/${item.id}`, { method: 'DELETE' });
      toast.show('success', res.result === 'archived' ? 'Tamaño desactivado.' : 'Tamaño eliminado.');
      router.refresh();
    } catch (err) {
      toast.show('error', errorMessage(err));
    }
  }

  return (
    <>
      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle}>Tamaños de vehículo</h1>
          <p className={s.pageSubtitle}>Define las categorías de vehículo. Cada paquete tiene un precio por tamaño.</p>
        </div>
        <button type="button" className={`${s.btn} ${s.btnPrimary}`} onClick={openNew}><Plus size={16} /> Nuevo tamaño</button>
      </div>

      <div className={s.tableWrap}>
        <table className={s.table}>
          <thead>
            <tr><th>Orden</th><th>Nombre</th><th>Nombre corto</th><th>Descripción</th><th>Estado</th><th className={s.num}>Citas</th><th /></tr>
          </thead>
          <tbody>
            {items.length === 0 && <tr><td colSpan={7} className={s.empty}>No hay tamaños registrados.</td></tr>}
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.sortOrder}</td>
                <td><div className={s.cellStrong}>{item.name}</div><div className={`${s.cellMuted} ${s.mono}`}>{item.slug}</div></td>
                <td>{item.shortName || '—'}</td>
                <td className={s.cellMuted}>{item.description || '—'}</td>
                <td><span className={`${s.badge} ${item.active ? s.badge_confirmed : s.badge_inactive}`}>{item.active ? 'Activo' : 'Inactivo'}</span></td>
                <td className={s.num}>{item.usage}</td>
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

      <Modal title={editing ? `Editar: ${editing.name}` : 'Nuevo tamaño de vehículo'} open={open} onClose={() => setOpen(false)}>
        <form className={s.form} onSubmit={save}>
          {error && <div className={`${s.alert} ${s.alertError}`}>{error}</div>}
          <div className={s.formGrid}>
            <Field label="Nombre *" hint="Visible para el cliente, ej. 'Mid-Size SUV'">
              <input className={s.input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={120} required />
            </Field>
            <Field label="Nombre corto" hint="Para etiquetas compactas, ej. 'SUV'">
              <input className={s.input} value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} maxLength={60} />
            </Field>
            <Field label="Descripción" className={s.span2}>
              <input className={s.input} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={255} />
            </Field>
            <Field label="Orden" hint="Menor número aparece primero">
              <input className={s.input} type="number" min={0} value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
            </Field>
            {editing && (
              <Field label="Identificador (slug)" hint="Usado internamente; cámbialo con cuidado">
                <input className={`${s.input} ${s.mono}`} value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} maxLength={64} />
              </Field>
            )}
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
