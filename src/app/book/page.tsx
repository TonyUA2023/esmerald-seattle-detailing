import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck, Droplets, Mail, MessageCircle } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import FastBooking from '@/components/FastBooking';
import FaqSection from '@/components/FaqSection';
import styles from '../locations/locations.module.css';
import { getCatalog } from '@/lib/server/catalog';
import { generalFaqs } from '@/lib/faq';
import { JsonLd, breadcrumbJsonLd } from '@/lib/seo';
import { minPrice } from '@/lib/catalog-types';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const catalog = await getCatalog();
  const from = catalog.packages.length ? Math.min(...catalog.packages.map(minPrice)) : null;
  const description = `Book mobile car detailing online in the Greater Seattle area in about 60 seconds. See real open times, the exact price${from ? ` (from $${from})` : ''} and confirm by email. No deposit.`;
  return {
    title: { absolute: 'Book Mobile Car Detailing Online | Seattle & Eastside | Esmerald Apex' },
    description,
    alternates: { canonical: '/book' },
    openGraph: { title: 'Book Mobile Car Detailing Online — Greater Seattle', description, url: '/book', siteName: 'Esmerald Apex Mobile Detailing', locale: 'en_US', type: 'website' },
    twitter: { card: 'summary_large_image' },
  };
}

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');

export default async function BookPage({ searchParams }: { searchParams: Promise<SP> }) {
  const [catalog, sp] = await Promise.all([getCatalog(), searchParams]);
  const zip = one(sp.zip).replace(/\D/g, '').slice(0, 5);

  return (
    <main className={styles.page}>
      <JsonLd data={breadcrumbJsonLd([{ name: 'Home', path: '/' }, { name: 'Book Online', path: '/book' }])} />
      <Header />
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <ol>
          <li><Link href="/">Home</Link></li>
          <li aria-current="page">Book Online</li>
        </ol>
      </nav>

      <section className={styles.section} style={{ paddingTop: 24 }}>
        <h1 className={styles.h1} style={{ textAlign: 'center' }}>Book your mobile detail <span>online</span></h1>
        <p className={styles.lead} style={{ textAlign: 'center', marginLeft: 'auto', marginRight: 'auto' }}>
          Greater Seattle, WA only · real-time availability · no deposit · confirmation by email.
        </p>
        <div className={styles.bookingWrap}>
          <FastBooking catalog={catalog} variant="inline" initialPackage={one(sp.package)} initialSize={one(sp.size)} initialZip={zip} />
        </div>
        <ul className={styles.trust} style={{ justifyContent: 'center', marginTop: 24 }}>
          <li><Droplets size={16} /> We bring our own water &amp; power</li>
          <li><ShieldCheck size={16} /> Pay after the service</li>
          <li><Mail size={16} /> Confirmation &amp; reminders by email</li>
          <li><MessageCircle size={16} /> Questions? Use the chat</li>
        </ul>
      </section>

      <FaqSection items={generalFaqs(catalog)} />
      <Footer />
    </main>
  );
}
