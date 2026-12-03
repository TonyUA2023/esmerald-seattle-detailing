import 'server-only';
import { query, isDbConfigured } from './db';
import {
  getFallbackCatalog,
  normalizeCategory,
  DEFAULT_CATEGORIES,
  type Addon,
  type Catalog,
  type PackageFeatures,
  type ServicePackage,
  type VehicleSize,
} from '@/lib/catalog-types';

export interface VehicleSizeRow {
  id: number;
  slug: string;
  name: string;
  short_name: string | null;
  description: string | null;
  sort_order: number;
  active: number;
}

export interface PackageRow {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  features: string | null;
  duration_label: string | null;
  duration_minutes: number;
  image: string | null;
  tag: string | null;
  featured: number;
  category: string | null;
  active: number;
  sort_order: number;
}

export interface AddonRow {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  price: number;
  active: number;
  sort_order: number;
}

export function parseFeatures(raw: string | null): PackageFeatures {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.map(String);
    if (parsed && typeof parsed === 'object') {
      return {
        exterior: Array.isArray(parsed.exterior) ? parsed.exterior.map(String) : [],
        interior: Array.isArray(parsed.interior) ? parsed.interior.map(String) : [],
      };
    }
  } catch {
    /* ignore malformed JSON */
  }
  return [];
}

export function mapVehicleSize(r: VehicleSizeRow): VehicleSize {
  return { id: r.id, slug: r.slug, name: r.name, shortName: r.short_name || r.name, description: r.description };
}

export async function loadCatalogFromDb(opts: { includeInactive?: boolean } = {}): Promise<Catalog> {
  const activeOnly = opts.includeInactive ? '' : 'WHERE active = 1';
  const categoryRows = await query<{ slug: string; name: string; short_name: string | null; description: string | null }>(
    `SELECT slug, name, short_name, description FROM service_categories ${activeOnly} ORDER BY sort_order, id`,
  ).catch(() => []); // table missing on very old databases → defaults
  const [sizes, pkgs, prices, addons] = await Promise.all([
    query<VehicleSizeRow>(`SELECT * FROM vehicle_sizes ${activeOnly} ORDER BY sort_order, id`),
    query<PackageRow>(`SELECT * FROM packages ${activeOnly} ORDER BY sort_order, id`),
    query<{ package_id: number; vehicle_size_id: number; price: number }>('SELECT package_id, vehicle_size_id, price FROM package_prices'),
    query<AddonRow>(`SELECT * FROM addons ${activeOnly} ORDER BY sort_order, id`),
  ]);

  const vehicleSizes = sizes.map(mapVehicleSize);
  const slugById = new Map(sizes.map((s) => [s.id, s.slug]));

  const packages: ServicePackage[] = pkgs.map((p) => {
    const priceMap: Record<string, number> = {};
    for (const pr of prices) {
      if (pr.package_id !== p.id) continue;
      const slug = slugById.get(pr.vehicle_size_id);
      if (slug) priceMap[slug] = Number(pr.price);
    }
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      description: p.description || '',
      features: parseFeatures(p.features),
      duration: p.duration_label || '',
      durationMinutes: p.duration_minutes,
      image: p.image,
      tag: p.tag,
      featured: Boolean(p.featured),
      category: normalizeCategory(p.category),
      prices: priceMap,
      quoteOnly: Object.keys(priceMap).length === 0,
    };
  });

  const addonList: Addon[] = addons.map((a) => ({
    id: a.id,
    slug: a.slug,
    name: a.name,
    description: a.description || '',
    price: Number(a.price),
  }));

  const categories = categoryRows.length
    ? categoryRows.map((c) => ({ slug: c.slug, name: c.name, shortName: c.short_name || c.name, description: c.description || '' }))
    : DEFAULT_CATEGORIES;
  return { categories, vehicleSizes, packages, addons: addonList, source: 'database' };
}

/**
 * Public catalog. Never throws: when the database is not configured or is
 * unreachable the static JSON catalog is returned so the site keeps working.
 */
export async function getCatalog(): Promise<Catalog> {
  if (!isDbConfigured()) return getFallbackCatalog();
  try {
    const catalog = await loadCatalogFromDb();
    // Packages without prices stay visible as "custom quote" services (not bookable online).
    if (!catalog.packages.some((p) => !p.quoteOnly) || catalog.vehicleSizes.length === 0) return getFallbackCatalog();
    return catalog;
  } catch (err) {
    console.error('[catalog] Falling back to static catalog:', (err as Error).message);
    return getFallbackCatalog();
  }
}
