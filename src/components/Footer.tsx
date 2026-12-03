"use client";

import Image from 'next/image';
import Link from 'next/link';
import { Mail, MapPin, MessageCircle, CalendarCheck } from 'lucide-react';
import styles from './Footer.module.css';
import { SOCIAL_LINKS, BUSINESS } from '@/lib/site';
import { openBooking, openChat } from '@/lib/ui-events';
import { locations } from '@/data/locations';

interface FooterProps {
  onOpenBooking?: () => void;
}

const FOOTER_SLUGS = ['seattle', 'bellevue', 'redmond', 'kirkland', 'renton', 'bothell', 'issaquah', 'tacoma'];
const FOOTER_CITIES = FOOTER_SLUGS.map((slug) => locations.find((l) => l.city === slug)).filter((l): l is NonNullable<typeof l> => Boolean(l));

export default function Footer({ onOpenBooking }: FooterProps) {
  return (
    <footer className={styles.footer}>
      {/* Top CTA Band */}
      <div className={styles.footerCtaBand}>
        <div className={styles.footerCtaInner}>
          <h3 className={styles.footerCtaHeadline}>
            Ready for a <span>Showroom Clean</span> Vehicle?
          </h3>
          <button onClick={onOpenBooking ?? (() => openBooking())} className={styles.footerCtaBtn}>
            Book Online in 60 Seconds
          </button>
        </div>
      </div>

      {/* Main footer grid */}
      <div className={styles.footerMain}>
        {/* Brand col */}
        <div className={styles.footerBrand}>
          <Link href="/" className={styles.footerLogoContainer}>
            <Image 
              src="/logo/logo.png"
            style={{ width: 'auto' }} 
              alt="Esmerald Apex Mobile Detailing Logo" 
              width={48} 
              height={48} 
              className={styles.footerLogoImage}
            />
            <span className={styles.footerLogoText}>
              Esmerald<span>Apex</span>
            </span>
          </Link>
          <p className={styles.footerDesc}>
            Mobile car detailing for the Greater Seattle area. Hand wash, paint protection &amp; interior detailing — brought to your home or office. We serve Washington State only.
          </p>
          {/* Contact info */}
          <div className={styles.footerContact}>
            <button type="button" onClick={openChat} className={styles.footerContactItem} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, font: 'inherit' }}>
              <MessageCircle size={14} />
              <span>Chat with us — we reply in minutes</span>
            </button>
            <button type="button" onClick={() => openBooking()} className={styles.footerContactItem} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, font: 'inherit' }}>
              <CalendarCheck size={14} />
              <span>Book online 24/7</span>
            </button>
            <a href={`mailto:${BUSINESS.email}`} className={styles.footerContactItem}>
              <Mail size={14} />
              <span>{BUSINESS.email}</span>
            </a>
            <div className={styles.footerContactItem}>
              <MapPin size={14} />
              <span>Greater Seattle, WA only</span>
            </div>
          </div>
          {SOCIAL_LINKS.length > 0 && (
            <nav aria-label="Social media" style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '1rem' }}>
              {SOCIAL_LINKS.map((social) => (
                <a
                  key={social.name}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer me"
                  className={styles.footerContactItem}
                  aria-label={`Esmerald Apex on ${social.name}`}
                  style={{ border: '1px solid rgba(255,255,255,0.15)', borderRadius: 999, padding: '0.35rem 0.85rem' }}
                >
                  {social.name}
                </a>
              ))}
            </nav>
          )}
        </div>

        {/* Services col */}
        <div className={styles.footerCol}>
          <h4 className={styles.footerColTitle}>Services</h4>
          <ul className={styles.footerList}>
            <li><Link href="/services">Premium Full Detail</Link></li>
            <li><Link href="/services">Interior Detail</Link></li>
            <li><Link href="/services">Exterior Detail</Link></li>
            <li><Link href="/services">Add-ons &amp; Extras</Link></li>
            <li><Link href="/book">Book Online</Link></li>
            <li><Link href="/gallery">Before &amp; After Gallery</Link></li>
          </ul>
        </div>

        {/* Service Area col (Local SEO Links) */}
        <div className={styles.footerCol}>
          <h4 className={styles.footerColTitle}>Service Area</h4>
          <ul className={styles.footerList}>
            {FOOTER_CITIES.map((c) => (
              <li key={c.city}><Link href={`/locations/wa/${c.city}`}>{c.cityName}</Link></li>
            ))}
            <li><Link href="/locations"><strong>All service areas →</strong></Link></li>
          </ul>
        </div>
      </div>

      {/* Bottom bar */}
      <div className={styles.footerBottom}>
        <div className={styles.footerBottomInner}>
          <p>© {new Date().getFullYear()} Esmerald Apex Mobile Detailing. All rights reserved.</p>
          <div className={styles.footerBottomLinks}>
            <a href="#">Privacy Policy</a>
            <span>·</span>
            <a href="#">Terms of Service</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
