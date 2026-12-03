import 'server-only';
import { revalidatePath } from 'next/cache';
import type { z } from 'zod';
import { execute, isDuplicateKeyError, query, queryOne, transaction } from './db';
import { HttpError } from './http';
import { parseFeatures, type AddonRow, type PackageRow, type VehicleSizeRow } from './catalog';
import { normalizeCategory, type PackageCategory } from '@/lib/catalog-types';
import { slugify, type addonSchema, type categorySchema, type packageSchema, type vehicleSizeSchema } from './validation';
import type { PackageFeatures } from '@/lib/catalog-types';

/** Refresh every public page that shows catalog data. */
export function revalidateCatalog() {
  try {
    revalidatePath('/', 'layout');
  } catch (err) {
    console.error('[revalidate]', (err as Error).message);
  }
}

async function uniqueSlug(table: 'vehicle_sizes' | 'packages' | 'addons', base: string, excludeId?: number): Promise<string> {
  let slug = base;
  for (let i = 2; i < 100; i++) {
    const row = await queryOne<{ id: number }>(`SELECT id FROM ${table} WHERE slug = ?${excludeId ? ' AND id <> ?' : ''}`, excludeId ? [slug, excludeId] : [slug]);
    if (!row) return slug;
    slug = `${base}-${i}`;
  }
  return `${base}-${Date.now()}`;
}

function friendlyDuplicate(err: unknown): never {
  if (isDuplicateKeyError(err)) throw new HttpError(409, 'Ya existe un registro con ese identificador (slug).');
  throw err;
}

// ---------------------------------------------------------------------------
// Vehicle sizes
// ---------------------------------------------------------------------------

export interface AdminVehicleSize {
  id: number;
  slug: string;
  name: string;
  shortName: string;
  description: string;
  sortOrder: number;
  active: boolean;
  usage: number;
}

export async function listVehicleSizes(): Promise<AdminVehicleSize[]> {
  const rows = await query<VehicleSizeRow & { usage_count: number }>(
    `SELECT v.*, (SELECT COUNT(*) FROM appointments a WHERE a.vehicle_size_id = v.id) AS usage_count
     FROM vehicle_sizes v ORDER BY v.sort_order, v.id`,
  );
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    shortName: r.short_name || '',
    description: r.description || '',
    sortOrder: r.sort_order,
    active: Boolean(r.active),
    usage: Number(r.usage_count),
  }));
}

export async function saveVehicleSize(data: z.infer<typeof vehicleSizeSchema>, id?: number) {
  try {
    if (id) {
      const exists = await queryOne('SELECT id FROM vehicle_sizes WHERE id = ?', [id]);
      if (!exists) throw new HttpError(404, 'Tamaño de vehículo no encontrado.');
      const slug = data.slug ? await uniqueSlug('vehicle_sizes', data.slug, id) : undefined;
      await execute(
        `UPDATE vehicle_sizes SET ${slug ? 'slug = ?, ' : ''}name = ?, short_name = ?, description = ?, sort_order = ?, active = ? WHERE id = ?`,
        [...(slug ? [slug] : []), data.name, data.shortName || null, data.description || null, data.sortOrder, data.active ? 1 : 0, id],
      );
      revalidateCatalog();
      return id;
    }
    const slug = await uniqueSlug('vehicle_sizes', data.slug || slugify(data.name));
    const res = await execute(
      'INSERT INTO vehicle_sizes (slug, name, short_name, description, sort_order, active) VALUES (?, ?, ?, ?, ?, ?)',
      [slug, data.name, data.shortName || null, data.description || null, data.sortOrder, data.active ? 1 : 0],
    );
    revalidateCatalog();
    return res.insertId;
  } catch (err) {
    friendlyDuplicate(err);
  }
}

/** Deletes if unused, otherwise deactivates (keeps appointment history intact). */
export async function removeVehicleSize(id: number): Promise<'deleted' | 'archived'> {
  const used = await queryOne<{ c: number }>('SELECT COUNT(*) AS c FROM appointments WHERE vehicle_size_id = ?', [id]);
  if (Number(used?.c) > 0) {
    await execute('UPDATE vehicle_sizes SET active = 0 WHERE id = ?', [id]);
    revalidateCatalog();
    return 'archived';
  }
  const res = await execute('DELETE FROM vehicle_sizes WHERE id = ?', [id]);
  if (!res.affectedRows) throw new HttpError(404, 'Tamaño de vehículo no encontrado.');
  revalidateCatalog();
  return 'deleted';
}

// ---------------------------------------------------------------------------
// Packages (+ their price per vehicle size)
// ---------------------------------------------------------------------------

export interface AdminPackage {
  id: number;
  slug: string;
  name: string;
  description: string;
  features: PackageFeatures;
  durationLabel: string;
  durationMinutes: number;
  image: string;
  tag: string;
  featured: boolean;
  category: PackageCategory;
  active: boolean;
  sortOrder: number;
  /** price by vehicle size id */
  prices: Record<number, number>;
  usage: number;
}

export async function listPackages(): Promise<AdminPackage[]> {
  const [rows, prices] = await Promise.all([
    query<PackageRow & { usage_count: number }>(
      `SELECT p.*, (SELECT COUNT(*) FROM appointments a WHERE a.package_id = p.id) AS usage_count
       FROM packages p ORDER BY p.sort_order, p.id`,
    ),
    query<{ package_id: number; vehicle_size_id: number; price: number }>('SELECT * FROM package_prices'),
  ]);
  return rows.map((r) => {
    const map: Record<number, number> = {};
    for (const p of prices) if (p.package_id === r.id) map[p.vehicle_size_id] = Number(p.price);
    return {
      id: r.id,
      slug: r.slug,
      name: r.name,
      description: r.description || '',
      features: parseFeatures(r.features),
      durationLabel: r.duration_label || '',
      durationMinutes: r.duration_minutes,
      image: r.image || '',
      tag: r.tag || '',
      featured: Boolean(r.featured),
      category: normalizeCategory(r.category),
      active: Boolean(r.active),
      sortOrder: r.sort_order,
      prices: map,
      usage: Number(r.usage_count),
    };
  });
}

export async function savePackage(data: z.infer<typeof packageSchema>, id?: number) {
  try {
    return await transaction(async (conn) => {
      let packageId = id;
      const values = [
        data.name,
        data.description || null,
        JSON.stringify(data.features ?? []),
        data.durationLabel || null,
        data.durationMinutes,
        data.image || null,
        data.tag || null,
        data.category,
        data.featured ? 1 : 0,
        data.active ? 1 : 0,
        data.sortOrder,
      ];
      if (id) {
        const exists = await queryOne('SELECT id FROM packages WHERE id = ?', [id], conn);
        if (!exists) throw new HttpError(404, 'Paquete no encontrado.');
        const slug = data.slug ? await uniqueSlug('packages', data.slug, id) : undefined;
        await execute(
          `UPDATE packages SET ${slug ? 'slug = ?, ' : ''}name = ?, description = ?, features = ?, duration_label = ?, duration_minutes = ?,
           image = ?, tag = ?, category = ?, featured = ?, active = ?, sort_order = ? WHERE id = ?`,
          [...(slug ? [slug] : []), ...values, id],
          conn,
        );
      } else {
        const slug = await uniqueSlug('packages', data.slug || slugify(data.name));
        const res = await execute(
          `INSERT INTO packages (slug, name, description, features, duration_label, duration_minutes, image, tag, category, featured, active, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [slug, ...values],
          conn,
        );
        packageId = res.insertId;
      }
      for (const [sizeId, price] of Object.entries(data.prices ?? {})) {
        await setPrice(Number(packageId), Number(sizeId), price, conn);
      }
      return packageId!;
    });
  } catch (err) {
    friendlyDuplicate(err);
  } finally {
    revalidateCatalog();
  }
}

export async function removePackage(id: number): Promise<'deleted' | 'archived'> {
  const used = await queryOne<{ c: number }>('SELECT COUNT(*) AS c FROM appointments WHERE package_id = ?', [id]);
  if (Number(used?.c) > 0) {
    await execute('UPDATE packages SET active = 0 WHERE id = ?', [id]);
    revalidateCatalog();
    return 'archived';
  }
  const res = await execute('DELETE FROM packages WHERE id = ?', [id]);
  if (!res.affectedRows) throw new HttpError(404, 'Paquete no encontrado.');
  revalidateCatalog();
  return 'deleted';
}

type Conn = Parameters<typeof execute>[2];

async function setPrice(packageId: number, sizeId: number, price: number | null, conn?: Conn) {
  if (price === null || price === undefined) {
    await execute('DELETE FROM package_prices WHERE package_id = ? AND vehicle_size_id = ?', [packageId, sizeId], conn);
    return;
  }
  const size = await queryOne('SELECT id FROM vehicle_sizes WHERE id = ?', [sizeId], conn);
  if (!size) throw new HttpError(400, `El tamaño de vehículo #${sizeId} no existe.`);
  await execute(
    'INSERT INTO package_prices (package_id, vehicle_size_id, price) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE price = VALUES(price)',
    [packageId, sizeId, price],
    conn,
  );
}

export async function savePriceMatrix(prices: { packageId: number; vehicleSizeId: number; price: number | null }[]) {
  await transaction(async (conn) => {
    for (const p of prices) {
      const pkg = await queryOne('SELECT id FROM packages WHERE id = ?', [p.packageId], conn);
      if (!pkg) throw new HttpError(400, `El paquete #${p.packageId} no existe.`);
      await setPrice(p.packageId, p.vehicleSizeId, p.price, conn);
    }
  });
  revalidateCatalog();
}

// ---------------------------------------------------------------------------
// Add-ons
// ---------------------------------------------------------------------------

export interface AdminAddon {
  id: number;
  slug: string;
  name: string;
  description: string;
  price: number;
  active: boolean;
  sortOrder: number;
}

export async function listAddons(): Promise<AdminAddon[]> {
  const rows = await query<AddonRow>('SELECT * FROM addons ORDER BY sort_order, id');
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description || '',
    price: Number(r.price),
    active: Boolean(r.active),
    sortOrder: r.sort_order,
  }));
}

export async function saveAddon(data: z.infer<typeof addonSchema>, id?: number) {
  try {
    if (id) {
      const exists = await queryOne('SELECT id FROM addons WHERE id = ?', [id]);
      if (!exists) throw new HttpError(404, 'Extra no encontrado.');
      const slug = data.slug ? await uniqueSlug('addons', data.slug, id) : undefined;
      await execute(
        `UPDATE addons SET ${slug ? 'slug = ?, ' : ''}name = ?, description = ?, price = ?, active = ?, sort_order = ? WHERE id = ?`,
        [...(slug ? [slug] : []), data.name, data.description || null, data.price, data.active ? 1 : 0, data.sortOrder, id],
      );
      revalidateCatalog();
      return id;
    }
    const slug = await uniqueSlug('addons', data.slug || slugify(data.name));
    const res = await execute(
      'INSERT INTO addons (slug, name, description, price, active, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
      [slug, data.name, data.description || null, data.price, data.active ? 1 : 0, data.sortOrder],
    );
    revalidateCatalog();
    return res.insertId;
  } catch (err) {
    friendlyDuplicate(err);
  }
}

export async function removeAddon(id: number): Promise<'deleted' | 'archived'> {
  const used = await queryOne<{ c: number }>('SELECT COUNT(*) AS c FROM appointment_addons WHERE addon_id = ?', [id]);
  if (Number(used?.c) > 0) {
    await execute('UPDATE addons SET active = 0 WHERE id = ?', [id]);
    revalidateCatalog();
    return 'archived';
  }
  const res = await execute('DELETE FROM addons WHERE id = ?', [id]);
  if (!res.affectedRows) throw new HttpError(404, 'Extra no encontrado.');
  revalidateCatalog();
  return 'deleted';
}

// ---------------------------------------------------------------------------
// Service categories (Full Detail, Exterior, Interior, Specialty…)
// ---------------------------------------------------------------------------

export interface AdminCategory {
  id: number;
  slug: string;
  name: string;
  shortName: string;
  description: string;
  sortOrder: number;
  active: boolean;
  usage: number;
}

export async function listCategories(): Promise<AdminCategory[]> {
  const rows = await query<{ id: number; slug: string; name: string; short_name: string | null; description: string | null; sort_order: number; active: number; usage_count: number }>(
    `SELECT c.*, (SELECT COUNT(*) FROM packages p WHERE p.category = c.slug AND p.active = 1) AS usage_count
     FROM service_categories c ORDER BY c.sort_order, c.id`,
  );
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    shortName: r.short_name || '',
    description: r.description || '',
    sortOrder: r.sort_order,
    active: Boolean(r.active),
    usage: Number(r.usage_count),
  }));
}

export async function saveCategory(data: z.infer<typeof categorySchema>, id?: number) {
  try {
    if (id) {
      const current = await queryOne<{ slug: string }>('SELECT slug FROM service_categories WHERE id = ?', [id]);
      if (!current) throw new HttpError(404, 'Categoría no encontrada.');
      await transaction(async (conn) => {
        const newSlug = data.slug && data.slug !== current.slug ? data.slug : current.slug;
        await execute(
          'UPDATE service_categories SET slug = ?, name = ?, short_name = ?, description = ?, sort_order = ?, active = ? WHERE id = ?',
          [newSlug, data.name, data.shortName || null, data.description || null, data.sortOrder, data.active ? 1 : 0, id],
          conn,
        );
        // keep packages attached when the slug is renamed
        if (newSlug !== current.slug) await execute('UPDATE packages SET category = ? WHERE category = ?', [newSlug, current.slug], conn);
      });
      revalidateCatalog();
      return id;
    }
    const slug = (data.slug || slugify(data.name)).slice(0, 20);
    const res = await execute(
      'INSERT INTO service_categories (slug, name, short_name, description, sort_order, active) VALUES (?, ?, ?, ?, ?, ?)',
      [slug, data.name, data.shortName || null, data.description || null, data.sortOrder, data.active ? 1 : 0],
    );
    revalidateCatalog();
    return res.insertId;
  } catch (err) {
    friendlyDuplicate(err);
  }
}

/** Deletes an empty category; a category that still has services is only hidden. */
export async function removeCategory(id: number): Promise<'deleted' | 'archived'> {
  const cat = await queryOne<{ slug: string }>('SELECT slug FROM service_categories WHERE id = ?', [id]);
  if (!cat) throw new HttpError(404, 'Categoría no encontrada.');
  const used = await queryOne<{ c: number }>('SELECT COUNT(*) AS c FROM packages WHERE category = ?', [cat.slug]);
  if (Number(used?.c) > 0) {
    await execute('UPDATE service_categories SET active = 0 WHERE id = ?', [id]);
    revalidateCatalog();
    return 'archived';
  }
  await execute('DELETE FROM service_categories WHERE id = ?', [id]);
  revalidateCatalog();
  return 'deleted';
}
