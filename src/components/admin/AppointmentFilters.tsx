'use client';

import { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import s from './admin.module.css';
import { STATUS_LABELS } from './labels';

const TABS = [
  { value: 'upcoming', label: 'Próximas' },
  { value: 'all', label: 'Todas' },
  ...Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })),
];

export default function AppointmentFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');

  const current = params.get('status') ?? (params.get('view') === 'all' ? 'all' : params.get('from') || params.get('to') || params.get('q') || params.get('sort') ? 'all' : 'upcoming');

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    next.delete('page');
    router.push(`${pathname}?${next.toString()}`);
  }

  function setTab(value: string) {
    if (value === 'upcoming') update({ status: null, view: null });
    else if (value === 'all') update({ status: null, view: 'all' });
    else update({ status: value, view: null });
  }

  return (
    <>
      <div className={s.tabs} role="tablist" aria-label="Filtrar por estado">
        {TABS.map((t) => (
          <button key={t.value} type="button" role="tab" aria-selected={current === t.value} className={`${s.tab} ${current === t.value ? s.tabActive : ''}`} onClick={() => setTab(t.value)}>
            {t.label}
          </button>
        ))}
      </div>
      <form
        className={s.toolbar}
        onSubmit={(e) => {
          e.preventDefault();
          update({ q: q.trim() });
        }}
      >
        <label className={`${s.field} ${s.searchField}`}>
          <span className={s.label}>Buscar</span>
          <div style={{ position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: 10, top: 11, color: '#9CA3AF' }} />
            <input className={s.input} style={{ paddingLeft: 32 }} placeholder="Cliente, correo, teléfono, código o dirección" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </label>
        <label className={s.field}>
          <span className={s.label}>Desde</span>
          <input className={s.input} type="date" value={params.get('from') ?? ''} onChange={(e) => update({ from: e.target.value })} />
        </label>
        <label className={s.field}>
          <span className={s.label}>Hasta</span>
          <input className={s.input} type="date" value={params.get('to') ?? ''} onChange={(e) => update({ to: e.target.value })} />
        </label>
        <label className={s.field}>
          <span className={s.label}>Orden</span>
          <select className={s.select} value={params.get('sort') ?? 'date'} onChange={(e) => update({ sort: e.target.value === 'date' ? null : e.target.value })}>
            <option value="date">Fecha de la cita</option>
            <option value="recent">Reservadas recientemente</option>
          </select>
        </label>
        <button type="submit" className={`${s.btn} ${s.btnSecondary}`}>Buscar</button>
        {(params.get('q') || params.get('from') || params.get('to')) && (
          <button type="button" className={`${s.btn} ${s.btnSecondary}`} onClick={() => { setQ(''); update({ q: null, from: null, to: null }); }}>
            Limpiar
          </button>
        )}
      </form>
    </>
  );
}
