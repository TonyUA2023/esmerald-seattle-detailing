/**
 * Service-area check by ZIP code (shared by the booking form and the API).
 * We only serve the Greater Seattle area in Washington State.
 */
import { locations, type Location } from '@/data/locations';

export const SERVICE_AREA_LABEL = 'Greater Seattle, WA (King & south Snohomish counties, plus Tacoma & Puyallup)';

// When a ZIP belongs to several areas, the larger/primary city wins.
const PRIORITY = ['seattle', 'bellevue', 'renton', 'kent', 'tacoma', 'everett', 'redmond', 'kirkland', 'shoreline', 'bothell', 'tukwila', 'burien', 'federal-way', 'seatac'];

const ZIP_TO_CITY = new Map<string, Location>();
for (const slug of PRIORITY) {
  const loc = locations.find((l) => l.city === slug);
  loc?.zips.forEach((z) => ZIP_TO_CITY.has(z) || ZIP_TO_CITY.set(z, loc));
}
for (const loc of locations) loc.zips.forEach((z) => ZIP_TO_CITY.has(z) || ZIP_TO_CITY.set(z, loc));

export type ServiceAreaResult =
  | { ok: true; zip: string; city: string; citySlug: string | null }
  | { ok: false; zip: string; reason: 'invalid' | 'out_of_area'; region: string | null; message: string };

/** Rough US region from the first digit(s) of a ZIP, for a friendly message. */
function describeRegion(zip: string): string | null {
  const p3 = Number(zip.slice(0, 3));
  if (p3 >= 100 && p3 <= 149) return 'New York';
  if (p3 >= 900 && p3 <= 961) return 'California';
  if (p3 >= 970 && p3 <= 979) return 'Oregon';
  if (p3 >= 980 && p3 <= 994) return 'Washington State (outside our route)';
  if (p3 >= 750 && p3 <= 799) return 'Texas';
  if (p3 >= 320 && p3 <= 349) return 'Florida';
  return null;
}

export function normalizeZip(value: string): string {
  return (value.match(/\d{5}/)?.[0] ?? value.replace(/\D/g, '')).slice(0, 5);
}

export function checkServiceArea(raw: string): ServiceAreaResult {
  const zip = normalizeZip(raw);
  if (!/^\d{5}$/.test(zip)) {
    return { ok: false, zip, reason: 'invalid', region: null, message: 'Please enter a valid 5-digit ZIP code.' };
  }
  const loc = ZIP_TO_CITY.get(zip);
  if (loc) return { ok: true, zip, city: loc.cityName, citySlug: loc.city };

  // Other King County ZIPs (980xx / 981xx) are within our driving radius.
  // Lenient on purpose: any Washington ZIP (980xx–994xx) can book; the team confirms by email.
  const prefix = Number(zip.slice(0, 3));
  if (prefix >= 980 && prefix <= 994) {
    return { ok: true, zip, city: prefix <= 981 ? 'Greater Seattle' : 'Washington', citySlug: null };
  }

  const region = describeRegion(zip);
  return {
    ok: false,
    zip,
    reason: 'out_of_area',
    region,
    message: `Sorry — we only detail cars in the Greater Seattle area, Washington${region ? `, and ${zip} looks like ${region}` : ''}. We don't have a team in your area yet.`,
  };
}

/** Every ZIP we explicitly list (for structured data / pages). */
export const SERVICE_ZIPS = [...ZIP_TO_CITY.keys()].sort();
