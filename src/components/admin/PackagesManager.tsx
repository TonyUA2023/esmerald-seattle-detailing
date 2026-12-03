'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, Trash2, Plus, Star } from 'lucide-react';
import s from './admin.module.css';
import { Field, Modal, PriceInput, adminFetch, errorMessage, parsePrice, useToast } from './ui';
import { money } from './labels';
import type { PackageCategory, PackageFeatures } from '@/lib/catalog-types';
import { formatDuration } from '@/lib/schedule';

export interface PackageItem {
  id: number;
  slug: string;
  name: string;
  description: string;
  features: PackageFeatures;
  durationLabel: string;
  durationMinutes: number;
  image: string;
  tag: string;
  featured: boolean;
  category: PackageCategory;
  active: boolean;
  sortOrder: number;
  prices: Record<number, number>;
  usage: number;
}

export interface SizeOption {
  id: number;
  name: string;
  shortName: string;
  active: boolean;
}

interface FormState {
  slug: string;
  name: string;
  description: string;
  splitFeatures: boolean;
  features: string;
  exterior: string;
  interior: string;
  durationLabel: string;
  durationHours: string;
  image: string;
  tag: string;
  featured: boolean;
  category: PackageCategory;
  active: boolean;
  sortOrder: string;
  prices: Record<number, string>;
}

const lines = (v: string) => v.split('\n').map((l) => l.trim()).filter(Boolean);

export interface CategoryOption {
  slug: string;
  name: string;
  shortName: string;
}

export default function PackagesManager({ items, sizes, categories = [] }: { items: PackageItem[]; sizes: SizeOption[]; categories?: CategoryOption[] }) {
  const categoryLabel = (slug: string) => categories.find((c) => c.slug === slug)?.shortName || slug;
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<PackageItem | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function openForm(item: PackageItem | null) {
    setEditing(item);
    const split = item ? !Array.isArray(item.features) : false;
    setForm({
      slug: item?.slug ?? '',
      name: item?.name ?? '',
      description: item?.description ?? '',
      splitFeatures: split,
      features: item && Array.isArray(item.features) ? item.features.join('\n') : '',
      exterior: item && !Array.isArray(item.features) ? item.features.exterior.join('\n') : '',
      interior: item && !Array.isArray(item.features) ? item.features.interior.join('\n') : '',
      durationLabel: item?.durationLabel ?? '',
      durationHours: item ? String(item.durationMinutes / 60) : '3',
      image: item?.image ?? '',
      tag: item?.tag ?? '',
      featured: item?.featured ?? false,
      category: item?.category ?? categories[0]?.slug ?? 'full',
      active: item?.active ?? true,
      sortOrder: String(item?.sortOrder ?? (items.at(-1)?.sortOrder ?? 0) + 1),
      prices: Object.fromEntries(sizes.map((sz) => [sz.id, item?.prices[sz.id] !== undefined ? String(item.prices[sz.id]) : ''])),
    });
    setError('');
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    if (!form.name.trim()) return setError('El nombre es obligatorio.');
    const hours = Number(form.durationHours);
    if (!Number.isFinite(hours) || hours < 0.25 || hours > 24) return setError('La duración debe estar entre 0.25 y 24 horas.');
    const prices: Record<string, number | null> = {};
    for (const sz of sizes) {
      const p = parsePrice(form.prices[sz.id] ?? '');
      if (Number.isNaN(p)) return setError(`Precio inválido para "${sz.name}".`);
      prices[sz.id] = p;
    }
    if (
      Object.values(prices).every((p) => p === null) &&
      !window.confirm('Este paquete no tiene precios: se mostrará en la web como "cotización gratis" (por chat) y no se podrá reservar online. ¿Continuar?')
    ) {
      return;
    }
    setSaving(true);
    setError('');
    try {
      const body = {
        slug: editing ? form.slug || undefined : undefined,
        name: form.name,
        description: form.description,
        features: form.splitFeatures ? { exterior: lines(form.exterior), interior: lines(form.interior) } : lines(form.features),
        durationLabel: form.durationLabel,
        durationMinutes: Math.round(hours * 60),
        image: form.image,
        tag: form.tag,
        featured: form.featured,
        category: form.category,
        active: form.active,
        sortOrder: Number(form.sortOrder) || 0,
        prices,
      };
      await adminFetch(editing ? `/api/admin/packages/${editing.id}` : '/api/admin/packages', { method: editing ? 'PUT' : 'POST', body });
      setOpen(false);
      toast.show('success', editing ? 'Paquete actualizado. El sitio web ya muestra los cambios.' : 'Paquete creado.');
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: PackageItem) {
    const msg = item.usage > 0
      ? `"${item.name}" tiene ${item.usage} cita(s), así que se desactivará (no se borra el historial). ¿Continuar?`
      : `¿Eliminar el paquete "${item.name}" y sus precios?`;
    if (!window.confirm(msg)) return;
    try {
      const res = await adminFetch<{ result: string }>(`/api/admin/packages/${item.id}`, { method: 'DELETE' });
      toast.show('success', res.result === 'archived' ? 'Paquete desactivado.' : 'Paquete eliminado.');
      router.refresh();
    } catch (err) {
      toast.show('error', errorMessage(err));
    }
  }

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => (f ? { ...f, [key]: value } : f));

  return (
    <>
      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle}>Paquetes</h1>
          <p className={s.pageSubtitle}>Servicios principales, su contenido, duración y precio por tamaño de vehículo.</p>
        </div>
        <button type="button" className={`${s.btn} ${s.btnPrimary}`} onClick={() => openForm(null)}><Plus size={16} /> Nuevo paquete</button>
      </div>

      <div className={s.tableWrap}>
        <table className={s.table}>
          <thead>
            <tr>
              <th>Paquete</th>
              <th>Categoría</th>
              <th>Duración</th>
              {sizes.map((sz) => <th key={sz.id} className={s.num}>{sz.shortName || sz.name}</th>)}
              <th>Estado</th>
              <th className={s.num}>Citas</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && <tr><td colSpan={6 + sizes.length} className={s.empty}>No hay paquetes registrados.</td></tr>}
            {items.map((item) => (
              <tr key={item.id}>
                <td>
                  <div className={s.cellStrong} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {item.featured && <Star size={14} fill="#F59E0B" color="#F59E0B" aria-label="Destacado" />}
                    {item.name}
                  </div>
                  <div className={s.cellMuted}>{item.tag || item.slug}</div>
                </td>
                <td className={s.cellMuted}>{categoryLabel(item.category)}{Object.keys(item.prices).length === 0 && <div><span className={`${s.badge} ${s.badge_pending}`}>Cotización</span></div>}</td>
                <td>{item.durationLabel || formatDuration(item.durationMinutes)}<div className={s.cellMuted}>bloquea {formatDuration(item.durationMinutes)}</div></td>
                {sizes.map((sz) => (
                  <td key={sz.id} className={s.num}>{item.prices[sz.id] !== undefined ? money(item.prices[sz.id]) : <span className={s.cellMuted}>—</span>}</td>
                ))}
                <td><span className={`${s.badge} ${item.active ? s.badge_confirmed : s.badge_inactive}`}>{item.active ? 'Activo' : 'Inactivo'}</span></td>
                <td className={s.num}>{item.usage}</td>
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

      <Modal title={editing ? `Editar: ${editing.name}` : 'Nuevo paquete'} open={open && !!form} onClose={() => setOpen(false)} wide>
        {form && (
          <form className={s.form} onSubmit={save}>
            {error && <div className={`${s.alert} ${s.alertError}`}>{error}</div>}
            <div className={s.formGrid}>
              <Field label="Nombre *">
                <input className={s.input} value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={160} required />
              </Field>
              <Field label="Categoría" hint="Grupo en la web y en la reserva">
                <select className={s.select} value={form.category} onChange={(e) => set('category', e.target.value as PackageCategory)}>
                  {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                  {!categories.some((c) => c.slug === form.category) && <option value={form.category}>{form.category}</option>}
                </select>
              </Field>
              <Field label="Etiqueta" hint="Ej. 'Popular / Interior Focus'">
                <input className={s.input} value={form.tag} onChange={(e) => set('tag', e.target.value)} maxLength={120} />
              </Field>
              <Field label="Descripción" className={s.span2}>
                <textarea className={s.textarea} value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={5000} />
              </Field>
              <Field label="Duración (texto visible)" hint="Ej. '3 - 4 Hours'">
                <input className={s.input} value={form.durationLabel} onChange={(e) => set('durationLabel', e.target.value)} maxLength={60} />
              </Field>
              <Field label="Duración para agenda (horas) *" hint="Tiempo que bloquea en el calendario">
                <input className={s.input} type="number" step="0.25" min="0.25" max="24" value={form.durationHours} onChange={(e) => set('durationHours', e.target.value)} required />
              </Field>
              <Field label="Imagen" hint="Ruta en /public, ej. /imagenes/18.png">
                <input className={s.input} value={form.image} onChange={(e) => set('image', e.target.value)} maxLength={255} />
              </Field>
              <Field label="Orden">
                <input className={s.input} type="number" min={0} value={form.sortOrder} onChange={(e) => set('sortOrder', e.target.value)} />
              </Field>
            </div>

            <fieldset className={s.fieldset}>
              <legend>Precio por tamaño de vehículo (USD)</legend>
              <div className={s.formGrid3}>
                {sizes.map((sz) => (
                  <Field key={sz.id} label={`${sz.name}${sz.active ? '' : ' (inactivo)'}`} hint="Vacío = no disponible">
                    <PriceInput value={form.prices[sz.id] ?? ''} onChange={(v) => set('prices', { ...form.prices, [sz.id]: v })} placeholder="—" />
                  </Field>
                ))}
              </div>
            </fieldset>

            <fieldset className={s.fieldset}>
              <legend>Qué incluye (una línea por ítem)</legend>
              <label className={s.checkbox} style={{ marginBottom: 10 }}>
                <input type="checkbox" checked={form.splitFeatures} onChange={(e) => set('splitFeatures', e.target.checked)} /> Separar en Exterior / Interior
              </label>
              {form.splitFeatures ? (
                <div className={s.formGrid}>
                  <Field label="Exterior"><textarea className={s.textarea} rows={6} value={form.exterior} onChange={(e) => set('exterior', e.target.value)} /></Field>
                  <Field label="Interior"><textarea className={s.textarea} rows={6} value={form.interior} onChange={(e) => set('interior', e.target.value)} /></Field>
                </div>
              ) : (
                <textarea className={s.textarea} rows={6} value={form.features} onChange={(e) => set('features', e.target.value)} aria-label="Características" />
              )}
            </fieldset>

            <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
              <label className={s.checkbox}><input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} /> Activo (visible en la web)</label>
              <label className={s.checkbox}><input type="checkbox" checked={form.featured} onChange={(e) => set('featured', e.target.checked)} /> Destacado</label>
            </div>
            {editing && (
              <Field label="Identificador (slug)" hint="Usado en enlaces internos; cámbialo con cuidado">
                <input className={`${s.input} ${s.mono}`} value={form.slug} onChange={(e) => set('slug', e.target.value)} maxLength={80} />
              </Field>
            )}
            <div className={s.formActions}>
              <button type="button" className={`${s.btn} ${s.btnSecondary}`} onClick={() => setOpen(false)}>Cancelar</button>
              <button type="submit" className={`${s.btn} ${s.btnPrimary}`} disabled={saving}>{saving ? 'Guardando…' : 'Guardar paquete'}</button>
            </div>
          </form>
        )}
      </Modal>
      {toast.node}
    </>
  );
}
