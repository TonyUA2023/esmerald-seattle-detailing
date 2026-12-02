import type { MetadataRoute } from 'next';
import { locations } from '@/data/locations';
import { SITE_URL } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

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

  // Local SEO landing pages
  const locationRoutes: MetadataRoute.Sitemap = locations.map((loc) => ({
    url: `${SITE_URL}/locations/${loc.state}/${loc.city}`,
    lastModified: now,
    changeFrequency: 'monthly',
    priority: loc.region === 'Seattle' || loc.region === 'Eastside' ? 0.8 : 0.7,
  }));

  return [...staticRoutes, ...locationRoutes];
}
