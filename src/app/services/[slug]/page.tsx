import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { CheckCircle2, Clock, Droplets, ShieldCheck, Zap, MapPin } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import FastBooking from '@/components/FastBooking';
import FaqSection from '@/components/FaqSection';
import { BookNowButton, ChatButton } from '@/components/CtaButtons';
import styles from '../../locations/locations.module.css';
import { getCatalog } from '@/lib/server/catalog';
import { flattenFeatures, maxPrice, minPrice, type ServicePackage } from '@/lib/catalog-types';
import { serviceKeywordList, serviceKeywords } from '@/lib/service-keywords';
import { JsonLd, BUSINESS_ID, breadcrumbJsonLd } from '@/lib/seo';
import { absoluteUrl } from '@/lib/site';
import { locations } from '@/data/locations';
import { formatDuration } from '@/lib/schedule';
import type { FaqItem } from '@/lib/faq';

export const revalidate = 300;

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const catalog = await getCatalog();
  return catalog.packages.map((p) => ({ slug: p.slug }));
}

async function load(slug: string) {
  const catalog = await getCatalog();
  const pkg = catalog.packages.find((p) => p.slug === slug);
  return { catalog, pkg };
}

const durationText = (p: ServicePackage) => p.duration || formatDuration(p.durationMinutes);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { pkg } = await load(slug);
  if (!pkg) return { title: 'Service not found' };
  const from = minPrice(pkg);
  const kw = serviceKeywords(pkg.name);
  const title = pkg.quoteOnly
    ? `${pkg.name} in Seattle, WA | Free Quote | Esmerald Apex`
    : `${pkg.name} in Seattle, WA | From $${from} | Esmerald Apex`;
  const description = pkg.quoteOnly
    ? `Professional ${kw.primary} in Seattle, Bellevue, Redmond & Kirkland (${durationText(pkg)}). ${pkg.description.split('. ')[0]}. Get a free custom quote in minutes via chat.`
    : `Mobile ${kw.primary} in Seattle, Bellevue, Redmond & Kirkland: ${pkg.name} from $${from} (${durationText(pkg)}). We come to your home or office with our own water & power. Book online in 60 seconds.`;
  const path = `/services/${pkg.slug}`;
  return {
    title: { absolute: title },
    description,
    keywords: serviceKeywordList(pkg.name),
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      siteName: 'Esmerald Apex Mobile Detailing',
      locale: 'en_US',
      type: 'website',
      ...(pkg.image ? { images: [{ url: pkg.image, alt: `${pkg.name} — mobile ${kw.primary} in Seattle` }] } : {}),
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

function serviceFaqs(pkg: ServicePackage, sizes: { slug: string; name: string }[], addonsFrom: number | null): FaqItem[] {
  const kw = serviceKeywords(pkg.name);
  const priceLine = sizes
    .filter((z) => pkg.prices[z.slug] !== undefined)
    .map((z) => `${z.name} $${pkg.prices[z.slug]}`)
    .join(', ');
  return [
    {
      q: `How much does ${pkg.name.toLowerCase()} cost in Seattle?`,
      a: pkg.quoteOnly
        ? `${pkg.name} is priced per vehicle because it depends on the size and the current condition of the paint. Send us a few photos in the chat and we'll give you a free, exact quote — no travel fee inside our service area.`
        : `${pkg.name} costs ${priceLine}. The price is the same anywhere in our Greater Seattle service area — no travel fee — and you only pay after the job is done.`,
    },
    {
      q: `How long does the ${pkg.name} take?`,
      a: `Plan for about ${durationText(pkg)}, depending on the size and condition of the vehicle. You choose the arrival time when you book.`,
    },
    {
      q: `What is included in the ${pkg.name}?`,
      a: `${flattenFeatures(pkg.features).slice(0, 8).join('; ')}.`,
    },
    {
      q: `Do I need to provide water or power for ${kw.primary}?`,
      a: 'No. Our van carries its own water and power, so we can work in a driveway, apartment garage or office parking lot.',
    },
    {
      q: `Where do you offer mobile ${kw.primary}?`,
      a: `Across the Greater Seattle area: Seattle, Bellevue, Redmond, Kirkland, Renton, Bothell, Lynnwood, Everett, Tacoma and ${locations.length - 9} more cities in Washington.`,
    },
    ...(addonsFrom !== null
      ? [{ q: `Can I add extras to the ${pkg.name}?`, a: `Yes — add-ons such as pet hair removal, leather care or glass treatment start at $${addonsFrom} and can be added while booking.` }]
      : []),
  ];
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  const { catalog, pkg } = await load(slug);
  if (!pkg) notFound();

  const kw = serviceKeywords(pkg.name);
  const from = minPrice(pkg);
  const to = maxPrice(pkg);
  const path = `/services/${pkg.slug}`;
  const features = pkg.features;
  const addonsFrom = catalog.addons.length ? Math.min(...catalog.addons.map((a) => a.price)) : null;
  const faqs = serviceFaqs(pkg, catalog.vehicleSizes, addonsFrom);
  const others = catalog.packages.filter((p) => p.slug !== pkg.slug);

  return (
    <main className={styles.page}>
      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'Service',
            name: `${pkg.name} — mobile ${kw.primary} in Seattle, WA`,
            serviceType: kw.primary,
            description: pkg.description,
            url: absoluteUrl(path),
            ...(pkg.image ? { image: absoluteUrl(pkg.image) } : {}),
            provider: { '@id': BUSINESS_ID },
            areaServed: locations.map((l) => ({ '@type': 'City', name: `${l.cityName}, WA` })),
            ...(pkg.quoteOnly
              ? {}
              : { offers: { '@type': 'AggregateOffer', priceCurrency: 'USD', lowPrice: from, highPrice: to, offerCount: Object.keys(pkg.prices).length, availability: 'https://schema.org/InStock' } }),
          },
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Services & Prices', path: '/services' },
            { name: pkg.name, path },
          ]),
        ]}
      />
      <Header />

      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <ol>
          <li><Link href="/">Home</Link></li>
          <li><Link href="/services">Services &amp; Prices</Link></li>
          <li aria-current="page">{pkg.name}</li>
        </ol>
      </nav>

      <section className={styles.hero}>
        <div>
          <p className={styles.eyebrow}><MapPin size={15} /> Mobile {kw.primary} · Greater Seattle, WA</p>
          <h1 className={styles.h1}>
            {pkg.name} <span>in Seattle, WA</span>
          </h1>
          <p className={styles.lead}>
            {pkg.description} {pkg.quoteOnly ? <>Free custom quote</> : <>From <strong>${from}</strong></>} · {durationText(pkg)} · done at your home or office.
          </p>
          <div className={styles.ctaRow}>
            {pkg.quoteOnly ? (
              <>
                <ChatButton className={styles.btnPrimary}>Get a free quote</ChatButton>
                <BookNowButton className={styles.btnSecondary} source={`service_${pkg.slug}_other`}>Book another service</BookNowButton>
              </>
            ) : (
              <>
                <BookNowButton className={styles.btnPrimary} packageSlug={pkg.slug} source={`service_${pkg.slug}`}>Book {pkg.name}</BookNowButton>
                <ChatButton className={styles.btnSecondary}>Ask a question</ChatButton>
              </>
            )}
          </div>
          <ul className={styles.trust}>
            <li><Droplets size={16} /> Own water &amp; power</li>
            <li><ShieldCheck size={16} /> Pay after the service</li>
            <li><Zap size={16} /> Same-day times when available</li>
            <li><Clock size={16} /> {durationText(pkg)}</li>
          </ul>
        </div>
        {pkg.image && (
          <div className={styles.heroImage}>
            <Image src={pkg.image} alt={`${pkg.name} — mobile ${kw.primary} in Seattle`} fill sizes="(max-width: 900px) 100vw, 45vw" style={{ objectFit: 'cover' }} priority />
          </div>
        )}
      </section>

      <div className={styles.sectionAlt}>
        <section className={styles.section} aria-labelledby="price">
          <h2 id="price" className={styles.h2}>{pkg.name} price in Seattle</h2>
          {pkg.quoteOnly ? (
            <>
              <p className={styles.sub}>
                Every vehicle is different, so we quote {kw.primary} individually based on size and paint condition. Send a couple of photos in the chat and get your exact price — usually within minutes, no obligation.
              </p>
              <ChatButton className={styles.btnPrimary}>Get my free quote</ChatButton>
            </>
          ) : (
            <p className={styles.sub}>Flat pricing by vehicle size — no travel fee anywhere in our service area.</p>
          )}
          <div className={styles.priceGrid}>
            {catalog.vehicleSizes.filter((z) => pkg.prices[z.slug] !== undefined).map((z) => (
              <article key={z.slug} className={styles.priceCard}>
                <h3>{z.name}</h3>
                {z.description && <p>{z.description}</p>}
                <p style={{ fontSize: '2rem', fontWeight: 800, color: '#0F172A' }}>${pkg.prices[z.slug]}</p>
                <BookNowButton className={styles.btnPrimary} packageSlug={pkg.slug} sizeSlug={z.slug} source={`service_${pkg.slug}_${z.slug}`}>Book for {z.shortName}</BookNowButton>
              </article>
            ))}
          </div>
        </section>
      </div>

      <section className={styles.section} aria-labelledby="included">
        <h2 id="included" className={styles.h2}>What’s included in our mobile {kw.primary}</h2>
        {Array.isArray(features) ? (
          <ul className={styles.priceRows} style={{ borderTop: 'none', maxWidth: 760 }}>
            {features.map((f) => <li key={f} style={{ justifyContent: 'flex-start', gap: 10 }}><CheckCircle2 size={18} color="#059669" /> {f}</li>)}
          </ul>
        ) : (
          <div className={styles.twoCol}>
            {(['exterior', 'interior'] as const).map((part) => (
              <div key={part}>
                <h3 style={{ fontSize: '1.1rem', marginBottom: 10, textTransform: 'capitalize' }}>{part}</h3>
                <ul className={styles.priceRows} style={{ borderTop: 'none' }}>
                  {features[part].map((f) => <li key={f} style={{ justifyContent: 'flex-start', gap: 10 }}><CheckCircle2 size={18} color="#059669" /> {f}</li>)}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {catalog.addons.length > 0 && (
        <div className={styles.sectionAlt}>
          <section className={styles.section} aria-labelledby="addons">
            <h2 id="addons" className={styles.h2}>Popular add-ons</h2>
            <p className={styles.sub}>Add any of these while booking.</p>
            <ul className={styles.chips}>
              {catalog.addons.map((a) => <li key={a.slug}>{a.name} · +${a.price}</li>)}
            </ul>
          </section>
        </div>
      )}

      <section className={styles.section} aria-labelledby="areas">
        <h2 id="areas" className={styles.h2}>Mobile {kw.primary} near you</h2>
        <p className={styles.sub}>We bring the {pkg.name} to every city in our Greater Seattle service area:</p>
        <ul className={styles.nearby}>
          {locations.map((l) => (
            <li key={l.city}><Link href={`/locations/${l.state}/${l.city}`}>{l.cityName}</Link></li>
          ))}
        </ul>
      </section>

      <FaqSection items={faqs} title={`${pkg.name}: frequently asked questions`} />

      {others.length > 0 && (
        <section className={styles.section} aria-labelledby="other">
          <h2 id="other" className={styles.h2}>Other detailing packages</h2>
          <ul className={styles.nearby}>
            {others.map((o) => (
              <li key={o.slug}><Link href={`/services/${o.slug}`}>{o.name} — {o.quoteOnly ? 'free quote' : `from $${minPrice(o)}`}</Link></li>
            ))}
            <li><Link href="/services">Compare all packages →</Link></li>
          </ul>
        </section>
      )}

      <div className={styles.sectionAlt}>
        <section className={styles.section} id="book" aria-label={`Book ${pkg.name}`}>
          <div className={styles.bookingWrap}>
            <FastBooking catalog={catalog} initialPackage={pkg.quoteOnly ? '' : pkg.slug} variant="inline" />
          </div>
        </section>
      </div>

      <Footer />
    </main>
  );
}
