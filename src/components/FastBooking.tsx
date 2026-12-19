'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, Plus, Mail } from 'lucide-react';
import styles from './FastBooking.module.css';
import { catalogFromPrice, getFallbackCatalog, type Catalog } from '@/lib/catalog-types';
import { checkServiceArea } from '@/lib/service-area';
import { SLOT_GROUPS, businessNow, formatDuration, formatSlot } from '@/lib/schedule';
import { openChat, trackEvent } from '@/lib/ui-events';

export interface FastBookingProps {
  catalog?: Catalog;
  initialPackage?: string;
  initialSize?: string;
  initialZip?: string;
  variant?: 'modal' | 'inline';
  /** Shown in the title on city pages, e.g. "Bellevue" */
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
const STEP_NAMES = ['Service', 'Date & time', 'Your details'];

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
    /* private mode */
  }
}

const toUtc = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
function dayLabel(date: string, today: string) {
  const dt = new Date(toUtc(date));
  const diff = Math.round((toUtc(date) - toUtc(today)) / 86_400_000);
  return {
    top: diff === 0 ? 'Today' : diff === 1 ? 'Tmrw' : dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
    day: dt.toLocaleDateString('en-US', { day: 'numeric', timeZone: 'UTC' }),
    long: dt.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }),
  };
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
  const uid = useId().replace(/:/g, '');
  const [catalog, setCatalog] = useState<Catalog>(() => initialCatalog ?? getFallbackCatalog());
  const [step, setStep] = useState<Step>(1);

  // 1 — service
  const [sizeSlug, setSizeSlug] = useState(initialSize || catalog.vehicleSizes[0]?.slug || '');
  const [packageSlug, setPackageSlug] = useState(initialPackage);
  const [category, setCategory] = useState(
    () => catalog.packages.find((p) => p.slug === initialPackage && !p.quoteOnly)?.category ?? '',
  );
  const [addons, setAddons] = useState<string[]>([]);
  const [showAddons, setShowAddons] = useState(false);

  // 2 — time
  const [days, setDays] = useState<DayAvailability[] | null>(null);
  const [loadingDays, setLoadingDays] = useState(false);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const selection = useRef({ date: '', time: '' });
  useEffect(() => {
    selection.current = { date, time };
  }, [date, time]);

  // 3 — details
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [street, setStreet] = useState('');
  const [zip, setZip] = useState(initialZip);
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [showMore, setShowMore] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const today = businessNow().date;

  // live catalog (managed in the admin panel)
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

  // returning customers: prefill contact details
  useEffect(() => {
    const saved = readStorage<{ fullName?: string; email?: string; street?: string; phone?: string; zip?: string }>(CONTACT_KEY);
    if (!saved) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setFullName((v) => v || saved.fullName || '');
    setEmail((v) => v || saved.email || '');
    setStreet((v) => v || saved.street || '');
    setPhone((v) => v || saved.phone || '');
    setZip((v) => v || saved.zip || '');
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const bookable = useMemo(() => catalog.packages.filter((p) => !p.quoteOnly), [catalog.packages]);
  const categories = useMemo(
    () => (catalog.categories ?? []).filter((c) => bookable.some((p) => p.category === c.slug)),
    [catalog.categories, bookable],
  );
  const activeCategory = categories.some((c) => c.slug === category) ? category : categories[0]?.slug ?? '';
  const visiblePackages = categories.length ? bookable.filter((p) => p.category === activeCategory) : bookable;
  const quoteServices = catalog.packages.filter((p) => p.quoteOnly);

  const size = catalog.vehicleSizes.find((z) => z.slug === sizeSlug);
  const pkg = catalog.packages.find((p) => p.slug === packageSlug);
  const basePrice = pkg?.prices[sizeSlug];
  const selectedAddons = catalog.addons.filter((a) => addons.includes(a.slug));
  const total = (basePrice ?? 0) + selectedAddons.reduce((sum, a) => sum + a.price, 0);
  const zipWarning = zip.length === 5 ? (() => {
    const r = checkServiceArea(zip);
    return r.ok ? '' : r.message;
  })() : '';

  const scrollTop = () => rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // ---------------------------------------------------------------- availability
  const loadDays = useCallback(async () => {
    setLoadingDays(true);
    try {
      const res = await fetch(`/api/availability?from=${today}&days=${DAYS_AHEAD}&package=${encodeURIComponent(packageSlug)}`, { cache: 'no-store' });
      const data = (await res.json()) as { days?: DayAvailability[] };
      const list = data.days ?? [];
      setDays(list);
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
  const anyOpen = days?.some((d) => d.slots.length);

  // ---------------------------------------------------------------- navigation
  function next() {
    if (step === 1) {
      if (!pkg || basePrice === undefined) {
        setErrors({ package: pkg ? `Not available for ${size?.name ?? 'this size'}.` : 'Choose a service.' });
        return;
      }
      setErrors({});
      trackEvent('booking_step', { step: 'time', package: packageSlug, size: sizeSlug, value: total });
      setStep(2);
    } else if (step === 2) {
      trackEvent('booking_step', { step: 'details' });
      setStep(3);
    }
    scrollTop();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const errs: Record<string, string> = {};
    const name = fullName.trim().replace(/\s+/g, ' ');
    if (name.length < 2) errs.fullName = 'Enter your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) errs.email = 'Enter a valid email.';
    if (street.trim().length < 5) errs.street = 'Enter the address.';
    if (zip && !/^\d{5}$/.test(zip)) errs.zip = '5 digits, or leave empty.';
    else if (zipWarning) errs.zip = zipWarning;
    const digits = phone.replace(/\D/g, '');
    if (!phone.trim()) errs.phone = 'Enter your mobile number.';
    else if (digits.length < 7 || digits.length > 15) errs.phone = 'Check your mobile number.';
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
          website: honeypot,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409) {
        setErrors({ time: data.error || 'That time was just taken — here are the next open times.' });
        setStep(2);
        loadDays();
        scrollTop();
        return;
      }
      if (res.status === 422 && data.code === 'OUT_OF_AREA') {
        setErrors({ zip: data.error });
        return;
      }
      if (!res.ok) {
        const f = (data.fields ?? {}) as Record<string, string>;
        const mapped = { fullName: f.firstName, email: f.email, phone: f.phone, street: f.address, zip: f.zip };
        const fieldErrors = Object.fromEntries(Object.entries(mapped).filter(([, v]) => v)) as Record<string, string>;
        setErrors(Object.keys(fieldErrors).length ? fieldErrors : { submit: data.error || 'We could not complete your booking. Please try again or chat with us.' });
        return;
      }
      writeStorage(CONTACT_KEY, { fullName: name, email: email.trim(), street: street.trim(), phone: phone.trim(), zip });
      trackEvent('booking_complete', { value: total, currency: 'USD', package: packageSlug, size: sizeSlug });
      setResult({ mode: data.mode === 'manual' ? 'manual' : 'verify', code: data.code, emailSent: data.emailSent });
      setStep('done');
      scrollTop();
    } catch {
      setErrors({ submit: 'Network error — please try again.' });
    } finally {
      setSubmitting(false);
    }
  }

  const when = date && time ? `${dayLabel(date, today).long}, ${formatSlot(time)}` : '';
  const stepNumber = step === 'done' ? 3 : step;
  const fromPrice = catalogFromPrice(catalog);

  // ---------------------------------------------------------------- render
  return (
    <div ref={rootRef} data-fastbooking={variant} className={`${styles.root} ${variant === 'modal' ? styles.inModal : styles.inline}`}>
      <header className={styles.header}>
        {step !== 'done' && (
          <p className={styles.stepText}>
            Step {stepNumber} of 3 · {STEP_NAMES[stepNumber - 1]}
          </p>
        )}
        <h2 className={styles.title}>{step === 'done' ? 'Check your email' : `Book a mobile detail${cityName ? ` in ${cityName}` : ''}`}</h2>
        {step !== 'done' && (
          <div className={styles.bar} aria-hidden>
            <span style={{ width: `${(stepNumber / 3) * 100}%` }} />
          </div>
        )}
      </header>

      {/* ------------------------------------------------ 1. SERVICE */}
      {step === 1 && (
        <div className={styles.body}>
          <div className={styles.group}>
            <span className={styles.label}>Vehicle</span>
            <div className={styles.segment} role="radiogroup" aria-label="Vehicle size">
              {catalog.vehicleSizes.map((z) => (
                <button
                  key={z.slug}
                  type="button"
                  role="radio"
                  aria-checked={sizeSlug === z.slug}
                  aria-label={z.name}
                  className={sizeSlug === z.slug ? styles.segmentOn : undefined}
                  onClick={() => setSizeSlug(z.slug)}
                >
                  {z.shortName}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.group}>
            <span className={styles.label}>Service</span>
            {categories.length > 1 && (
              <div className={styles.tabs} role="tablist" aria-label="Service type">
                {categories.map((c) => (
                  <button
                    key={c.slug}
                    type="button"
                    role="tab"
                    aria-selected={activeCategory === c.slug}
                    className={activeCategory === c.slug ? styles.tabOn : undefined}
                    onClick={() => setCategory(c.slug)}
                  >
                    {c.shortName}
                  </button>
                ))}
              </div>
            )}
            <div className={styles.list} role="radiogroup" aria-label="Package">
              {visiblePackages.map((p) => {
                const price = p.prices[sizeSlug];
                const on = packageSlug === p.slug;
                return (
                  <button
                    key={p.slug}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={price === undefined}
                    className={`${styles.row} ${on ? styles.rowOn : ''}`}
                    onClick={() => {
                      setPackageSlug(p.slug);
                      setErrors({});
                    }}
                    title={p.description}
                  >
                    <span className={styles.dot} aria-hidden>{on && <Check size={11} strokeWidth={3} />}</span>
                    <span className={styles.rowMain}>
                      <span className={styles.rowName}>
                        {p.name}
                        {p.featured && <em className={styles.popular}>Popular</em>}
                      </span>
                      <span className={styles.rowMeta}>{p.duration || formatDuration(p.durationMinutes)}</span>
                    </span>
                    <span className={styles.rowPrice}>{price !== undefined ? `$${price}` : '—'}</span>
                  </button>
                );
              })}
            </div>
            {errors.package && <p className={styles.error}>{errors.package}</p>}
            {quoteServices.length > 0 && (
              <p className={styles.note}>
                {quoteServices.map((q) => q.name).join(' or ')}?{' '}
                <button type="button" className={styles.link} onClick={openChat}>Get a free quote</button>
              </p>
            )}
          </div>

          {catalog.addons.length > 0 && pkg && (
            <div className={styles.group}>
              <button type="button" className={styles.link} onClick={() => setShowAddons((v) => !v)} aria-expanded={showAddons}>
                <Plus size={13} /> {showAddons ? 'Hide extras' : `Add extras${addons.length ? ` (${addons.length})` : ''}`}
              </button>
              {showAddons && (
                <div className={styles.extras}>
                  {catalog.addons.map((a) => {
                    const on = addons.includes(a.slug);
                    return (
                      <button
                        key={a.slug}
                        type="button"
                        aria-pressed={on}
                        className={`${styles.extra} ${on ? styles.extraOn : ''}`}
                        onClick={() => setAddons((list) => (on ? list.filter((x) => x !== a.slug) : [...list, a.slug]))}
                        title={a.description}
                      >
                        <span>{a.name}</span>
                        <span>+${a.price}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ------------------------------------------------ 2. DATE & TIME */}
      {step === 2 && (
        <div className={styles.body}>
          {errors.time && <p className={styles.errorBox} role="alert">{errors.time}</p>}
          {loadingDays && !days && <p className={styles.note}>Loading open times…</p>}
          {days && !anyOpen && (
            <p className={styles.note}>
              No open times in the next two weeks. <button type="button" className={styles.link} onClick={openChat}>Chat with us</button> and we’ll fit you in.
            </p>
          )}
          {anyOpen && (
            <>
              <div className={styles.days} role="radiogroup" aria-label="Day">
                {days?.map((d) => {
                  const l = dayLabel(d.date, today);
                  const full = d.slots.length === 0;
                  return (
                    <button
                      key={d.date}
                      type="button"
                      role="radio"
                      aria-checked={date === d.date}
                      aria-label={`${l.long}${full ? ', fully booked' : ''}`}
                      disabled={full}
                      className={`${styles.day} ${date === d.date ? styles.dayOn : ''}`}
                      onClick={() => {
                        setDate(d.date);
                        setTime(d.slots[0] ?? '');
                        setErrors({});
                      }}
                    >
                      <span className={styles.dayTop}>{l.top}</span>
                      <span className={styles.dayNum}>{l.day}</span>
                    </button>
                  );
                })}
              </div>

              {selectedDay && (
                <div className={styles.group}>
                  <span className={styles.label}>{dayLabel(selectedDay.date, today).long}</span>
                  {SLOT_GROUPS.map((g) => {
                    const slots = g.slots.filter((x) => selectedDay.slots.includes(x));
                    if (!slots.length) return null;
                    return (
                      <div key={g.label} className={styles.slotRow}>
                        <span className={styles.slotLabel}>{g.label}</span>
                        <div className={styles.slots}>
                          {slots.map((x) => (
                            <button
                              key={x}
                              type="button"
                              aria-pressed={time === x}
                              className={`${styles.slot} ${time === x ? styles.slotOn : ''}`}
                              onClick={() => {
                                setTime(x);
                                setErrors({});
                              }}
                            >
                              {formatSlot(x).replace(':00', '').replace(/^0/, '')}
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

      {/* ------------------------------------------------ 3. DETAILS */}
      {step === 3 && (
        <form id={`${uid}-details`} className={styles.body} onSubmit={submit} noValidate>
          <p className={styles.summary}>
            {pkg?.name} · {size?.shortName} · {when}
          </p>

          <div aria-hidden="true" className={styles.honeypot}>
            <label>
              Website
              <input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
            </label>
          </div>

          <div className={styles.field}>
            <label htmlFor={`${uid}-name`} className={styles.label}>Name</label>
            <input id={`${uid}-name`} className={`${styles.input} ${errors.fullName ? styles.invalid : ''}`} autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            {errors.fullName && <p className={styles.error}>{errors.fullName}</p>}
          </div>
          <div className={styles.field}>
            <label htmlFor={`${uid}-email`} className={styles.label}>Email</label>
            <input id={`${uid}-email`} type="email" inputMode="email" className={`${styles.input} ${errors.email ? styles.invalid : ''}`} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            {errors.email && <p className={styles.error}>{errors.email}</p>}
          </div>
          <div className={styles.field}>
            <label htmlFor={`${uid}-phone`} className={styles.label}>Mobile number</label>
            <input
              id={`${uid}-phone`}
              type="tel"
              inputMode="tel"
              required
              aria-required="true"
              className={`${styles.input} ${errors.phone ? styles.invalid : ''}`}
              autoComplete="tel"
              placeholder="(206) 555-0123"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setErrors((er) => ({ ...er, phone: '' }));
              }}
            />
            {errors.phone ? <p className={styles.error}>{errors.phone}</p> : <p className={styles.hint}>Only to reach you on the day of service.</p>}
          </div>
          <div className={styles.cols}>
            <div className={styles.field}>
              <label htmlFor={`${uid}-street`} className={styles.label}>Address</label>
              <input id={`${uid}-street`} className={`${styles.input} ${errors.street ? styles.invalid : ''}`} autoComplete="street-address" value={street} onChange={(e) => setStreet(e.target.value)} placeholder="Street, city" />
              {errors.street && <p className={styles.error}>{errors.street}</p>}
            </div>
            <div className={`${styles.field} ${styles.zipField}`}>
              <label htmlFor={`${uid}-zip`} className={styles.label}>ZIP <span className={styles.optional}>optional</span></label>
              <input
                id={`${uid}-zip`}
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={5}
                className={`${styles.input} ${errors.zip || zipWarning ? styles.invalid : ''}`}
                value={zip}
                onChange={(e) => {
                  setZip(e.target.value.replace(/\D/g, '').slice(0, 5));
                  setErrors((er) => ({ ...er, zip: '' }));
                }}
              />
            </div>
          </div>
          {(errors.zip || zipWarning) && <p className={styles.error}>{errors.zip || zipWarning}</p>}

          {showMore ? (
            <div className={styles.field}>
              <label htmlFor={`${uid}-notes`} className={styles.label}>Notes <span className={styles.optional}>optional</span></label>
              <textarea id={`${uid}-notes`} className={styles.input} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Car model, gate code, pet hair…" maxLength={2000} />
            </div>
          ) : (
            <button type="button" className={styles.link} onClick={() => setShowMore(true)}><Plus size={13} /> Add notes</button>
          )}

          {errors.submit && <p className={styles.errorBox} role="alert">{errors.submit}</p>}
          <p className={styles.note}>No payment now. We’ll email you a link to confirm.</p>
        </form>
      )}

      {/* ------------------------------------------------ DONE */}
      {step === 'done' && result && (
        <div className={`${styles.body} ${styles.done}`}>
          <span className={styles.doneIcon}><Mail size={24} /></span>
          {result.mode === 'verify' && result.emailSent !== false ? (
            <p>We sent a link to <strong>{email}</strong>. Open it within 72 hours to confirm <strong>{when}</strong>.</p>
          ) : (
            <p>Thanks, {fullName.split(' ')[0]}! We received your request for <strong>{when}</strong> and will confirm by email.</p>
          )}
          {result.code && <p className={styles.code}>Booking #{result.code}</p>}
          <p className={styles.summary}>
            {pkg?.name} · {size?.shortName}{selectedAddons.length ? ` · +${selectedAddons.length} extra${selectedAddons.length > 1 ? 's' : ''}` : ''} · ${total.toFixed(0)}
          </p>
          <p className={styles.note}>
            Not in your inbox? Check spam, or <button type="button" className={styles.link} onClick={openChat}>chat with us</button>.
          </p>
          {variant === 'modal' && onClose && <button type="button" className={styles.primary} onClick={onClose}>Done</button>}
        </div>
      )}

      {/* ------------------------------------------------ FOOTER */}
      {step !== 'done' && (
        <footer className={styles.footer}>
          <div className={styles.total}>
            {pkg && basePrice !== undefined ? (
              <>
                <span>Total</span>
                <strong>${total.toFixed(0)}</strong>
              </>
            ) : (
              <span>{fromPrice ? `From $${fromPrice}` : ''}</span>
            )}
          </div>
          <div className={styles.actions}>
            {step !== 1 && (
              <button type="button" className={styles.back} onClick={() => { setStep(step === 3 ? 2 : 1); setErrors({}); }} aria-label="Back">
                <ChevronLeft size={18} />
              </button>
            )}
            {step === 1 && (
              <button type="button" className={styles.primary} onClick={next} disabled={!pkg}>
                Continue
              </button>
            )}
            {step === 2 && (
              <button type="button" className={styles.primary} onClick={next} disabled={!date || !time}>
                {time ? `Continue · ${formatSlot(time).replace(':00', '').replace(/^0/, '')}` : 'Pick a time'}
              </button>
            )}
            {step === 3 && (
              <button type="submit" form={`${uid}-details`} className={styles.primary} disabled={submitting}>
                {submitting ? 'Booking…' : 'Book'}
              </button>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}
