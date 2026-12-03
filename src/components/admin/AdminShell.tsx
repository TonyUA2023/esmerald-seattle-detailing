'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, CalendarDays, Users, Package, Tags, Car, Sparkles, Settings, LogOut, Menu, X, ExternalLink, PlusCircle, FolderTree,
} from 'lucide-react';
import s from './admin.module.css';

const NAV = [
  { section: 'General' },
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { section: 'Operación' },
  { href: '/admin/appointments', label: 'Citas', icon: CalendarDays },
  { href: '/admin/appointments/new', label: 'Nueva cita', icon: PlusCircle, exact: true },
  { href: '/admin/customers', label: 'Clientes', icon: Users },
  { section: 'Catálogo' },
  { href: '/admin/categories', label: 'Categorías', icon: FolderTree },
  { href: '/admin/packages', label: 'Paquetes', icon: Package },
  { href: '/admin/pricing', label: 'Precios por vehículo', icon: Tags },
  { href: '/admin/vehicle-sizes', label: 'Tamaños de vehículo', icon: Car },
  { href: '/admin/addons', label: 'Extras (add-ons)', icon: Sparkles },
  { section: 'Sistema' },
  { href: '/admin/settings', label: 'Configuración', icon: Settings },
] as const;

export default function AdminShell({ admin, children }: { admin: { name: string; email: string }; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setOpen(false), [pathname]);

  async function logout() {
    setLoggingOut(true);
    await fetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
    router.replace('/admin/login');
    router.refresh();
  }

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return pathname === href;
    if (href === '/admin/appointments' && pathname === '/admin/appointments/new') return false;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className={s.shell}>
      {open && <div className={s.overlay} onClick={() => setOpen(false)} />}
      <aside className={`${s.sidebar} ${open ? s.sidebarOpen : ''}`}>
        <div className={s.brand}>
          Esmerald<span>Apex</span>
          <small>Panel administrativo</small>
        </div>
        <nav className={s.nav} aria-label="Navegación del panel">
          {NAV.map((item, i) =>
            'section' in item ? (
              <div key={`s${i}`} className={s.navSection}>{item.section}</div>
            ) : (
              <Link
                key={item.href}
                href={item.href}
                className={`${s.navLink} ${isActive(item.href, 'exact' in item ? item.exact : false) ? s.navLinkActive : ''}`}
              >
                <item.icon size={17} />
                {item.label}
              </Link>
            ),
          )}
        </nav>
        <div className={s.sidebarFooter}>
          <div className={s.sidebarUser}>{admin.name}</div>
          <div className={s.sidebarEmail}>{admin.email}</div>
          <div className={s.sidebarActions}>
            <a className={s.sidebarBtn} href="/" target="_blank" rel="noopener noreferrer">
              <ExternalLink size={14} /> Sitio
            </a>
            <button type="button" className={s.sidebarBtn} onClick={logout} disabled={loggingOut}>
              <LogOut size={14} /> Salir
            </button>
          </div>
        </div>
      </aside>
      <div className={s.main}>
        <header className={s.topbar}>
          <button type="button" className={s.menuBtn} onClick={() => setOpen((v) => !v)} aria-label="Abrir menú">
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
          <strong>Esmerald Apex · Admin</strong>
          <span style={{ width: 30 }} />
        </header>
        <main className={s.content}>{children}</main>
      </div>
    </div>
  );
}
