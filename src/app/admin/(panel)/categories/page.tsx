import type { Metadata } from 'next';
import CategoriesManager from '@/components/admin/CategoriesManager';
import { listCategories } from '@/lib/server/admin-catalog';

export const metadata: Metadata = { title: 'Categorías' };
export const dynamic = 'force-dynamic';

export default async function CategoriesPage() {
  return <CategoriesManager items={await listCategories()} />;
}
