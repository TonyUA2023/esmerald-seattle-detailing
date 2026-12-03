"use client";

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, MessageCircle } from 'lucide-react';
import styles from './Header.module.css';
import { openBooking, openChat } from '@/lib/ui-events';

interface HeaderProps {
  onOpenBooking?: () => void;
}

export default function Header({ onOpenBooking }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  // Pages without their own modal use the global fast-booking modal.
  const book = onOpenBooking ?? (() => openBooking());

  const handleNavClick = (sectionId?: string) => {
    setMenuOpen(false);
    if (sectionId && pathname === '/') {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`));

  return (
    <header className={styles.header}>
      <div className={styles.headerContainer}>
        <Link href="/" className={styles.logo} title="Esmerald Apex Mobile Detailing">
          <Image
            src="/logo/logo.png"
            style={{ width: 'auto' }}
            alt="Esmerald Apex Mobile Detailing Logo"
            width={40}
            height={40}
            className={styles.headerLogoImage}
            priority
          />
          <span className={styles.headerLogoText}>
            Esmerald<span>Apex</span>
          </span>
        </Link>

        <div className={styles.headerRight}>
          <nav className={`${styles.nav} ${menuOpen ? styles.navOpen : ''}`} aria-label="Main">
            <Link href="/" className={`${styles.navItem} ${isActive('/') ? styles.navItemActive : ''}`} onClick={() => handleNavClick('hero')}>
              Home
            </Link>
            <Link href="/services" className={`${styles.navItem} ${isActive('/services') ? styles.navItemActive : ''}`} onClick={() => handleNavClick()}>
              Services &amp; Prices
            </Link>
            <Link href="/locations" className={`${styles.navItem} ${isActive('/locations') ? styles.navItemActive : ''}`} onClick={() => handleNavClick()}>
              Service Areas
            </Link>
            <Link href="/gallery" className={`${styles.navItem} ${isActive('/gallery') ? styles.navItemActive : ''}`} onClick={() => handleNavClick()}>
              Gallery
            </Link>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                openChat();
              }}
              className={styles.mobileNavSmsLink}
            >
              <MessageCircle size={16} />
              <span>Chat with us</span>
            </button>
            <button
              type="button"
              onClick={() => {
                book();
                setMenuOpen(false);
              }}
              className={styles.mobileNavButton}
            >
              Book Now
            </button>
          </nav>

          <button type="button" onClick={openChat} className={styles.headerSmsButton} title="Chat with our team">
            <MessageCircle size={14} />
            <span>Chat with us</span>
          </button>

          <button type="button" onClick={book} className={styles.headerDesktopButton}>
            Book Now
          </button>

          <button className={styles.hamburger} onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation menu" aria-expanded={menuOpen}>
            {menuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>
    </header>
  );
}
