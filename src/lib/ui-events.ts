/**
 * Tiny browser event bus so any button (header, footer, city pages, chatbot)
 * can open the fast-booking modal or the chat without prop drilling.
 */
export const OPEN_BOOKING_EVENT = 'esm:open-booking';
export const OPEN_CHAT_EVENT = 'esm:open-chat';

export interface OpenBookingDetail {
  packageSlug?: string;
  sizeSlug?: string;
  zip?: string;
}

export function openBooking(detail: OpenBookingDetail = {}) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<OpenBookingDetail>(OPEN_BOOKING_EVENT, { detail }));
}

export function openChat() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_CHAT_EVENT));
}

type DataLayerWindow = Window & { dataLayer?: Record<string, unknown>[] };

/** Push a conversion event to Google Tag Manager / GA4 (no-op if not loaded). */
export function trackEvent(event: string, params: Record<string, unknown> = {}) {
  if (typeof window === 'undefined') return;
  const w = window as DataLayerWindow;
  w.dataLayer = w.dataLayer || [];
  w.dataLayer.push({ event, ...params });
}
