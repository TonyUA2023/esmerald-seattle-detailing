'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import s from './admin.module.css';
import { ApiError, Field, PriceInput, adminFetch, errorMessage, parsePrice } from './ui';
import { money } from './labels';
import SlotPicker from './SlotPicker';
import type { PackageItem, SizeOption } from './PackagesManager';
import type { AddonItem } from './AddonsManager';
import { addDays, businessNow } from '@/lib/schedule';

export interface AppointmentFormInitial {
  id: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  address: string;
  notes: string;
  adminNotes: string;
  packageId: number | null;
  vehicleSizeId: number | null;
  addonIds: number[];
  date: string;
  time: string;
  total: number;
}

interface CustomerHit {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  address: string | null;
}

export default function AppointmentForm({
  packages,
  sizes,
  addons,
  initial,
  presetCustomer,
  onCancel,
  onSaved,
}: {
  packages: PackageItem[];
  sizes: SizeOption[];
  addons: AddonItem[];
  /** present → edit mode */
  initial?: AppointmentFormInitial;
  presetCustomer?: CustomerHit | null;
  onCancel?: () => void;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const editing = Boolean(initial);
  const [nameParts] = useState(() => {
    if (!initial) return { first: presetCustomer?.first_name ?? '', last: presetCustomer?.last_name ?? '' };
    const [first, ...rest] = initial.customerName.split(' ');
    return { first, last: rest.join(' ') };
  });

  const [customerId, setCustomerId] = useState<number | null>(presetCustomer?.id ?? null);
  const [firstName, setFirstName] = useState(nameParts.first);
  const [lastName, setLastName] = useState(nameParts.last);
  const [email, setEmail] = useState(initial?.customerEmail ?? presetCustomer?.email ?? '');
  const [phone, setPhone] = useState(initial?.customerPhone ?? presetCustomer?.phone ?? '');
  const [address, setAddress] = useState(initial?.address ?? presetCustomer?.address ?? '');
  const [packageId, setPackageId] = useState<number>(initial?.packageId ?? packages.find((p) => p.active)?.id ?? 0);
  const [sizeId, setSizeId] = useState<number>(initial?.vehicleSizeId ?? sizes.find((z) => z.active)?.id ?? 0);
  const [addonIds, setAddonIds] = useState<number[]>(initial?.addonIds ?? []);
  const [date, setDate] = useState(initial?.date ?? addDays(businessNow().date, 1));
  const [time, setTime] = useState(initial?.time ?? '');
  const [water, setWater] = useState('Spigot connection on site');
  const [power, setPower] = useState('Property outlet');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [adminNotes, setAdminNotes] = useState(initial?.adminNotes ?? '');
  const [status, setStatus] = useState<'confirmed' | 'pending'>('confirmed');
  const [sendEmail, setSendEmail] = useState(true);
  const [override, setOverride] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // customer search
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<CustomerHit[]>([]);
  useEffect(() => {
    if (editing || query.trim().length < 2) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHits([]);
      return;
    }
    const t = setTimeout(() => {
      adminFetch<{ rows: CustomerHit[] }>(`/api/admin/customers?q=${encodeURIComponent(query.trim())}&pageSize=6`)
        .then((d) => setHits(d.rows))
        .catch(() => setHits([]));
    }, 250);
    return () => clearTimeout(t);
  }, [query, editing]);

  function pickCustomer(c: CustomerHit) {
    setCustomerId(c.id);
    setFirstName(c.first_name);
    setLastName(c.last_name);
    setEmail(c.email);
    setPhone(c.phone ?? '');
    setAddress(c.address ?? '');
    setQuery('');
    setHits([]);
  }

  const pkg = packages.find((p) => p.id === packageId);
  const basePrice = pkg?.prices[sizeId];
  const addonsTotal = useMemo(() => addons.filter((a) => addonIds.includes(a.id)).reduce((sum, a) => sum + a.price, 0), [addons, addonIds]);
  const computed = basePrice !== undefined ? basePrice + addonsTotal : null;

  async function submit(e: React.FormEvent, ignoreCapacity = false) {
    e.preventDefault();
    setError('');
    if (!time) return setError('Selecciona una hora de llegada.');
    if (basePrice === undefined) return setError('El paquete seleccionado no tiene precio para ese tamaño de vehículo. Asígnalo en "Precios".');
    const totalOverride = parsePrice(override);
    if (Number.isNaN(totalOverride)) return setError('El total manual no es válido.');
    setSaving(true);
    try {
      if (editing && initial) {
        const changedPricing =
          packageId !== initial.packageId || sizeId !== initial.vehicleSizeId || addonIds.slice().sort().join() !== initial.addonIds.slice().sort().join();
        await adminFetch(`/api/admin/appointments/${initial.id}`, {
          method: 'PATCH',
          body: {
            customerName: `${firstName} ${lastName}`.trim(),
            customerEmail: email,
            customerPhone: phone,
            address,
            notes,
            adminNotes,
            date,
            time,
            ...(changedPricing ? { packageId, vehicleSizeId: sizeId, addonIds } : {}),
            ...(totalOverride !== null ? { totalOverride } : {}),
            ignoreCapacity,
          },
        });
        onSaved?.();
        router.refresh();
      } else {
        const res = await adminFetch<{ id: number; emailSent: boolean | null; calendar: { ok: boolean; error?: string; skipped?: boolean } | null }>('/api/admin/appointments', {
          method: 'POST',
          body: {
            customerId,
            firstName,
            lastName,
            email,
            phone,
            address,
            notes,
            adminNotes,
            packageId,
            vehicleSizeId: sizeId,
            addonIds,
            date,
            time,
            waterAccess: water,
            powerAccess: power,
            status,
            sendEmail,
            totalOverride,
            ignoreCapacity,
          },
        });
        const warnings: string[] = [];
        if (sendEmail && res.emailSent === false) warnings.push('correo no enviado');
        if (res.calendar && !res.calendar.ok && !res.calendar.skipped) warnings.push('no se pudo agregar a Google Calendar');
        router.push(`/admin/appointments/${res.id}${warnings.length ? `?warn=${encodeURIComponent(warnings.join(', '))}` : '?created=1'}`);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && !ignoreCapacity) {
        if (window.confirm(`${err.message}\n\n¿Deseas agendarla de todos modos (sobrepasando la capacidad)?`)) {
          setSaving(false);
          return submit(e, true);
        }
      }
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const activePackages = packages.filter((p) => p.active || p.id === initial?.packageId);
  const activeSizes = sizes.filter((z) => z.active || z.id === initial?.vehicleSizeId);
  const activeAddons = addons.filter((a) => a.active || addonIds.includes(a.id));

  return (
    <form className={s.form} onSubmit={(e) => submit(e)}>
      {error && <div className={`${s.alert} ${s.alertError}`} role="alert">{error}</div>}

      <fieldset className={s.fieldset}>
        <legend>Cliente</legend>
        {!editing && (
          <div className={s.field} style={{ marginBottom: 12, position: 'relative' }}>
            <span className={s.label}>Buscar cliente existente</span>
            <div style={{ position: 'relative' }}>
              <Search size={15} style={{ position: 'absolute', left: 10, top: 11, color: '#9CA3AF' }} />
              <input className={s.input} style={{ paddingLeft: 32 }} placeholder="Nombre, correo o teléfono…" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            {hits.length > 0 && (
              <div className={s.card} style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 10, padding: 6, marginTop: 4, boxShadow: '0 8px 24px rgba(0,0,0,.12)' }}>
                {hits.map((h) => (
                  <button key={h.id} type="button" onClick={() => pickCustomer(h)} className={s.navLink} style={{ width: '100%', color: '#111827', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', display: 'block' }}>
                    <strong>{h.first_name} {h.last_name}</strong> <span className={s.cellMuted}>· {h.email} {h.phone ? `· ${h.phone}` : ''}</span>
                  </button>
                ))}
              </div>
            )}
            {customerId && <span className={s.hint}>Cliente vinculado #{customerId} · <button type="button" onClick={() => setCustomerId(null)} style={{ background: 'none', border: 'none', color: '#059669', cursor: 'pointer', padding: 0 }}>desvincular</button></span>}
          </div>
        )}
        <div className={s.formGrid}>
          <Field label="Nombre *"><input className={s.input} value={firstName} onChange={(e) => setFirstName(e.target.value)} required maxLength={100} /></Field>
          <Field label="Apellido"><input className={s.input} value={lastName} onChange={(e) => setLastName(e.target.value)} maxLength={100} /></Field>
          <Field label="Correo *"><input className={s.input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={190} /></Field>
          <Field label="Teléfono"><input className={s.input} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} /></Field>
          <Field label="Dirección del servicio *" className={s.span2}><input className={s.input} value={address} onChange={(e) => setAddress(e.target.value)} required maxLength={255} /></Field>
        </div>
      </fieldset>

      <fieldset className={s.fieldset}>
        <legend>Servicio</legend>
        <div className={s.formGrid}>
          <Field label="Paquete *">
            <select className={s.select} value={packageId} onChange={(e) => setPackageId(Number(e.target.value))}>
              {activePackages.map((p) => <option key={p.id} value={p.id}>{p.name}{p.active ? '' : ' (inactivo)'}</option>)}
            </select>
          </Field>
          <Field label="Tamaño de vehículo *">
            <select className={s.select} value={sizeId} onChange={(e) => setSizeId(Number(e.target.value))}>
              {activeSizes.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name} {pkg?.prices[z.id] !== undefined ? `— ${money(pkg.prices[z.id])}` : '— sin precio'}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {activeAddons.length > 0 && (
          <div className={s.field} style={{ marginTop: 12 }}>
            <span className={s.label}>Extras</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
              {activeAddons.map((a) => (
                <label key={a.id} className={s.checkbox}>
                  <input type="checkbox" checked={addonIds.includes(a.id)} onChange={(e) => setAddonIds((ids) => (e.target.checked ? [...ids, a.id] : ids.filter((x) => x !== a.id)))} />
                  {a.name} <span className={s.cellMuted}>+{money(a.price)}</span>
                </label>
              ))}
            </div>
          </div>
        )}
        <div className={s.formGrid} style={{ marginTop: 12 }}>
          <div className={s.field}>
            <span className={s.label}>Total calculado</span>
            <strong style={{ fontSize: '1.3rem' }}>{computed !== null ? money(computed) : '—'}</strong>
            {editing && initial && <span className={s.hint}>Total actual guardado: {money(initial.total)}</span>}
          </div>
          <Field label="Total manual (opcional)" hint="Para descuentos o cargos especiales">
            <PriceInput value={override} onChange={setOverride} placeholder="Automático" />
          </Field>
        </div>
      </fieldset>

      <fieldset className={s.fieldset}>
        <legend>Fecha y hora</legend>
        <SlotPicker date={date} time={time} packageId={packageId} excludeId={initial?.id} onDate={(d) => setDate(d)} onTime={setTime} />
      </fieldset>

      <fieldset className={s.fieldset}>
        <legend>Detalles</legend>
        <div className={s.formGrid}>
          {!editing && (
            <>
              <Field label="Agua">
                <select className={s.select} value={water} onChange={(e) => setWater(e.target.value)}>
                  <option>Spigot connection on site</option>
                  <option>Van pure-water tanks</option>
                </select>
              </Field>
              <Field label="Electricidad">
                <select className={s.select} value={power} onChange={(e) => setPower(e.target.value)}>
                  <option>Property outlet</option>
                  <option>Van quiet generator</option>
                </select>
              </Field>
            </>
          )}
          <Field label="Notas del cliente" className={s.span2}><textarea className={s.textarea} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} /></Field>
          <Field label="Notas internas (solo admin)" className={s.span2}><textarea className={s.textarea} value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} maxLength={2000} /></Field>
        </div>
      </fieldset>

      {!editing && (
        <fieldset className={s.fieldset}>
          <legend>Confirmación</legend>
          <div className={s.form}>
            <label className={s.checkbox}>
              <input type="radio" name="status" checked={status === 'confirmed'} onChange={() => setStatus('confirmed')} />
              Confirmada ahora (se agrega a Google Calendar)
            </label>
            <label className={s.checkbox}>
              <input type="radio" name="status" checked={status === 'pending'} onChange={() => setStatus('pending')} />
              Pendiente: el cliente debe confirmar desde su correo
            </label>
            <label className={s.checkbox}>
              <input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} />
              {status === 'pending' ? 'Enviar correo con enlace de confirmación' : 'Enviar correo de cita confirmada al cliente'}
            </label>
          </div>
        </fieldset>
      )}

      <div className={s.formActions}>
        {onCancel && <button type="button" className={`${s.btn} ${s.btnSecondary}`} onClick={onCancel}>Cancelar</button>}
        <button type="submit" className={`${s.btn} ${s.btnPrimary}`} disabled={saving}>
          {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear cita'}
        </button>
      </div>
    </form>
  );
}
