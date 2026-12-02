import type { Metadata } from 'next';
import Link from 'next/link';
import { MapPin } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import FaqSection from '@/components/FaqSection';
import { BookNowButton, ChatButton, ServiceMap, ZipChecker } from '@/components/CtaButtons';
import styles from './locations.module.css';
import { REGIONS, locations } from '@/data/locations';
import { getCatalog } from '@/lib/server/catalog';
import { generalFaqs } from '@/lib/faq';
import { JsonLd, breadcrumbJsonLd } from '@/lib/seo';
import { absoluteUrl } from '@/lib/site';

export const revalidate = 300;

const REGION_TITLES: Record<string, string> = {
  Seattle: 'Seattle',
  Eastside: 'Eastside (Bellevue, Redmond, Kirkland & more)',
  'North End': 'North King & Snohomish County',
  'South King': 'South King County',
  'South Sound': 'Tacoma & Pierce County',
};

export const metadata: Metadata = {
  title: { absolute: 'Mobile Car Detailing Service Areas | Greater Seattle, WA | Esmerald Apex' },
  description: `We bring mobile car detailing to ${locations.length} cities in the Greater Seattle area: Seattle, Bellevue, Redmond, Kirkland, Renton, Bothell, Everett, Tacoma and more. Check your ZIP and book online.`,
  alternates: { canonical: '/locations' },
  openGraph: {
    title: 'Mobile Car Detailing Service Areas — Greater Seattle, WA',
    description: `Find your city: ${locations.length} service areas across King, Snohomish and Pierce counties.`,
    url: '/locations',
    siteName: 'Esmerald Apex Mobile Detailing',
    locale: 'en_US',
    type: 'website',
  },
  twitter: { card: 'summary_large_image' },
};

export default async function LocationsHub() {
  const catalog = await getCatalog();
  const faqs = generalFaqs(catalog).filter((f) => /areas|book|water/i.test(f.q));

  return (
    <main className={styles.page}>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Service Areas', path: '/locations' },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: 'Mobile car detailing service areas',
            itemListElement: locations.map((l, i) => ({ '@type': 'ListItem', position: i + 1, name: `${l.cityName}, WA`, url: absoluteUrl(`/locations/${l.state}/${l.city}`) })),
          },
        ]}
      />
      <Header />

      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <ol>
          <li><Link href="/">Home</Link></li>
          <li aria-current="page">Service Areas</li>
        </ol>
      </nav>

      <section className={styles.hero}>
        <div>
          <p className={styles.eyebrow}><MapPin size={15} /> Washington State · Greater Seattle only</p>
          <h1 className={styles.h1}>Mobile Car Detailing <span>Service Areas</span></h1>
          <p className={styles.lead}>
            We bring a fully equipped detailing van to {locations.length} cities around Seattle — from Everett to Tacoma and from Puget Sound to Issaquah. Enter your ZIP to check instantly.
          </p>
          <div className={styles.zipBox}>
            <ZipChecker />
          </div>
          <p className={styles.notice} style={{ marginTop: 16 }}>
            We only serve the Greater Seattle area in Washington State. We don’t have teams in other states (for example New York or California).
          </p>
        </div>
        <div className={styles.mapBox} style={{ height: 460 }}>
          <ServiceMap />
        </div>
      </section>

      <div className={styles.sectionAlt}>
        <section className={styles.section}>
          {REGIONS.map((region) => {
            const list = locations.filter((l) => l.region === region);
            if (!list.length) return null;
            return (
              <div key={region} className={styles.region}>
                <h2>{REGION_TITLES[region] ?? region}</h2>
                <div className={styles.regionGrid}>
                  {list.map((l) => (
                    <Link key={l.city} href={`/locations/${l.state}/${l.city}`} className={styles.cityCard}>
                      <h3>Mobile detailing in {l.cityName}</h3>
                      <p>{l.neighborhoods.slice(0, 4).join(' · ')}</p>
                      <span className={styles.cityMeta}>{l.county} County · ZIP {l.zips.slice(0, 3).join(', ')}{l.zips.length > 3 ? '…' : ''}</span>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
          <div className={styles.ctaRow} style={{ justifyContent: 'center' }}>
            <BookNowButton className={styles.btnPrimary} source="locations_hub">Book online in 60 seconds</BookNowButton>
            <ChatButton className={styles.btnSecondary}>Not sure? Chat with us</ChatButton>
          </div>
        </section>
      </div>

      <FaqSection items={faqs} title="Service area questions" />
      <Footer />
    </main>
  );
}
