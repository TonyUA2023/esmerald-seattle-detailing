import type { Metadata } from 'next';
import PackagesManager from '@/components/admin/PackagesManager';
import { listPackages, listVehicleSizes } from '@/lib/server/admin-catalog';

export const metadata: Metadata = { title: 'Paquetes' };
export const dynamic = 'force-dynamic';

export default async function PackagesPage() {
  const [items, sizes] = await Promise.all([listPackages(), listVehicleSizes()]);
  return <PackagesManager items={items} sizes={sizes.map((z) => ({ id: z.id, name: z.name, shortName: z.shortName, active: z.active }))} />;
}
