import type { Metadata } from 'next';
import PackagesManager from '@/components/admin/PackagesManager';
import { listCategories, listPackages, listVehicleSizes } from '@/lib/server/admin-catalog';

export const metadata: Metadata = { title: 'Paquetes' };
export const dynamic = 'force-dynamic';

export default async function PackagesPage() {
  const [items, sizes, categories] = await Promise.all([listPackages(), listVehicleSizes(), listCategories()]);
  return <PackagesManager items={items} categories={categories.map((c) => ({ slug: c.slug, name: c.name, shortName: c.shortName || c.name }))} sizes={sizes.map((z) => ({ id: z.id, name: z.name, shortName: z.shortName, active: z.active }))} />;
}
