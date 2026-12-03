'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronLeft, Clock, MapPin, MessageCircle, Plus, Zap, Mail, ShieldCheck } from 'lucide-react';
import styles from './FastBooking.module.css';
import { CATEGORY_LABELS, getFallbackCatalog, type Catalog, type PackageCategory, catalogFromPrice } from '@/lib/catalog-types';
import { checkServiceArea, type ServiceAreaResult } from '@/lib/service-area';
import { SLOT_GROUPS, businessNow, formatDuration, formatSlot } from '@/lib/schedule';
import { openChat, trackEvent } from '@/lib/ui-events';

export interface FastBookingProps {
  catalog?: Catalog;
  initialPackage?: string;
  initialSize?: string;
  initialZip?: string;
  variant?: 'modal' | 'inline';
  /** Shown in the heading of city pages, e.g. "Bellevue" */
  cityName?: string;
  onClose?: () => void;
}

type Step = 1 | 2 | 3 | 'done';
interface DayAvailability {
  date: string;
  closed: string | null;
  slots: string[];
}
interface Result {
  mode: 'verify' | 'manual';
  code?: string;
  emailSent?: boolean;
}

const CONTACT_KEY = 'esm_booking_contact';
const DAYS_AHEAD = 14;

function readStorage<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function writeStorage(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode — ignore */
  }
}

const toUtc = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

function dayLabel(date: string, today: string) {
  const dt = new Date(toUtc(date));
  const diff = Math.round((toUtc(date) - toUtc(today)) / 86_400_000);
  const top = diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
  const bottom = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  return { top, bottom, long: dt.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }) };
}

export default function FastBooking({
  catalog: initialCatalog,
  initialPackage = '',
  initialSize = '',
  initialZip = '',
  variant = 'inline',
  cityName,
  onClose,
}: FastBookingProps) {
  const [catalog, setCatalog] = useState<Catalog>(() => initialCatalog ?? getFallbackCatalog());
  const [step, setStep] = useState<Step>(1);

  // Step 1
  const [zip, setZip] = useState(initialZip);
  const [area, setArea] = useState<ServiceAreaResult | null>(() => (initialZip.length === 5 ? checkServiceArea(initialZip) : null));
  const [sizeSlug, setSizeSlug] = useState(initialSize || catalog.vehicleSizes[0]?.slug || '');
  const [packageSlug, setPackageSlug] = useState(initialPackage);
  const [category, setCategory] = useState<PackageCategory>(
    () => (initialCatalog ?? getFallbackCatalog()).packages.find((p) => p.slug === initialPackage && !p.quoteOnly)?.category ?? 'full',
  );
  const [addons, setAddons] = useState<string[]>([]);
  const [showAddons, setShowAddons] = useState(false);

  // Step 2
  const [days, setDays] = useState<DayAvailability[] | null>(null);
  const [loadingDays, setLoadingDays] = useState(false);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');

  // Step 3
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [street, setStreet] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(false);
  const [water, setWater] = useState(false);
  const [power, setPower] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/:/g, '');
  const selection = useRef({ date: '', time: '' });
  useEffect(() => {
    selection.current = { date, time };
  }, [date, time]);
  const today = businessNow().date;

  // Live catalog (prices are managed from the admin panel)
  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/api/catalog', { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: Catalog | null) => {
        if (data?.packages?.length) setCatalog(data);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  // Returning customers: prefill contact + ZIP
  useEffect(() => {
    const saved = readStorage<{ fullName?: string; email?: string; street?: string; phone?: string; zip?: string }>(CONTACT_KEY);
    if (!saved) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setFullName((v) => v || saved.fullName || '');
    setEmail((v) => v || saved.email || '');
    setStreet((v) => v || saved.street || '');
    setPhone((v) => v || saved.phone || '');
    if (!initialZip && saved.zip) {
      setZip(saved.zip);
      setArea(checkServiceArea(saved.zip));
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [initialZip]);

  const size = catalog.vehicleSizes.find((z) => z.slug === sizeSlug);
  const pkg = catalog.packages.find((p) => p.slug === packageSlug);
  const basePrice = pkg?.prices[sizeSlug];
  const selectedAddons = catalog.addons.filter((a) => addons.includes(a.slug));
  const total = (basePrice ?? 0) + selectedAddons.reduce((s, a) => s + a.price, 0);

  const scrollTop = () => rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // ---------------------------------------------------------------- step 1
  function onZipChange(value: string) {
    const clean = value.replace(/\D/g, '').slice(0, 5);
    setZip(clean);
    setErrors((e) => ({ ...e, zip: '' }));
    setArea(clean.length === 5 ? checkServiceArea(clean) : null);
    if (clean.length === 5) trackEvent('booking_zip_checked', { in_area: checkServiceArea(clean).ok });
  }

  function continueFromService() {
    const e: Record<string, string> = {};
    const zipCheck = checkServiceArea(zip);
    if (!zipCheck.ok) e.zip = zipCheck.message;
    if (!size) e.size = 'Choose your vehicle size.';
    if (!pkg) e.package = 'Choose a package.';
    else if (basePrice === undefined) e.package = `${pkg.name} isn't available for ${size?.name ?? 'this size'}. Pick another size or package.`;
    setErrors(e);
    if (Object.keys(e).length) return;
    writeStorage(CONTACT_KEY, { ...(readStorage<object>(CONTACT_KEY) ?? {}), zip });
    trackEvent('booking_step', { step: 'time', package: packageSlug, size: sizeSlug, value: total });
    setStep(2);
    scrollTop();
  }

  // ---------------------------------------------------------------- step 2
  const loadDays = useCallback(async () => {
    setLoadingDays(true);
    try {
      const res = await fetch(`/api/availability?from=${today}&days=${DAYS_AHEAD}&package=${encodeURIComponent(packageSlug)}`, { cache: 'no-store' });
      const data = (await res.json()) as { days?: DayAvailability[] };
      const list = data.days ?? [];
      setDays(list);
      // Pre-select the first open slot (or keep the user's choice if still free): one tap to continue.
      const keep = list.find((d) => d.date === selection.current.date && d.slots.length);
      const day = keep ?? list.find((d) => d.slots.length);
      setDate(day?.date ?? '');
      setTime(day && day.slots.includes(selection.current.time) ? selection.current.time : day?.slots[0] ?? '');
    } catch {
      setDays([]);
    } finally {
      setLoadingDays(false);
    }
  }, [packageSlug, today]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (step === 2) loadDays();
  }, [step, loadDays]);

  const selectedDay = days?.find((d) => d.date === date);
  const firstOpen = days?.find((d) => d.slots.length);

  // ---------------------------------------------------------------- step 3
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const errs: Record<string, string> = {};
    const name = fullName.trim().replace(/\s+/g, ' ');
    if (name.length < 2) errs.fullName = 'Please enter your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) errs.email = 'Enter a valid email — your confirmation link goes there.';
    if (street.trim().length < 5) errs.street = 'Enter the street address where your car will be.';
    const phoneDigits = phone.replace(/\D/g, '');
    if (phone.trim() && (phoneDigits.length < 7 || phoneDigits.length > 15)) errs.phone = 'Check this number or leave it empty.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const [firstName, ...rest] = name.split(' ');
    setSubmitting(true);
    try {
      const res = await fetch('/api/booking', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          firstName,
          lastName: rest.join(' '),
          email: email.trim(),
          phone: phone.trim(),
          address: street.trim(),
          zip,
          notes: notes.trim(),
          packageId: packageSlug,
          vehicleSize: sizeSlug,
          addons,
          date,
          time,
          hasWaterAccess: water,
          hasPowerAccess: power,
          website: honeypot,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        setErrors({ time: data.error || 'That time was just taken. Here are the next open times.' });
        setStep(2);
        loadDays();
        scrollTop();
        return;
      }
      if (res.status === 422 && data.code === 'OUT_OF_AREA') {
        setErrors({ zip: data.error });
        setStep(1);
        scrollTop();
        return;
      }
      if (!res.ok) {
        setErrors({ submit: data.error || 'We could not complete your booking. Please try again or chat with us.' });
        return;
      }
      writeStorage(CONTACT_KEY, { fullName: name, email: email.trim(), street: street.trim(), phone: phone.trim(), zip });
      trackEvent('booking_complete', { value: total, currency: 'USD', package: packageSlug, size: sizeSlug });
      setResult({ mode: data.mode === 'manual' ? 'manual' : 'verify', code: data.code, emailSent: data.emailSent });
      setStep('done');
      scrollTop();
    } catch {
      setErrors({ submit: 'Network error — check your connection and try again.' });
    } finally {
      setSubmitting(false);
    }
  }

  // Bookable packages grouped like a menu: Full detail / Exterior / Interior
  const bookableCategories = useMemo(
    () => (['full', 'exterior', 'interior', 'specialty'] as PackageCategory[]).filter((c) => catalog.packages.some((p) => p.category === c && !p.quoteOnly)),
    [catalog.packages],
  );
  const activeCategory = bookableCategories.includes(category) ? category : bookableCategories[0] ?? 'full';
  const sortedPackages = useMemo(
    () => catalog.packages.filter((p) => !p.quoteOnly && p.category === activeCategory),
    [catalog.packages, activeCategory],
  );
  const quoteServices = useMemo(() => catalog.packages.filter((p) => p.quoteOnly), [catalog.packages]);

  // ---------------------------------------------------------------- render
  const stepIndex = step === 'done' ? 4 : step;
  const when = date && time ? `${dayLabel(date, today).long} · ${formatSlot(time)}` : '';

  return (
    <div ref={rootRef} className={`${styles.root} ${variant === 'modal' ? styles.inModal : styles.inline}`}>
      <div className={styles.header}>
        <div>
          <p className={styles.eyebrow}><Zap size={14} /> Fast booking · about 60 seconds</p>
          <h2 className={styles.title}>{step === 'done' ? 'You’re almost done!' : `Book your mobile detail${cityName ? ` in ${cityName}` : ''}`}</h2>
        </div>
        {step !== 'done' && (
          <ol className={styles.progress} aria-label="Booking progress">
            {['Service', 'Time', 'Details'].map((label, i) => (
              <li key={label} className={`${styles.progressItem} ${stepIndex > i + 1 ? styles.progressDone : ''} ${stepIndex === i + 1 ? styles.progressActive : ''}`} aria-current={stepIndex === i + 1 ? 'step' : undefined}>
                <span className={styles.progressDot}>{stepIndex > i + 1 ? <Check size={12} /> : i + 1}</span>
                {label}
              </li>
            ))}
          </ol>
        )}
      </div>

      {/* ------------------------------------------------ STEP 1: SERVICE */}
      {step === 1 && (
        <div className={styles.body}>
          <div className={styles.field}>
            <label htmlFor={`${uid}-zip`} className={styles.label}><MapPin size={14} /> Where is your car? <span className={styles.muted}>(ZIP code)</span></label>
            <input
              id={`${uid}-zip`}
              className={`${styles.input} ${styles.zipInput} ${errors.zip ? styles.inputError : ''}`}
              inputMode="numeric"
              autoComplete="postal-code"
              placeholder="e.g. 98004"
              value={zip}
              onChange={(e) => onZipChange(e.target.value)}
              aria-describedby={`${uid}-zip-status`}
            />
            <div id={`${uid}-zip-status`} aria-live="polite">
              {area?.ok && <p className={styles.ok}><Check size={14} /> Great — we serve {area.city}!</p>}
              {(errors.zip || (area && !area.ok)) && (
                <div className={styles.outOfArea}>
                  <p>{errors.zip || (area && !area.ok ? area.message : '')}</p>
                  {area && !area.ok && area.reason === 'out_of_area' && (
                    <p className={styles.muted}>
                      We currently serve Seattle, the Eastside, North & South King County, Snohomish County and Tacoma.{' '}
                      <Link href="/locations">See our service area</Link>.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Vehicle size</span>
            <div className={styles.chips} role="radiogroup" aria-label="Vehicle size">
              {catalog.vehicleSizes.map((z) => (
                <button
                  key={z.slug}
                  type="button"
                  role="radio"
                  aria-checked={sizeSlug === z.slug}
                  className={`${styles.chip} ${sizeSlug === z.slug ? styles.chipActive : ''}`}
                  onClick={() => {
                    setSizeSlug(z.slug);
                    setErrors((e) => ({ ...e, size: '', package: '' }));
                  }}
                >
                  {z.name}
                </button>
              ))}
            </div>
            {errors.size && <p className={styles.error}>{errors.size}</p>}
          </div>

          <div className={styles.field}>
            <span className={styles.label}>Service</span>
            {bookableCategories.length > 1 && (
              <div className={styles.chips} role="tablist" aria-label="Service type">
                {bookableCategories.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="tab"
                    aria-selected={activeCategory === c}
                    className={`${styles.chip} ${activeCategory === c ? styles.chipActive : ''}`}
                    onClick={() => setCategory(c)}
                  >
                    {CATEGORY_LABELS[c].short}
                  </button>
                ))}
              </div>
            )}
            <div className={styles.packages} role="radiogroup" aria-label="Package">
              {sortedPackages.map((p) => {
                const price = p.prices[sizeSlug];
                const active = packageSlug === p.slug;
                return (
                  <button
                    key={p.slug}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={price === undefined}
                    className={`${styles.packageCard} ${active ? styles.packageActive : ''}`}
                    onClick={() => {
                      setPackageSlug(p.slug);
                      setErrors((e) => ({ ...e, package: '' }));
                    }}
                  >
                    <span className={styles.radio} aria-hidden>{active && <Check size={12} />}</span>
                    <span className={styles.packageInfo}>
                      <span className={styles.packageName}>
                        {p.name}
                        {p.featured && <span className={styles.badge}>Most popular</span>}
                      </span>
                      <span className={styles.packageDesc}>{p.description}</span>
                      <span className={styles.packageMeta}><Clock size={12} /> {p.duration || formatDuration(p.durationMinutes)}</span>
                    </span>
                    <span className={styles.packagePrice}>{price !== undefined ? `$${price}` : 'N/A'}</span>
                  </button>
                );
              })}
            </div>
            {errors.package && <p className={styles.error}>{errors.package}</p>}
            {quoteServices.length > 0 && (
              <p className={styles.muted}>
                Need {quoteServices.map((q) => q.name.toLowerCase()).join(' or ')}?{' '}
                <button type="button" className={styles.inlineLink} onClick={openChat}>Get a free quote in the chat</button>
              </p>
            )}
          </div>

          {catalog.addons.length > 0 && (
            <div className={styles.field}>
              <button type="button" className={styles.linkBtn} onClick={() => setShowAddons((v) => !v)} aria-expanded={showAddons}>
                <Plus size={14} /> {showAddons ? 'Hide extras' : `Add extras (optional)${addons.length ? ` · ${addons.length} selected` : ''}`}
              </button>
              {showAddons && (
                <div className={styles.addonGrid}>
                  {catalog.addons.map((a) => {
                    const on = addons.includes(a.slug);
                    return (
                      <button
                        key={a.slug}
                        type="button"
                        aria-pressed={on}
                        className={`${styles.addon} ${on ? styles.addonActive : ''}`}
                        onClick={() => setAddons((list) => (on ? list.filter((x) => x !== a.slug) : [...list, a.slug]))}
                        title={a.description}
                      >
                        <span>{on ? <Check size={13} /> : <Plus size={13} />} {a.name}</span>
                        <strong>+${a.price}</strong>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------ STEP 2: TIME */}
      {step === 2 && (
        <div className={styles.body}>
          {errors.time && <p className={styles.errorBox} role="alert">{errors.time}</p>}
          {loadingDays && !days && <p className={styles.muted}>Finding the next open times…</p>}
          {days && !firstOpen && (
            <div className={styles.outOfArea}>
              <p>We’re fully booked for the next two weeks for this package.</p>
              <p className={styles.muted}>
                <button type="button" className={styles.inlineLink} onClick={openChat}>Chat with us</button> and we’ll fit you in as soon as a spot opens.
              </p>
            </div>
          )}
          {firstOpen && (
            <>
              <button
                type="button"
                className={`${styles.earliest} ${date === firstOpen.date && time === firstOpen.slots[0] ? styles.earliestActive : ''}`}
                onClick={() => {
                  setDate(firstOpen.date);
                  setTime(firstOpen.slots[0]);
                  setErrors({});
                }}
              >
                <Zap size={16} />
                <span>
                  <strong>Earliest available</strong>
                  <span>{dayLabel(firstOpen.date, today).long} at {formatSlot(firstOpen.slots[0])}</span>
                </span>
              </button>

              <div className={styles.field}>
                <span className={styles.label}>Or pick a day</span>
                <div className={styles.dateStrip} role="radiogroup" aria-label="Day">
                  {days?.map((d) => {
                    const lbl = dayLabel(d.date, today);
                    const full = d.slots.length === 0;
                    return (
                      <button
                        key={d.date}
                        type="button"
                        role="radio"
                        aria-checked={date === d.date}
                        disabled={full}
                        className={`${styles.dateChip} ${date === d.date ? styles.dateChipActive : ''}`}
                        onClick={() => {
                          setDate(d.date);
                          setTime(d.slots[0] ?? '');
                          setErrors({});
                        }}
                        aria-label={`${lbl.long}${full ? ' — fully booked' : `, ${d.slots.length} times available`}`}
                      >
                        <span className={styles.dateTop}>{lbl.top}</span>
                        <span className={styles.dateBottom}>{lbl.bottom}</span>
                        <span className={styles.dateCount}>{full ? 'Full' : `${d.slots.length} open`}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedDay && selectedDay.slots.length > 0 && (
                <div className={styles.field}>
                  <span className={styles.label}>Arrival time · {dayLabel(selectedDay.date, today).long}</span>
                  {SLOT_GROUPS.map((g) => {
                    const slots = g.slots.filter((s) => selectedDay.slots.includes(s));
                    if (!slots.length) return null;
                    return (
                      <div key={g.label} className={styles.slotGroup}>
                        <span className={styles.slotGroupLabel}>{g.label}</span>
                        <div className={styles.slots}>
                          {slots.map((s) => (
                            <button
                              key={s}
                              type="button"
                              aria-pressed={time === s}
                              className={`${styles.slot} ${time === s ? styles.slotActive : ''}`}
                              onClick={() => {
                                setTime(s);
                                setErrors({});
                              }}
                            >
                              {formatSlot(s)}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ------------------------------------------------ STEP 3: DETAILS */}
      {step === 3 && (
        <form id={`${uid}-details`} className={styles.body} onSubmit={submit} noValidate>
          <div className={styles.recap}>
            <span><strong>{pkg?.name}</strong> · {size?.name}</span>
            <span>{when}</span>
            <span>{area?.ok ? `${area.city}, WA ${zip}` : zip}</span>
          </div>

          {/* Honeypot: invisible to people, bots fill it in */}
          <div aria-hidden="true" className={styles.honeypot}>
            <label>Website<input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} /></label>
          </div>

          <div className={styles.grid2}>
            <div className={styles.field}>
              <label htmlFor={`${uid}-name`} className={styles.label}>Your name</label>
              <input id={`${uid}-name`} className={`${styles.input} ${errors.fullName ? styles.inputError : ''}`} autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="First and last name" />
              {errors.fullName && <p className={styles.error}>{errors.fullName}</p>}
            </div>
            <div className={styles.field}>
              <label htmlFor={`${uid}-email`} className={styles.label}>Email <span className={styles.muted}>(for your confirmation link)</span></label>
              <input id={`${uid}-email`} type="email" inputMode="email" className={`${styles.input} ${errors.email ? styles.inputError : ''}`} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              {errors.email && <p className={styles.error}>{errors.email}</p>}
            </div>
          </div>

          <div className={styles.field}>
            <label htmlFor={`${uid}-street`} className={styles.label}>Street address <span className={styles.muted}>— {area?.ok ? area.city : ''}, WA {zip} · <button type="button" className={styles.inlineLink} onClick={() => setStep(1)}>change</button></span></label>
            <input id={`${uid}-street`} className={`${styles.input} ${errors.street ? styles.inputError : ''}`} autoComplete="street-address" value={street} onChange={(e) => setStreet(e.target.value)} placeholder="123 Main St, Apt 4" />
            {errors.street && <p className={styles.error}>{errors.street}</p>}
          </div>

          <div className={styles.grid2}>
            <div className={styles.field}>
              <label htmlFor={`${uid}-phone`} className={styles.label}>Mobile <span className={styles.muted}>(optional, for day-of updates)</span></label>
              <input id={`${uid}-phone`} type="tel" inputMode="tel" className={`${styles.input} ${errors.phone ? styles.inputError : ''}`} autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
              {errors.phone && <p className={styles.error}>{errors.phone}</p>}
            </div>
            <div className={styles.field}>
              <span className={styles.label}>On-site access <span className={styles.muted}>(optional)</span></span>
              <label className={styles.check}><input type="checkbox" checked={water} onChange={(e) => setWater(e.target.checked)} /> Outdoor water spigot</label>
              <label className={styles.check}><input type="checkbox" checked={power} onChange={(e) => setPower(e.target.checked)} /> Outdoor power outlet</label>
              <span className={styles.hint}>Not sure? No problem — our van carries its own water and power.</span>
            </div>
          </div>

          {showNotes ? (
            <div className={styles.field}>
              <label htmlFor={`${uid}-notes`} className={styles.label}>Notes for our team</label>
              <textarea id={`${uid}-notes`} className={styles.textarea} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Car make/model, gate code, pet hair, stains…" maxLength={2000} />
            </div>
          ) : (
            <button type="button" className={styles.linkBtn} onClick={() => setShowNotes(true)}><Plus size={14} /> Add a note (gate code, car model, pet hair…)</button>
          )}

          {errors.submit && <p className={styles.errorBox} role="alert">{errors.submit}</p>}
          <p className={styles.fineprint}><ShieldCheck size={14} /> No payment now — pay after the service. We’ll email you a link to confirm your appointment.</p>
        </form>
      )}

      {/* ------------------------------------------------ DONE */}
      {step === 'done' && result && (
        <div className={`${styles.body} ${styles.done}`}>
          <div className={styles.doneIcon}><Mail size={30} /></div>
          {result.mode === 'verify' && result.emailSent !== false ? (
            <>
              <h3>Check your email to confirm</h3>
              <p>We sent a confirmation link to <strong>{email}</strong>. Tap it within 72 hours to lock in <strong>{when}</strong>. Your time slot is on hold until then.</p>
            </>
          ) : (
            <>
              <h3>Request received!</h3>
              <p>Thanks, {fullName.split(' ')[0]}! Our team will confirm <strong>{when}</strong> by email shortly.</p>
            </>
          )}
          {result.code && <p className={styles.code}>Booking #{result.code}</p>}
          <div className={styles.recap}>
            <span><strong>{pkg?.name}</strong> · {size?.name}</span>
            {selectedAddons.length > 0 && <span>+ {selectedAddons.map((a) => a.name).join(', ')}</span>}
            <span>{street}, {area?.ok ? area.city : ''} WA {zip}</span>
            <span>Estimated total: <strong>${total.toFixed(2)}</strong></span>
          </div>
          <p className={styles.muted}>Didn’t get it? Check spam/promotions, or <button type="button" className={styles.inlineLink} onClick={openChat}>chat with us</button>.</p>
          {variant === 'modal' && onClose && <button type="button" className={styles.primary} onClick={onClose}>Done</button>}
        </div>
      )}

      {/* ------------------------------------------------ FOOTER */}
      {step !== 'done' && (
        <div className={styles.footer}>
          <div className={styles.footerTotal}>
            {pkg && basePrice !== undefined ? (
              <>
                <span className={styles.muted}>Total</span>
                <strong>${total.toFixed(0)}</strong>
              </>
            ) : (
              <span className={styles.muted}>{catalogFromPrice(catalog) ? `From $${catalogFromPrice(catalog)}` : ''}</span>
            )}
          </div>
          <div className={styles.footerActions}>
            {step !== 1 && (
              <button type="button" className={styles.secondary} onClick={() => { setStep(step === 3 ? 2 : 1); setErrors({}); }} aria-label="Back">
                <ChevronLeft size={18} />
              </button>
            )}
            {step === 1 && (
              <button type="button" className={styles.primary} onClick={continueFromService}>
                See available times
              </button>
            )}
            {step === 2 && (
              <button
                type="button"
                className={styles.primary}
                disabled={!date || !time}
                onClick={() => {
                  trackEvent('booking_step', { step: 'details' });
                  setStep(3);
                  scrollTop();
                }}
              >
                {time ? `Continue · ${formatSlot(time)}` : 'Pick a time'}
              </button>
            )}
            {step === 3 && (
              <button type="submit" form={`${uid}-details`} className={styles.primary} disabled={submitting}>
                {submitting ? 'Booking…' : 'Book my detail'}
              </button>
            )}
          </div>
        </div>
      )}

      {step === 1 && (
        <p className={styles.chatNudge}>
          <MessageCircle size={14} /> Questions first? <button type="button" className={styles.inlineLink} onClick={openChat}>Chat with us</button> — we reply in minutes.
        </p>
      )}
    </div>
  );
}
