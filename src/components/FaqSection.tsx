import { JsonLd } from '@/lib/seo';
import { faqJsonLd, type FaqItem } from '@/lib/faq';

/** Visible FAQ (native <details>, no JS) + FAQPage structured data. */
export default function FaqSection({ items, title = 'Frequently asked questions', id = 'faq' }: { items: FaqItem[]; title?: string; id?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} style={{ padding: '64px 16px', background: '#F8FAFC' }}>
      <JsonLd data={faqJsonLd(items)} />
      <div style={{ maxWidth: 820, margin: '0 auto' }}>
        <h2 id={`${id}-title`} style={{ fontSize: 'clamp(1.5rem, 3vw, 2rem)', marginBottom: 24, textAlign: 'center' }}>{title}</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {items.map((f) => (
            <details key={f.q} style={{ background: '#fff', border: '1px solid #E2E8F0', borderRadius: 14, padding: '16px 20px' }}>
              <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '1rem', color: '#0F172A' }}>{f.q}</summary>
              <p style={{ marginTop: 10, color: '#475569', lineHeight: 1.65 }}>{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
