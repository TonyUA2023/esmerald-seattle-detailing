/**
 * Structured data (schema.org JSON-LD) helpers for local SEO and rich results.
 * Search engines and social networks read these to understand the business,
 * its services, prices and service area.
 */
import { BUSINESS, SITE_URL, SOCIAL_LINKS, absoluteUrl } from '@/lib/site';
import { locations } from '@/data/locations';
import { flattenFeatures, maxPrice, minPrice, type Catalog } from '@/lib/catalog-types';

type Json = Record<string, unknown>;

export const BUSINESS_ID = `${SITE_URL}/#business`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

export function JsonLd({ data }: { data: Json | Json[] }) {
  return (
    <script
      type="application/ld+json"
      // Escape "<" so content can never close the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}

export function offerCatalogJsonLd(catalog: Catalog): Json {
  return {
    '@type': 'OfferCatalog',
    name: 'Mobile Auto Detailing Packages',
    itemListElement: catalog.packages.map((p) => ({
      '@type': 'Offer',
      url: absoluteUrl(`/services/${p.slug}`),
      itemOffered: {
        '@type': 'Service',
        name: p.name,
        description: p.description,
        serviceType: 'Mobile car detailing',
        provider: { '@id': BUSINESS_ID },
      },
      // Custom-quote services (no price yet) are listed without a price.
      ...(p.quoteOnly
        ? {}
        : {
            priceSpecification: {
              '@type': 'PriceSpecification',
              priceCurrency: 'USD',
              minPrice: minPrice(p),
              maxPrice: maxPrice(p),
            },
          }),
      availability: 'https://schema.org/InStock',
    })),
  };
}

export function businessJsonLd(catalog?: Catalog): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'AutoWash',
    '@id': BUSINESS_ID,
    name: BUSINESS.name,
    alternateName: BUSINESS.shortName,
    description: BUSINESS.description,
    url: SITE_URL,
    logo: absoluteUrl(BUSINESS.logo),
    image: [absoluteUrl(BUSINESS.ogImage), absoluteUrl('/esmerald_van.png'), absoluteUrl('/imagenes/18.png')],
    email: BUSINESS.email,
    priceRange: '$$',
    currenciesAccepted: 'USD',
    paymentAccepted: 'Cash, Credit Card',
    address: {
      '@type': 'PostalAddress',
      addressLocality: BUSINESS.city,
      addressRegion: BUSINESS.region,
      addressCountry: BUSINESS.country,
    },
    geo: { '@type': 'GeoCoordinates', latitude: BUSINESS.geo.latitude, longitude: BUSINESS.geo.longitude },
    // Service-area business: Greater Seattle only (helps Google avoid showing us to e.g. New York searches).
    areaServed: [
      { '@type': 'GeoCircle', geoMidpoint: { '@type': 'GeoCoordinates', latitude: 47.6, longitude: -122.25 }, geoRadius: 60000 },
      ...locations.map((l) => ({ '@type': 'City', name: `${l.cityName}, ${l.stateName}`, url: absoluteUrl(`/locations/${l.state}/${l.city}`) })),
    ],
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer service',
      email: BUSINESS.email,
      url: absoluteUrl('/?chat=open'),
      areaServed: 'US-WA',
      availableLanguage: ['English', 'Spanish'],
    },
    knowsAbout: ['Mobile car detailing', 'Interior car cleaning', 'Paint decontamination', 'Car wax and sealant', 'Pet hair removal'],
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        opens: BUSINESS.openingHours.opens,
        closes: BUSINESS.openingHours.closes,
      },
    ],
    potentialAction: {
      '@type': 'ReserveAction',
      target: { '@type': 'EntryPoint', urlTemplate: absoluteUrl('/services'), actionPlatform: ['https://schema.org/DesktopWebPlatform', 'https://schema.org/MobileWebPlatform'] },
      result: { '@type': 'Reservation', name: 'Mobile detailing appointment' },
    },
    ...(SOCIAL_LINKS.length ? { sameAs: SOCIAL_LINKS.map((s) => s.url) } : {}),
    ...(catalog && catalog.packages.length ? { hasOfferCatalog: offerCatalogJsonLd(catalog) } : {}),
  };
}

export function websiteJsonLd(): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    url: SITE_URL,
    name: BUSINESS.name,
    inLanguage: 'en-US',
    publisher: { '@id': BUSINESS_ID },
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function servicesItemListJsonLd(catalog: Catalog): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Mobile Detailing Packages & Prices',
    itemListElement: catalog.packages.map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': 'Service',
        name: p.name,
        description: p.description,
        ...(p.image ? { image: absoluteUrl(p.image) } : {}),
        serviceType: 'Mobile car detailing',
        provider: { '@id': BUSINESS_ID },
        areaServed: locations.map((l) => l.cityName),
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: `${p.name} — what's included`,
          itemListElement: flattenFeatures(p.features).slice(0, 12).map((f) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: f } })),
        },
        url: absoluteUrl(`/services/${p.slug}`),
        ...(p.quoteOnly
          ? {}
          : {
              offers: {
                '@type': 'AggregateOffer',
                priceCurrency: 'USD',
                lowPrice: minPrice(p),
                highPrice: maxPrice(p),
                offerCount: Object.keys(p.prices).length,
              },
            }),
      },
    })),
  };
}

export function localServiceJsonLd(cityName: string, stateName: string, path: string, catalog?: Catalog, zips: string[] = []): Json {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: `Mobile Car Detailing in ${cityName}, ${stateName}`,
    serviceType: 'Mobile car detailing',
    url: absoluteUrl(path),
    provider: { '@id': BUSINESS_ID },
    areaServed: [
      { '@type': 'City', name: `${cityName}, ${stateName}`, containedInPlace: { '@type': 'State', name: 'Washington' } },
      ...zips.map((z) => ({ '@type': 'PostalCodeSpecification', postalCode: z, addressCountry: 'US' })),
    ],
    ...(catalog && catalog.packages.length ? { hasOfferCatalog: offerCatalogJsonLd(catalog) } : {}),
  };
}
