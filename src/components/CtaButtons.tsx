'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { CalendarCheck, MessageCircle, Check } from 'lucide-react';
import { openBooking, openChat, trackEvent } from '@/lib/ui-events';
import { checkServiceArea, type ServiceAreaResult } from '@/lib/service-area';

/** Opens the global fast-booking modal (usable from server components). */
export function BookNowButton({
  className,
  style,
  packageSlug,
  sizeSlug,
  zip,
  children = 'Book Online',
  source,
}: {
  className?: string;
  style?: React.CSSProperties;
  packageSlug?: string;
  sizeSlug?: string;
  zip?: string;
  children?: React.ReactNode;
  source?: string;
}) {
  return (
    <button
      type="button"
      className={className}
      style={style}
      onClick={() => {
        trackEvent('booking_open', { source: source ?? 'cta', package: packageSlug });
        openBooking({ packageSlug, sizeSlug, zip });
      }}
    >
      <CalendarCheck size={18} aria-hidden /> {children}
    </button>
  );
}

export function ChatButton({ className, style, children = 'Chat with us' }: { className?: string; style?: React.CSSProperties; children?: React.ReactNode }) {
  return (
    <button type="button" className={className} style={style} onClick={openChat}>
      <MessageCircle size={18} aria-hidden /> {children}
    </button>
  );
}

/** Leaflet needs `window`, so the map is only rendered in the browser. */
export const ServiceMap = dynamic(() => import('./MapComponent'), {
  ssr: false,
  loading: () => <div style={{ width: '100%', height: '100%', background: '#EEF2F4' }} aria-hidden />,
});

/** "Do you serve my area?" — instant ZIP check with a booking shortcut. */
export function ZipChecker({ className }: { className?: string }) {
  const [zip, setZip] = useState('');
  const [result, setResult] = useState<ServiceAreaResult | null>(null);

  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const r = checkServiceArea(zip);
        setResult(r);
        trackEvent('zip_check', { in_area: r.ok });
      }}
      style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
    >
      <label htmlFor="zip-check" style={{ fontWeight: 700 }}>Do we serve your area? Enter your ZIP code</label>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <input
          id="zip-check"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={5}
          value={zip}
          onChange={(e) => {
            setZip(e.target.value.replace(/\D/g, '').slice(0, 5));
            setResult(null);
          }}
          placeholder="e.g. 98052"
          style={{ flex: '1 1 140px', maxWidth: 200, padding: '12px 14px', borderRadius: 12, border: '1.5px solid #CBD5E1', fontSize: '1.05rem', letterSpacing: '0.06em' }}
        />
        <button type="submit" style={{ padding: '12px 20px', borderRadius: 999, border: 'none', background: '#0A1428', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
          Check
        </button>
      </div>
      <div aria-live="polite">
        {result?.ok && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', color: '#047857', fontWeight: 600 }}>
            <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
              <Check size={16} /> Yes! We come to {result.city}.
            </span>
            <BookNowButton zip={result.zip} source="zip_checker" style={{ display: 'inline-flex', gap: 6, alignItems: 'center', padding: '10px 18px', borderRadius: 999, border: 'none', background: '#059669', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
              Book now
            </BookNowButton>
            {result.citySlug && <Link href={`/locations/wa/${result.citySlug}`} style={{ textDecoration: 'underline' }}>Detailing in {result.city}</Link>}
          </div>
        )}
        {result && !result.ok && <p style={{ color: result.reason === 'invalid' ? '#B91C1C' : '#92400E', fontWeight: 500 }}>{result.message}</p>}
      </div>
    </form>
  );
}
