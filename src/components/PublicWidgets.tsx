'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import ChatWidget from './ChatWidget';
import MobileBookBar from './MobileBookBar';
import { OPEN_BOOKING_EVENT, type OpenBookingDetail } from '@/lib/ui-events';

const BookingModal = dynamic(() => import('./BookingModal'), { ssr: false });

/**
 * Customer-facing widgets shared by every public page:
 *  - the chatbot
 *  - a global fast-booking modal opened via openBooking() (chat, header, city pages, ?book=1 links)
 * Not loaded inside the admin panel or the email-confirmation page.
 */
export default function PublicWidgets() {
  const pathname = usePathname() ?? '';
  const [booking, setBooking] = useState<OpenBookingDetail | null>(null);
  const close = useCallback(() => setBooking(null), []);

  useEffect(() => {
    const onOpen = (e: Event) => setBooking((e as CustomEvent<OpenBookingDetail>).detail ?? {});
    window.addEventListener(OPEN_BOOKING_EVENT, onOpen);
    const params = new URLSearchParams(window.location.search);
    if (params.get('book') === '1') {
      // Deep link from emails/ads (?book=1) — reading the URL is a one-time external sync.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setBooking({ packageSlug: params.get('package') ?? undefined, sizeSlug: params.get('size') ?? undefined, zip: params.get('zip') ?? undefined });
    }
    return () => window.removeEventListener(OPEN_BOOKING_EVENT, onOpen);
  }, []);

  if (pathname.startsWith('/admin') || pathname.startsWith('/booking')) return null;

  return (
    <>
      <ChatWidget />
      {!booking && !pathname.startsWith('/book') && <MobileBookBar />}
      {booking && (
        <BookingModal
          isOpen
          onClose={close}
          initialServiceId={booking.packageSlug}
          initialVehicleSize={booking.sizeSlug}
          initialZip={booking.zip}
        />
      )}
    </>
  );
}
