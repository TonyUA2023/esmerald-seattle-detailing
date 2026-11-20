import { OG_SIZE, renderOgImage } from '@/lib/og-image';
import { locations } from '@/data/locations';

export const alt = 'Mobile auto detailing — Esmerald Apex';
export const size = OG_SIZE;
export const contentType = 'image/png';

export function generateStaticParams() {
  return locations.map((l) => ({ state: l.state, city: l.city }));
}

export default async function Image({ params }: { params: Promise<{ state: string; city: string }> }) {
  const { state, city } = await params;
  const location = locations.find((l) => l.state === state && l.city === city);
  const cityName = location?.cityName ?? 'Seattle';
  return renderOgImage({
    eyebrow: `Serving ${cityName}, ${location?.state.toUpperCase() ?? 'WA'}`,
    title: `Mobile Car Detailing in ${cityName}`,
    subtitle: 'We bring a fully equipped detailing van to your driveway or office. Book online today.',
  });
}
