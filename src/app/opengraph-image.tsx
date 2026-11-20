import { OG_SIZE, renderOgImage } from '@/lib/og-image';

export const alt = 'Esmerald Apex — Premium mobile car detailing in Seattle, Bellevue, Redmond & Kirkland';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default async function Image() {
  return renderOgImage({
    eyebrow: 'Seattle · Bellevue · Redmond · Kirkland',
    title: 'Premium Mobile Car Detailing',
    subtitle: 'Showroom shine at your home or office. Interior deep clean, paint decontamination & wax.',
  });
}
