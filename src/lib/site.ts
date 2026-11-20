/**
 * Public business information used for SEO, structured data, emails and the UI.
 * Safe to import from client components (only NEXT_PUBLIC_* variables).
 */
const env = (key: string | undefined, fallback: string) => (key && key.trim() ? key.trim() : fallback);

export const SITE_URL = env(process.env.NEXT_PUBLIC_SITE_URL, 'https://esmeraldseattledetail.com').replace(/\/$/, '');

export const BUSINESS = {
  name: 'Esmerald Apex Mobile Detailing',
  shortName: 'Esmerald Apex',
  legalName: 'Esmerald Apex Mobile Detailing',
  tagline: 'Premium Mobile Auto Detailing in Seattle & the Eastside',
  description:
    'Top-rated mobile auto detailing in Seattle, Bellevue, Redmond, Kirkland, Renton and Tacoma. Interior deep cleaning, paint decontamination, wax & sealant protection — done at your home or office.',
  phone: env(process.env.NEXT_PUBLIC_BUSINESS_PHONE, '+17747477215'),
  phoneDisplay: env(process.env.NEXT_PUBLIC_BUSINESS_PHONE_DISPLAY, '(774) 747-7215'),
  email: env(process.env.NEXT_PUBLIC_BUSINESS_EMAIL, 'customer@esmeraldseattledetail.com'),
  city: 'Seattle',
  region: 'WA',
  country: 'US',
  geo: { latitude: 47.6062, longitude: -122.3321 },
  logo: '/logo/logo.png',
  ogImage: '/hero_bg_new.png',
  openingHours: { opens: '08:00', closes: '22:00' },
  timeZone: 'America/Los_Angeles',
};

/** Social profiles — set them in the environment to show them in the footer and JSON-LD. */
export const SOCIAL_LINKS = [
  { name: 'Instagram', url: process.env.NEXT_PUBLIC_INSTAGRAM_URL },
  { name: 'Facebook', url: process.env.NEXT_PUBLIC_FACEBOOK_URL },
  { name: 'TikTok', url: process.env.NEXT_PUBLIC_TIKTOK_URL },
  { name: 'YouTube', url: process.env.NEXT_PUBLIC_YOUTUBE_URL },
  { name: 'Google', url: process.env.NEXT_PUBLIC_GOOGLE_BUSINESS_URL },
  { name: 'Yelp', url: process.env.NEXT_PUBLIC_YELP_URL },
].filter((s): s is { name: string; url: string } => Boolean(s.url && s.url.startsWith('http')));

export const TWITTER_HANDLE = process.env.NEXT_PUBLIC_TWITTER_HANDLE || undefined;

export function absoluteUrl(path = '/') {
  if (path.startsWith('http')) return path;
  return `${SITE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
}
