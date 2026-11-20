import type { Metadata } from 'next';
import AddonsManager from '@/components/admin/AddonsManager';
import { listAddons } from '@/lib/server/admin-catalog';

export const metadata: Metadata = { title: 'Extras' };
export const dynamic = 'force-dynamic';

export default async function AddonsPage() {
  return <AddonsManager items={await listAddons()} />;
}
