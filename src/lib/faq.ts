/**
 * FAQ content. Rendered visibly on the page AND as FAQPage structured data —
 * Google requires the answers to be visible to users.
 */
import type { Catalog } from '@/lib/catalog-types';
import { catalogFromPrice } from '@/lib/catalog-types';
import type { Location } from '@/data/locations';
import { locations } from '@/data/locations';

export interface FaqItem {
  q: string;
  a: string;
}

function fromPrice(catalog: Catalog): number | null {
  return catalogFromPrice(catalog);
}

function durations(catalog: Catalog): string {
  const pick = (cat: string) => catalog.packages.filter((p) => p.category === cat);
  const range = (list: Catalog['packages']) => list.map((p) => p.duration).filter(Boolean);
  const parts: string[] = [];
  for (const [cat, label] of [['exterior', 'Exterior details'], ['interior', 'interior details'], ['full', 'full details'], ['specialty', 'ceramic coating and paint correction']] as const) {
    const d = range(pick(cat));
    if (d.length) parts.push(`${label} take about ${d[0]}${d.length > 1 ? ` to ${d[d.length - 1]}` : ''}`);
  }
  return parts.length ? parts.join(', ') : 'Most details take 2 to 5 hours';
}

export function generalFaqs(catalog: Catalog): FaqItem[] {
  const from = fromPrice(catalog);
  return [
    {
      q: 'How do I book a mobile detail?',
      a: 'Use our online fast booking: enter your ZIP code, choose your vehicle size and package, and pick one of the open times — it takes about a minute. We then email you a link to confirm the appointment.',
    },
    {
      q: 'How much does mobile car detailing cost?',
      a: from
        ? `Packages start at $${from}. The exact price depends on the package and your vehicle size (sedan, SUV or truck/van), and you see it before you book.`
        : 'Prices depend on the package and your vehicle size, and you see the exact price before you book.',
    },
    {
      q: 'Do I need to provide water or electricity?',
      a: 'No. Our van carries its own water and power, so we can detail your car in a driveway, parking garage or office lot. If you have an outdoor spigot or outlet you can tell us when booking, but it is optional.',
    },
    {
      q: 'Which areas do you serve?',
      a: `We only serve the Greater Seattle area in Washington State — ${locations.length} cities across King, Snohomish and Pierce counties, including Seattle, Bellevue, Redmond, Kirkland, Renton, Bothell and Tacoma. We do not have teams in other states (for example New York).`,
    },
    {
      q: 'How long does a detail take?',
      a: `${durations(catalog)}. Your arrival time is the start of the appointment.`,
    },
    {
      q: 'When do I pay?',
      a: 'No payment or deposit is needed to book. You pay after the service is finished.',
    },
    {
      q: 'How do I contact you or change my appointment?',
      a: 'Reply to any of our emails or use the chat on our website — we usually answer within minutes. We work by email and chat, so you always have a written record of your booking.',
    },
  ];
}

export function cityFaqs(loc: Location, catalog: Catalog): FaqItem[] {
  const from = fromPrice(catalog);
  const nearby = loc.nearby
    .map((slug) => locations.find((l) => l.city === slug)?.cityName)
    .filter(Boolean)
    .join(', ');
  return [
    {
      q: `Do you offer mobile car detailing in ${loc.cityName}, WA?`,
      a: `Yes. We come to homes and workplaces all over ${loc.cityName}, including ${loc.neighborhoods.slice(0, 5).join(', ')}. Our van is fully self-contained, so we only need access to your car.`,
    },
    {
      q: `How much is car detailing in ${loc.cityName}?`,
      a: from
        ? `Mobile detailing in ${loc.cityName} starts at $${from}. There is no extra travel fee inside our service area — you see the full price for your vehicle size before booking.`
        : `You see the full price for your vehicle size before booking, with no extra travel fee inside our service area.`,
    },
    {
      q: `Which ${loc.cityName} ZIP codes do you cover?`,
      a: `We cover ${loc.zips.join(', ')} and the surrounding area. Enter your ZIP in the booking form and it will confirm instantly.`,
    },
    {
      q: `Can I book a same-day or next-day detail in ${loc.cityName}?`,
      a: 'Often, yes. The booking form shows the earliest open time first — same-day appointments are available when there is a free slot at least a couple of hours ahead.',
    },
    {
      q: `Do you also serve areas near ${loc.cityName}?`,
      a: nearby ? `Yes — we also detail cars in ${nearby} and the rest of the Greater Seattle area.` : 'Yes — we serve the whole Greater Seattle area.',
    },
  ];
}

export function faqJsonLd(items: FaqItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
}
