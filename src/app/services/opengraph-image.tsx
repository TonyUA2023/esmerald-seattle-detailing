import { OG_SIZE, renderOgImage } from '@/lib/og-image';
import { getCatalog } from '@/lib/server/catalog';
import { catalogFromPrice } from '@/lib/catalog-types';

export const alt = 'Mobile detailing packages and prices — Esmerald Apex Seattle';
export const size = OG_SIZE;
export const contentType = 'image/png';
export const revalidate = 3600;

export default async function Image() {
  const catalog = await getCatalog();
  const from = catalogFromPrice(catalog);
  return renderOgImage({
    eyebrow: 'Packages & Prices',
    title: from ? `Mobile Detailing from $${from}` : 'Mobile Detailing Packages',
    subtitle: catalog.packages.map((p) => p.name).slice(0, 3).join(' · '),
  });
}
