'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Pencil, Trash2, Plus } from 'lucide-react';
import s from './admin.module.css';
import { Field, Modal, adminFetch, errorMessage, useToast } from './ui';

export interface CategoryItem {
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

export default function CategoriesManager({ items }: { items: CategoryItem[] }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<CategoryItem | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function openForm(item: CategoryItem | null) {
    setEditing(item);
    setForm(
      item
        ? { slug: item.slug, name: item.name, shortName: item.shortName, description: item.description, sortOrder: String(item.sortOrder), active: item.active }
        : { ...EMPTY, sortOrder: String((items.at(-1)?.sortOrder ?? 0) + 1) },
    );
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
        slug: form.slug.trim() || undefined,
        name: form.name,
        shortName: form.shortName,
        description: form.description,
        sortOrder: Number(form.sortOrder) || 0,
        active: form.active,
      };
      await adminFetch(editing ? `/api/admin/categories/${editing.id}` : '/api/admin/categories', { method: editing ? 'PUT' : 'POST', body });
      setOpen(false);
      toast.show('success', editing ? 'Categoría actualizada.' : 'Categoría creada. Ahora asígnala a tus paquetes.');
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: CategoryItem) {
    const msg = item.usage
      ? `"${item.name}" tiene ${item.usage} servicio(s); se ocultará en la web. Mueve sus servicios a otra categoría si quieres eliminarla. ¿Continuar?`
      : `¿Eliminar la categoría "${item.name}"?`;
    if (!window.confirm(msg)) return;
    try {
      const res = await adminFetch<{ result: string }>(`/api/admin/categories/${item.id}`, { method: 'DELETE' });
      toast.show('success', res.result === 'archived' ? 'Categoría ocultada.' : 'Categoría eliminada.');
      router.refresh();
    } catch (err) {
      toast.show('error', errorMessage(err));
    }
  }

  return (
    <>
      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle}>Categorías de servicios</h1>
          <p className={s.pageSubtitle}>Agrupan los paquetes en la web y en la reserva (por ejemplo: Full Detail, Exterior, Interior). El orden aquí es el orden en la web.</p>
        </div>
        <button type="button" className={`${s.btn} ${s.btnPrimary}`} onClick={() => openForm(null)}><Plus size={16} /> Nueva categoría</button>
      </div>

      <div className={s.tableWrap}>
        <table className={s.table}>
          <thead>
            <tr><th>Orden</th><th>Categoría</th><th>Nombre corto</th><th>Descripción</th><th>Estado</th><th className={s.num}>Servicios</th><th /></tr>
          </thead>
          <tbody>
            {items.length === 0 && <tr><td colSpan={7} className={s.empty}>No hay categorías.</td></tr>}
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.sortOrder}</td>
                <td><div className={s.cellStrong}>{item.name}</div><div className={`${s.cellMuted} ${s.mono}`}>{item.slug}</div></td>
                <td>{item.shortName || '—'}</td>
                <td className={s.cellMuted}>{item.description || '—'}</td>
                <td><span className={`${s.badge} ${item.active ? s.badge_confirmed : s.badge_inactive}`}>{item.active ? 'Visible' : 'Oculta'}</span></td>
                <td className={s.num}><Link className={s.rowLink} href="/admin/packages">{item.usage}</Link></td>
                <td>
                  <div className={s.actions}>
                    <button type="button" className={s.iconBtn} onClick={() => openForm(item)} aria-label={`Editar ${item.name}`}><Pencil size={15} /></button>
                    <button type="button" className={`${s.iconBtn} ${s.iconBtnDanger}`} onClick={() => remove(item)} aria-label={`Eliminar ${item.name}`}><Trash2 size={15} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal title={editing ? `Editar: ${editing.name}` : 'Nueva categoría'} open={open} onClose={() => setOpen(false)}>
        <form className={s.form} onSubmit={save}>
          {error && <div className={`${s.alert} ${s.alertError}`}>{error}</div>}
          <div className={s.formGrid}>
            <Field label="Nombre *" hint="Título en la web, ej. 'Interior Detailing'">
              <input className={s.input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={120} required />
            </Field>
            <Field label="Nombre corto" hint="Pestaña de la reserva, ej. 'Interior'">
              <input className={s.input} value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} maxLength={60} />
            </Field>
            <Field label="Descripción" className={s.span2}>
              <input className={s.input} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={255} />
            </Field>
            <Field label="Identificador (slug)" hint="minúsculas, sin espacios; se crea solo si lo dejas vacío">
              <input className={`${s.input} ${s.mono}`} value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })} maxLength={20} />
            </Field>
            <Field label="Orden">
              <input className={s.input} type="number" min={0} value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
            </Field>
          </div>
          <label className={s.checkbox}>
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Visible en la web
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
