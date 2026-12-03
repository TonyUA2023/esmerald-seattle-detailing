import type { Metadata } from 'next';
import HomeClient from './HomeClient';
import { getCatalog } from '@/lib/server/catalog';
import { JsonLd, businessJsonLd, websiteJsonLd } from '@/lib/seo';
import { minPrice } from '@/lib/catalog-types';
import FaqSection from '@/components/FaqSection';
import MakesSection from '@/components/MakesSection';
import GoogleReviews from '@/components/GoogleReviews';
import { generalFaqs } from '@/lib/faq';

// Re-rendered at most every 5 minutes; admin price changes revalidate it immediately.
export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const catalog = await getCatalog();
  const from = catalog.packages.length ? Math.min(...catalog.packages.map(minPrice)) : null;
  const description = `Mobile car detailing in Seattle, Bellevue, Redmond, Kirkland & the Greater Seattle area. Interior deep cleaning, paint decontamination & wax at your home or office${from ? ` — from $${from}` : ''}. Book online in 60 seconds.`;
  return {
    title: { absolute: 'Mobile Car Detailing Seattle, WA | Esmerald Apex Mobile Detailing' },
    description,
    alternates: { canonical: '/' },
    openGraph: {
      title: 'Mobile Car Detailing in Seattle — We Come to You | Esmerald Apex',
      description,
      url: '/',
      type: 'website',
      siteName: 'Esmerald Apex Mobile Detailing',
      locale: 'en_US',
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Mobile Car Detailing in Seattle — We Come to You',
      description,
    },
  };
}

export default async function Home() {
  const catalog = await getCatalog();
  return (
    <>
      <JsonLd data={[businessJsonLd(catalog), websiteJsonLd()]} />
      <HomeClient catalog={catalog}>
        <MakesSection />
        <GoogleReviews />
        <FaqSection items={generalFaqs(catalog)} />
      </HomeClient>
    </>
  );
}
