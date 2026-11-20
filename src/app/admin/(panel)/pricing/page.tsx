import type { Metadata } from 'next';
import PriceMatrix from '@/components/admin/PriceMatrix';
import { listPackages, listVehicleSizes } from '@/lib/server/admin-catalog';

export const metadata: Metadata = { title: 'Precios' };
export const dynamic = 'force-dynamic';

export default async function PricingPage() {
  const [packages, sizes] = await Promise.all([listPackages(), listVehicleSizes()]);
  return <PriceMatrix packages={packages} sizes={sizes.map((z) => ({ id: z.id, name: z.name, shortName: z.shortName, active: z.active }))} />;
}
