/** Catalog shapes shared by the public site, the booking modal and the admin panel. */
import servicesData from '@/data/services.json';
import addonsData from '@/data/addons.json';

export interface VehicleSize {
  id: number;
  slug: string;
  name: string;
  shortName: string;
  description: string | null;
}

export type PackageFeatures = string[] | { exterior: string[]; interior: string[] };

/** Service groups, in display order. */
export const PACKAGE_CATEGORIES = ['full', 'exterior', 'interior', 'specialty'] as const;
export type PackageCategory = (typeof PACKAGE_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<PackageCategory, { title: string; short: string; blurb: string }> = {
  full: { title: 'Full Detail Packages', short: 'Full Detail', blurb: 'Complete inside & out detailing' },
  exterior: { title: 'Exterior Detailing', short: 'Exterior', blurb: 'Hand wash, wax, sealant & shine' },
  interior: { title: 'Interior Detailing', short: 'Interior', blurb: 'Steam, shampoo & odor removal' },
  specialty: { title: 'Ceramic Coating & Paint Correction', short: 'Specialty', blurb: 'Long-term protection · custom quote' },
};

export function normalizeCategory(value: unknown): PackageCategory {
  return (PACKAGE_CATEGORIES as readonly string[]).includes(String(value)) ? (value as PackageCategory) : 'full';
}

export interface ServicePackage {
  id: number;
  slug: string;
  name: string;
  description: string;
  features: PackageFeatures;
  duration: string;
  durationMinutes: number;
  image: string | null;
  tag: string | null;
  featured: boolean;
  category: PackageCategory;
  /** price by vehicle size slug */
  prices: Record<string, number>;
  /** no price set yet → shown as "custom quote" (chat), not bookable online */
  quoteOnly: boolean;
}

export interface Addon {
  id: number;
  slug: string;
  name: string;
  description: string;
  price: number;
}

export interface Catalog {
  vehicleSizes: VehicleSize[];
  packages: ServicePackage[];
  addons: Addon[];
  source: 'database' | 'fallback';
}

export function flattenFeatures(features: PackageFeatures): string[] {
  return Array.isArray(features) ? features : [...(features.exterior || []), ...(features.interior || [])];
}

export function minPrice(pkg: ServicePackage): number {
  const values = Object.values(pkg.prices).filter((v) => Number.isFinite(v));
  return values.length ? Math.min(...values) : 0;
}

export function maxPrice(pkg: ServicePackage): number {
  const values = Object.values(pkg.prices).filter((v) => Number.isFinite(v));
  return values.length ? Math.max(...values) : 0;
}

/** Packages that can be booked online (have at least one price). */
export function bookablePackages(catalog: Catalog): ServicePackage[] {
  return catalog.packages.filter((p) => !p.quoteOnly);
}

/** Lowest bookable price in the catalog ("Packages from $150"). */
export function catalogFromPrice(catalog: Catalog): number | null {
  const list = bookablePackages(catalog);
  return list.length ? Math.min(...list.map(minPrice)) : null;
}

export function packagesByCategory(packages: ServicePackage[]) {
  return PACKAGE_CATEGORIES.map((category) => ({
    category,
    ...CATEGORY_LABELS[category],
    packages: packages.filter((p) => p.category === category),
  })).filter((g) => g.packages.length > 0);
}

function durationToMinutes(label: string): number {
  const nums = label.match(/\d+(\.\d+)?/g)?.map(Number) || [];
  if (!nums.length) return 180;
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 60);
}

/** Static catalog built from src/data/*.json — used when the database is unavailable. */
export function getFallbackCatalog(): Catalog {
  const vehicleSizes: VehicleSize[] = [
    { id: 1, slug: 'sedan', name: 'Sedan / Coupe', shortName: 'Sedan', description: 'Sedans, coupes, wagons, hatchbacks and compact cars' },
    { id: 2, slug: 'midSizeSuv', name: 'Mid-Size SUV', shortName: 'SUV', description: 'Crossovers and 2-row SUVs' },
    { id: 3, slug: 'truckVan', name: 'Truck / Van / 3-Row', shortName: 'Truck', description: 'Pickup trucks, minivans and 3-row SUVs' },
  ];
  const packages: ServicePackage[] = servicesData.map((s, i) => {
    const prices: Record<string, number> = { ...(s.prices as Record<string, number>) };
    return {
      id: i + 1,
      slug: s.id,
      name: s.name,
      description: s.description,
      features: s.features as PackageFeatures,
      duration: s.duration,
      durationMinutes: durationToMinutes(s.duration),
      image: s.image ?? null,
      tag: s.tag ?? null,
      featured: Boolean(s.featured),
      category: normalizeCategory(s.category),
      prices,
      quoteOnly: Object.keys(prices).length === 0,
    };
  });
  const addons: Addon[] = addonsData.map((a, i) => ({
    id: i + 1,
    slug: a.id,
    name: a.name,
    description: a.description,
    price: a.price,
  }));
  return { vehicleSizes, packages, addons, source: 'fallback' };
}
