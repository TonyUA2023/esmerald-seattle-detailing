'use client';

import Script from 'next/script';

/**
 * Live Google reviews (Elfsight widget, same approach the top local competitor uses).
 * Only rendered when NEXT_PUBLIC_ELFSIGHT_REVIEWS_ID is set, e.g. "a1b2c3d4-…".
 */
const WIDGET_ID = process.env.NEXT_PUBLIC_ELFSIGHT_REVIEWS_ID || '';

export default function GoogleReviews() {
  if (!WIDGET_ID) return null;
  return (
    <section aria-labelledby="google-reviews-title" style={{ padding: '56px 16px', background: '#F8FAFC' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <h2 id="google-reviews-title" style={{ fontSize: 'clamp(1.5rem, 3vw, 2rem)', textAlign: 'center', marginBottom: 24 }}>
          What Seattle drivers say on Google
        </h2>
        <div className={`elfsight-app-${WIDGET_ID}`} data-elfsight-app-lazy />
      </div>
      <Script src="https://elfsightcdn.com/platform.js" strategy="lazyOnload" />
    </section>
  );
}
