import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { ShieldCheck, Droplets, Zap, MapPin, Mail } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import FastBooking from '@/components/FastBooking';
import FaqSection from '@/components/FaqSection';
import { BookNowButton, ChatButton, ServiceMap } from '@/components/CtaButtons';
import styles from '../../locations.module.css';
import { getLocation, locations } from '@/data/locations';
import { getCatalog } from '@/lib/server/catalog';
import { bookablePackages, catalogFromPrice } from '@/lib/catalog-types';
import { cityFaqs } from '@/lib/faq';
import { JsonLd, breadcrumbJsonLd, localServiceJsonLd } from '@/lib/seo';

export const revalidate = 300;
export const dynamicParams = false; // unknown cities → 404 (we only serve these areas)

interface Props {
  params: Promise<{ state: string; city: string }>;
}

const HERO_IMAGES = ['/imagenes/18.png', '/imagenes/31.png', '/imagenes/12.png', '/imagenes/23.png', '/imagenes/24.png', '/imagenes/17.png', '/work_1.png', '/work_2.png', '/work_3.png', '/work_4.png', '/gallery_1.png', '/gallery_2.png', '/gallery_3.png'];

export function generateStaticParams() {
  return locations.map((l) => ({ state: l.state, city: l.city }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { state, city } = await params;
  const loc = getLocation(state, city);
  if (!loc) return { title: 'Service area not found' };
  const catalog = await getCatalog();
  const from = catalogFromPrice(catalog);
  const title = `Mobile Car Detailing ${loc.cityName}, WA${from ? ` | From $${from}` : ''} | Esmerald Apex`;
  const description = `Mobile car detailing in ${loc.cityName}, WA — we come to your home or office in ${loc.neighborhoods.slice(0, 3).join(', ')} and all of ${loc.cityName}. Interior & exterior detailing, own water & power.${from ? ` From $${from}.` : ''} Book online in 60 seconds.`;
  const path = `/locations/${loc.state}/${loc.city}`;
  return {
    title: { absolute: title },
    description,
    keywords: [
      `mobile car detailing ${loc.cityName}`,
      `car detailing ${loc.cityName} WA`,
      `mobile auto detailing ${loc.cityName}`,
      `interior car cleaning ${loc.cityName}`,
      `car wash at home ${loc.cityName}`,
      ...loc.neighborhoods.slice(0, 3).map((n) => `car detailing ${n}`),
    ],
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: 'Esmerald Apex Mobile Detailing', locale: 'en_US', type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
    other: {
      'geo.region': 'US-WA',
      'geo.placename': `${loc.cityName}, Washington`,
      'geo.position': `${loc.lat};${loc.lng}`,
      ICBM: `${loc.lat}, ${loc.lng}`,
    },
  };
}

export default async function LocationPage({ params }: Props) {
  const { state, city } = await params;
  const loc = getLocation(state, city);
  if (!loc) notFound();

  const catalog = await getCatalog();
  const from = catalogFromPrice(catalog);
  const path = `/locations/${loc.state}/${loc.city}`;
  const faqs = cityFaqs(loc, catalog);
  const nearby = loc.nearby.map((slug) => locations.find((l) => l.city === slug)).filter((l): l is NonNullable<typeof l> => Boolean(l));
  const heroImage = HERO_IMAGES[locations.indexOf(loc) % HERO_IMAGES.length];
  const zip = loc.zips[0];

  return (
    <main className={styles.page}>
      <JsonLd
        data={[
          localServiceJsonLd(loc.cityName, loc.stateName, path, catalog, loc.zips),
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Service Areas', path: '/locations' },
            { name: `${loc.cityName}, WA`, path },
          ]),
        ]}
      />
      <Header />

      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <ol>
          <li><Link href="/">Home</Link></li>
          <li><Link href="/locations">Service Areas</Link></li>
          <li aria-current="page">{loc.cityName}, WA</li>
        </ol>
      </nav>

      <section className={styles.hero}>
        <div>
          <p className={styles.eyebrow}><MapPin size={15} /> Serving {loc.cityName} · {loc.county} County, WA</p>
          <h1 className={styles.h1}>
            Mobile Car Detailing in <span>{loc.cityName}, WA</span>
          </h1>
          <p className={styles.lead}>
            {loc.intro} {from ? `Packages from $${from} — ` : ''}book online in about a minute and we’ll email you to confirm.
          </p>
          <div className={styles.ctaRow}>
            <BookNowButton className={styles.btnPrimary} zip={zip} source={`city_${loc.city}`}>Book in {loc.cityName}</BookNowButton>
            <ChatButton className={styles.btnSecondary}>Chat with us</ChatButton>
          </div>
          <ul className={styles.trust}>
            <li><Droplets size={16} /> Own water &amp; power</li>
            <li><ShieldCheck size={16} /> Pay after the service</li>
            <li><Zap size={16} /> Same-day times when available</li>
            <li><Mail size={16} /> Email confirmation</li>
          </ul>
        </div>
        <div className={styles.heroImage}>
          <Image src={heroImage} alt={`Mobile car detailing result in ${loc.cityName}, WA`} fill sizes="(max-width: 900px) 100vw, 45vw" style={{ objectFit: 'cover' }} priority />
        </div>
      </section>

      <div className={styles.sectionAlt}>
        <section className={styles.section} aria-labelledby="prices">
          <h2 id="prices" className={styles.h2}>Mobile detailing prices in {loc.cityName}</h2>
          <p className={styles.sub}>Same price anywhere in {loc.cityName} — no travel fee inside our service area. You see the exact price for your vehicle before you book.</p>
          <div className={styles.priceGrid}>
            {bookablePackages(catalog).map((p) => (
              <article key={p.slug} className={`${styles.priceCard} ${p.featured ? styles.priceCardFeatured : ''}`}>
                <h3><Link href={`/services/${p.slug}`}>{p.name}</Link></h3>
                <p>{p.description}</p>
                <ul className={styles.priceRows}>
                  {catalog.vehicleSizes.filter((z) => p.prices[z.slug] !== undefined).map((z) => (
                    <li key={z.slug}><span>{z.name}</span><strong>${p.prices[z.slug]}</strong></li>
                  ))}
                </ul>
                <BookNowButton className={styles.btnPrimary} packageSlug={p.slug} zip={zip} source={`city_${loc.city}_price`}>Book {p.name}</BookNowButton>
              </article>
            ))}
          </div>
          {catalog.packages.some((p) => p.quoteOnly) && (
            <p className={styles.sub} style={{ marginTop: 24, marginBottom: 0 }}>
              Also in {loc.cityName}:{' '}
              {catalog.packages.filter((p) => p.quoteOnly).map((p, i, arr) => (
                <span key={p.slug}>
                  <Link href={`/services/${p.slug}`} style={{ color: '#047857', fontWeight: 600, textDecoration: 'underline' }}>{p.name.toLowerCase()} in {loc.cityName}</Link>
                  {i < arr.length - 1 ? ' and ' : ''}
                </span>
              ))}{' '}
              — free custom quote.
            </p>
          )}
        </section>
      </div>

      <section className={styles.section} aria-labelledby="where">
        <div className={styles.twoCol}>
          <div>
            <h2 id="where" className={styles.h2}>Where we detail in {loc.cityName}</h2>
            <p className={styles.sub}>
              We come to you anywhere in {loc.cityName} — driveways, apartment and condo garages, and office parking lots near {loc.roads.join(', ')}. Typical drive from central Seattle: {loc.minutesFromSeattle ? `about ${loc.minutesFromSeattle} minutes` : 'we’re already here'}, and it costs you nothing extra.
            </p>
            <h3 style={{ fontSize: '1rem', marginBottom: 10 }}>Neighborhoods</h3>
            <ul className={styles.chips}>
              {loc.neighborhoods.map((n) => <li key={n}>{n}</li>)}
            </ul>
            <h3 style={{ fontSize: '1rem', marginBottom: 6 }}>ZIP codes</h3>
            <p className={styles.zipList}>{loc.zips.join(' · ')}</p>
          </div>
          <div className={styles.mapBox}>
            <ServiceMap focusCity={loc.city} />
          </div>
        </div>
      </section>

      <div className={styles.sectionAlt}>
        <section className={styles.section} aria-labelledby="tip">
          <h2 id="tip" className={styles.h2}>Car-care tip for {loc.cityName} drivers</h2>
          <p className={styles.tip}>{loc.localTip}</p>
        </section>
      </div>

      <section className={styles.section} aria-labelledby="how">
        <h2 id="how" className={styles.h2}>How it works</h2>
        <ol className={styles.steps}>
          <li><h3>Book online in a minute</h3><p>Enter your {loc.cityName} ZIP, pick your package and the earliest open time.</p></li>
          <li><h3>Confirm by email</h3><p>We email you a link to confirm. Questions? Reply to the email or use the chat.</p></li>
          <li><h3>We come to you</h3><p>Our self-contained van arrives at your address with its own water and power. Pay after the job.</p></li>
        </ol>
      </section>

      <FaqSection items={faqs} title={`Mobile detailing in ${loc.cityName}: FAQ`} />

      {nearby.length > 0 && (
        <section className={styles.section} aria-labelledby="nearby">
          <h2 id="nearby" className={styles.h2}>We also serve near {loc.cityName}</h2>
          <ul className={styles.nearby}>
            {nearby.map((n) => (
              <li key={n.city}><Link href={`/locations/${n.state}/${n.city}`}>Mobile detailing in {n.cityName}</Link></li>
            ))}
            <li><Link href="/locations">All service areas →</Link></li>
          </ul>
        </section>
      )}

      <div className={styles.sectionAlt}>
        <section className={styles.section} id="book" aria-label={`Book mobile detailing in ${loc.cityName}`}>
          <div className={styles.bookingWrap}>
            <FastBooking catalog={catalog} initialZip={zip} cityName={loc.cityName} variant="inline" />
          </div>
        </section>
      </div>

      <Footer />
    </main>
  );
}
