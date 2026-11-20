'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Save, RotateCcw, Percent } from 'lucide-react';
import s from './admin.module.css';
import { PriceInput, adminFetch, errorMessage, parsePrice, useToast } from './ui';
import type { PackageItem, SizeOption } from './PackagesManager';

type Grid = Record<string, string>; // `${packageId}:${sizeId}` -> text
const key = (p: number, sz: number) => `${p}:${sz}`;

function initialGrid(packages: PackageItem[], sizes: SizeOption[]): Grid {
  const g: Grid = {};
  for (const p of packages) for (const sz of sizes) g[key(p.id, sz.id)] = p.prices[sz.id] !== undefined ? String(p.prices[sz.id]) : '';
  return g;
}

export default function PriceMatrix({ packages, sizes }: { packages: PackageItem[]; sizes: SizeOption[] }) {
  const router = useRouter();
  const toast = useToast();
  const original = useMemo(() => initialGrid(packages, sizes), [packages, sizes]);
  const [grid, setGrid] = useState<Grid>(original);
  const [saving, setSaving] = useState(false);
  const [percent, setPercent] = useState('');

  const changed = Object.keys(grid).filter((k) => grid[k] !== original[k]);
  const invalid = Object.keys(grid).filter((k) => Number.isNaN(parsePrice(grid[k])));

  function applyPercent() {
    const pct = Number(percent);
    if (!Number.isFinite(pct) || pct === 0) return toast.show('error', 'Ingresa un porcentaje distinto de 0 (ej. 5 o -10).');
    setGrid((g) => {
      const next = { ...g };
      for (const k of Object.keys(next)) {
        const v = parsePrice(next[k]);
        if (v !== null && !Number.isNaN(v)) next[k] = String(Math.max(0, Math.round(v * (1 + pct / 100))));
      }
      return next;
    });
    toast.show('success', `Ajuste de ${pct}% aplicado (redondeado). Revisa y guarda los cambios.`);
  }

  async function save() {
    if (invalid.length) return toast.show('error', 'Hay precios inválidos (marcados). Corrígelos antes de guardar.');
    setSaving(true);
    try {
      const prices = changed.map((k) => {
        const [packageId, vehicleSizeId] = k.split(':').map(Number);
        return { packageId, vehicleSizeId, price: parsePrice(grid[k]) };
      });
      await adminFetch('/api/admin/prices', { method: 'PUT', body: { prices } });
      toast.show('success', `${prices.length} precio(s) actualizados. La web ya muestra los nuevos precios.`);
      router.refresh();
    } catch (err) {
      toast.show('error', errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle}>Precios por paquete y vehículo</h1>
          <p className={s.pageSubtitle}>Edita todos los precios en una sola tabla. Deja una celda vacía si el paquete no se ofrece para ese tamaño.</p>
        </div>
        <div className={s.headerActions}>
          <button type="button" className={`${s.btn} ${s.btnSecondary}`} onClick={() => setGrid(original)} disabled={!changed.length || saving}>
            <RotateCcw size={15} /> Descartar
          </button>
          <button type="button" className={`${s.btn} ${s.btnPrimary}`} onClick={save} disabled={!changed.length || saving}>
            <Save size={15} /> {saving ? 'Guardando…' : `Guardar${changed.length ? ` (${changed.length})` : ''}`}
          </button>
        </div>
      </div>

      <div className={s.card} style={{ marginBottom: 16 }}>
        <div className={s.toolbar} style={{ marginBottom: 0 }}>
          <label className={s.field} style={{ maxWidth: 220 }}>
            <span className={s.label}>Ajuste masivo (%)</span>
            <input className={s.input} inputMode="decimal" value={percent} placeholder="ej. 5 o -10" onChange={(e) => setPercent(e.target.value.replace(/[^0-9.-]/g, ''))} />
          </label>
          <button type="button" className={`${s.btn} ${s.btnSecondary}`} onClick={applyPercent}><Percent size={15} /> Aplicar a todos</button>
          <span className={s.hint}>Se aplica en pantalla; luego presiona Guardar.</span>
        </div>
      </div>

      {packages.length === 0 || sizes.length === 0 ? (
        <div className={s.empty}>Necesitas al menos un paquete y un tamaño de vehículo.</div>
      ) : (
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead>
              <tr>
                <th>Paquete</th>
                {sizes.map((sz) => <th key={sz.id} className={s.num}>{sz.name}{!sz.active && ' (inactivo)'}</th>)}
              </tr>
            </thead>
            <tbody>
              {packages.map((p) => (
                <tr key={p.id}>
                  <td><div className={s.cellStrong}>{p.name}</div>{!p.active && <div className={s.cellMuted}>Inactivo</div>}</td>
                  {sizes.map((sz) => {
                    const k = key(p.id, sz.id);
                    const isChanged = grid[k] !== original[k];
                    const isInvalid = Number.isNaN(parsePrice(grid[k]));
                    return (
                      <td key={sz.id} className={s.matrixInput}>
                        <PriceInput
                          value={grid[k]}
                          onChange={(v) => setGrid((g) => ({ ...g, [k]: v }))}
                          placeholder="—"
                          ariaLabel={`Precio ${p.name} – ${sz.name}`}
                          className={`${isChanged ? s.matrixChanged : ''} ${isInvalid ? s.inputError : ''}`}
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {toast.node}
    </>
  );
}
