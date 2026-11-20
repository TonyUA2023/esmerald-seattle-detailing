import type { Metadata } from 'next';
import VehicleSizesManager from '@/components/admin/VehicleSizesManager';
import { listVehicleSizes } from '@/lib/server/admin-catalog';

export const metadata: Metadata = { title: 'Tamaños de vehículo' };
export const dynamic = 'force-dynamic';

export default async function VehicleSizesPage() {
  return <VehicleSizesManager items={await listVehicleSizes()} />;
}
