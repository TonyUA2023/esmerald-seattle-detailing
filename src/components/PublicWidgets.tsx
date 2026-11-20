'use client';

import { usePathname } from 'next/navigation';
import ChatWidget from './ChatWidget';

/** Customer-facing widgets that must not load inside the admin panel or the confirmation page. */
export default function PublicWidgets() {
  const pathname = usePathname() ?? '';
  if (pathname.startsWith('/admin') || pathname.startsWith('/booking')) return null;
  return <ChatWidget />;
}
