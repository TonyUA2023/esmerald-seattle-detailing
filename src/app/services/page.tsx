import ServicesClient from './ServicesClient';
import { getCatalog } from '@/lib/server/catalog';
import { JsonLd, breadcrumbJsonLd, servicesItemListJsonLd } from '@/lib/seo';

export const revalidate = 300;

export default async function ServicesPage() {
  const catalog = await getCatalog();
  return (
    <>
      <JsonLd
        data={[
          servicesItemListJsonLd(catalog),
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Services & Prices', path: '/services' },
          ]),
        ]}
      />
      <ServicesClient catalog={catalog} />
    </>
  );
}
