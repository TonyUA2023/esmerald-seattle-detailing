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
  /** price by vehicle size slug */
  prices: Record<string, number>;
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

function durationToMinutes(label: string): number {
  const nums = label.match(/\d+(\.\d+)?/g)?.map(Number) || [];
  if (!nums.length) return 180;
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 60);
}

/** Static catalog built from src/data/*.json — used when the database is unavailable. */
export function getFallbackCatalog(): Catalog {
  const vehicleSizes: VehicleSize[] = [
    { id: 1, slug: 'sedan', name: 'Sedan / Coupe', shortName: 'Sedan', description: 'Sedans, coupes, hatchbacks and compact cars' },
    { id: 2, slug: 'midSizeSuv', name: 'Mid-Size SUV', shortName: 'SUV', description: 'Crossovers and 2-row SUVs' },
    { id: 3, slug: 'truckVan', name: 'Truck / Van / 3-Row', shortName: 'Truck', description: 'Pickup trucks, minivans and 3-row SUVs' },
  ];
  const packages: ServicePackage[] = servicesData.map((s, i) => ({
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
    prices: { ...s.prices },
  }));
  const addons: Addon[] = addonsData.map((a, i) => ({
    id: i + 1,
    slug: a.id,
    name: a.name,
    description: a.description,
    price: a.price,
  }));
  return { vehicleSizes, packages, addons, source: 'fallback' };
}
