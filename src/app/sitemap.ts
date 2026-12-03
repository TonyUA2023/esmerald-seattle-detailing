import type { MetadataRoute } from 'next';
import { locations } from '@/data/locations';
import { SITE_URL } from '@/lib/site';
import { getCatalog } from '@/lib/server/catalog';

// Regenerated with the catalog so new packages added in the admin panel get indexed.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const catalog = await getCatalog();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 1.0,
      images: [`${SITE_URL}/hero_bg_new.png`, `${SITE_URL}/esmerald_van.png`],
    },
    {
      url: `${SITE_URL}/services`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.9,
      images: [`${SITE_URL}/imagenes/18.png`, `${SITE_URL}/imagenes/31.png`],
    },
    {
      url: `${SITE_URL}/book`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/locations`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/gallery`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.7,
      images: [`${SITE_URL}/gallery_1.png`, `${SITE_URL}/gallery_2.png`, `${SITE_URL}/gallery_3.png`],
    },
  ];

  // One landing page per detailing package ("Signature Interior Detail in Seattle, WA")
  const serviceRoutes: MetadataRoute.Sitemap = catalog.packages.map((p) => ({
    url: `${SITE_URL}/services/${p.slug}`,
    lastModified: now,
    changeFrequency: 'weekly',
    priority: 0.85,
    ...(p.image ? { images: [`${SITE_URL}${p.image}`] } : {}),
  }));

  // Local SEO landing pages
  const locationRoutes: MetadataRoute.Sitemap = locations.map((loc) => ({
    url: `${SITE_URL}/locations/${loc.state}/${loc.city}`,
    lastModified: now,
    changeFrequency: 'monthly',
    priority: loc.region === 'Seattle' || loc.region === 'Eastside' ? 0.8 : 0.7,
  }));

  return [...staticRoutes, ...serviceRoutes, ...locationRoutes];
}
