'use client';

import { useEffect, useState } from 'react';
import s from './admin.module.css';
import { formatSlot } from '@/lib/schedule';

interface Slot {
  time: string;
  available: boolean;
  reason?: string;
}

const REASON: Record<string, string> = { full: 'ocupado', past: 'ya pasó', lead_time: 'muy pronto' };

/**
 * Date + time picker that shows live availability. The admin may still pick an
 * occupied slot (it is shown crossed out) — the API will ask to confirm overriding capacity.
 */
export default function SlotPicker({
  date,
  time,
  packageId,
  excludeId,
  onDate,
  onTime,
}: {
  date: string;
  time: string;
  packageId?: number;
  excludeId?: number;
  onDate: (d: string) => void;
  onTime: (t: string) => void;
}) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!date) return;
    const ctrl = new AbortController();
    const params = new URLSearchParams({ date });
    if (packageId) params.set('packageId', String(packageId));
    if (excludeId) params.set('excludeId', String(excludeId));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError('');
    fetch(`/api/admin/availability?${params}`, { signal: ctrl.signal, cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error);
        setSlots(d.slots ?? []);
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setError('No se pudo cargar la disponibilidad.');
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [date, packageId, excludeId]);

  return (
    <div className={s.form}>
      <label className={s.field} style={{ maxWidth: 240 }}>
        <span className={s.label}>Fecha *</span>
        <input className={s.input} type="date" value={date} onChange={(e) => onDate(e.target.value)} required />
      </label>
      <div className={s.field}>
        <span className={s.label}>Hora de llegada * {loading && <span className={s.hint}>(cargando disponibilidad…)</span>}</span>
        {error && <span className={s.hint} style={{ color: '#B91C1C' }}>{error}</span>}
        <div className={s.slotGrid}>
          {(slots.length ? slots : []).map((slot) => (
            <button
              key={slot.time}
              type="button"
              className={`${s.slotBtn} ${time === slot.time ? s.slotBtnActive : ''} ${!slot.available && time !== slot.time ? s.slotBtnBusy : ''}`}
              onClick={() => onTime(slot.time)}
              title={slot.available ? 'Disponible' : `No disponible (${REASON[slot.reason ?? ''] ?? slot.reason})`}
            >
              {formatSlot(slot.time)}
            </button>
          ))}
        </div>
        {!date && <span className={s.hint}>Elige una fecha para ver los horarios.</span>}
      </div>
    </div>
  );
}
