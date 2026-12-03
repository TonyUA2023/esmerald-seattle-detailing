'use client';

import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { openBooking } from '@/lib/ui-events';
import { GOOGLE_RATING } from '@/lib/trust';
import styles from './MobileBookBar.module.css';

/**
 * Sticky "Book now" bar for phones. Appears after the visitor scrolls past the hero
 * and hides while an inline booking form is on screen.
 */
export default function MobileBookBar() {
  const [pastHero, setPastHero] = useState(false);
  const [formVisible, setFormVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setPastHero(window.scrollY > 520);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    const visible = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
      setFormVisible(visible.size > 0);
    });
    const observeAll = () => document.querySelectorAll('[data-fastbooking="inline"]').forEach((el) => io.observe(el));
    observeAll();
    const mo = new MutationObserver(observeAll);
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
      io.disconnect();
      mo.disconnect();
    };
  }, []);

  const show = pastHero && !formVisible;

  useEffect(() => {
    document.documentElement.dataset.bookbar = show ? 'on' : 'off';
    return () => {
      delete document.documentElement.dataset.bookbar;
    };
  }, [show]);

  return (
    <div className={`${styles.bar} ${show ? styles.show : ''}`} aria-hidden={!show}>
      <div className={styles.text}>
        <strong>
          <span className={styles.star}>★</span> {GOOGLE_RATING} on Google
        </strong>
        <span>
          <ShieldCheck size={12} /> No deposit · pay after the service
        </span>
      </div>
      <button type="button" className={styles.btn} onClick={() => openBooking()} tabIndex={show ? 0 : -1}>
        Book now
      </button>
    </div>
  );
}
