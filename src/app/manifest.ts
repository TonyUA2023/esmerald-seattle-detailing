import type { MetadataRoute } from 'next';
import { BUSINESS } from '@/lib/site';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BUSINESS.name,
    short_name: BUSINESS.shortName,
    description: BUSINESS.description,
    start_url: '/',
    display: 'standalone',
    background_color: '#0A1428',
    theme_color: '#0A1428',
    icons: [
      { src: '/favicon.ico', sizes: 'any', type: 'image/x-icon' },
      { src: '/logo/logo.png', sizes: '1360x1426', type: 'image/png', purpose: 'any' },
    ],
  };
}
