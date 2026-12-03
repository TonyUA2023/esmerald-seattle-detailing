"use client";

import { useState } from 'react';
import Image from 'next/image';
import { motion, Variants } from 'framer-motion';
import { CheckCircle2, Clock, ArrowRight } from 'lucide-react';
import styles from './services.module.css';
import { packagesByCategory, type Catalog } from '@/lib/catalog-types';
import { openChat } from '@/lib/ui-events';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

const BookingModal = dynamic(() => import('@/components/BookingModal'), { ssr: false });

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" } }
};

const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.15
    }
  }
};

export default function ServicesClient({ catalog }: { catalog: Catalog }) {
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [preselectedServiceId, setPreselectedServiceId] = useState<string>('');

  const openBooking = (serviceId: string = '') => {
    setPreselectedServiceId(serviceId);
    setIsBookingOpen(true);
  };

  return (
    <main className={styles.servicesPage}>
      <Header onOpenBooking={() => openBooking('')} />

      <section className={styles.hero}>
        <div className={styles.heroBgImageWrapper}>
          <Image
            src="/hero_bg_new.png"
            alt="Mobile detailing services Seattle — professional hand wash and ceramic coating service"
            fill
            sizes="100vw"
            style={{ objectFit: 'cover', objectPosition: 'center' }}
            priority
          />
          <div className={styles.heroOverlay}></div>
        </div>

        <div className={styles.heroContainer}>
          <motion.div
            initial="hidden"
            animate="visible"
            variants={fadeUp}
          >
            <p className={styles.heroEyebrow}>Seattle · Bellevue · Kirkland · Redmond</p>
            <h1 className={styles.heroTitle}>
              Mobile Car Detailing <span className={styles.heroAccent}>Services &amp; Prices</span> in Seattle, WA
            </h1>
            <div className={styles.heroDivider}></div>
            <p className={styles.heroSubtitle}>
              Full detail, exterior and interior packages with flat prices by vehicle size, plus ceramic coating and paint correction — all done at your home or office.
            </p>
            <div className={styles.heroCtaGroup}>
              <button onClick={() => openBooking('')} className={styles.heroBtnPrimary}>
                Book My Service
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {packagesByCategory(catalog.packages, catalog.categories).map((group) => (
      <section key={group.category} id={group.category} aria-labelledby={`cat-${group.category}`}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '56px 20px 0' }}>
          <h2 id={`cat-${group.category}`} style={{ fontSize: 'clamp(1.5rem, 3vw, 2.1rem)', marginBottom: 6 }}>{group.title}</h2>
          <p style={{ color: 'var(--color-text-muted)' }}>{group.blurb}</p>
        </div>
      <motion.div
        className={styles.grid}
        initial="hidden"
        animate="visible"
        variants={staggerContainer}
      >
        {group.packages.map((service) => (
          <motion.div
            key={service.slug}
            className={`${styles.card} ${service.featured ? styles.cardFeatured : ''}`}
            variants={fadeUp}
          >
            {service.featured && (
              <div className={styles.featuredBadge}>Most Popular</div>
            )}

            <div className={styles.imageWrapper}>
              <Image
                src={service.image || '/hero_bg_new.png'}
                alt={service.name}
                fill
                className={styles.image}
              />
            </div>

            <div className={styles.content}>
              <span className={styles.tag}>{service.tag}</span>
              <h3 className={styles.title}><Link href={`/services/${service.slug}`}>{service.name}</Link></h3>
              <p className={styles.description}>{service.description}</p>

              <div className={styles.priceStrip}>
                {service.quoteOnly && (
                  <div className={styles.priceItem}>
                    <span className={styles.priceLabel}>Price</span>
                    <span className={styles.priceValue}>Custom quote</span>
                  </div>
                )}
                {catalog.vehicleSizes.filter((z) => service.prices[z.slug] !== undefined).map((z) => (
                  <div key={z.slug} className={styles.priceItem}>
                    <span className={styles.priceLabel}>{z.shortName}</span>
                    <span className={styles.priceValue}>${service.prices[z.slug]}</span>
                  </div>
                ))}
              </div>

              <div className={styles.features}>
                {Array.isArray(service.features) ? (
                  <ul className={styles.featuresList}>
                    {service.features.map((feature, idx) => (
                      <li key={idx} className={styles.featureItem}>
                        <CheckCircle2 size={14} className={styles.featureIcon} />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <>
                    <h4 className={styles.featureCategory}>Exterior</h4>
                    <ul className={styles.featuresList}>
                      {service.features.exterior.map((feature, idx) => (
                        <li key={idx} className={styles.featureItem}>
                          <CheckCircle2 size={14} className={styles.featureIcon} />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                    <h4 className={styles.featureCategory}>Interior</h4>
                    <ul className={styles.featuresList}>
                      {service.features.interior.map((feature, idx) => (
                        <li key={idx} className={styles.featureItem}>
                          <CheckCircle2 size={14} className={styles.featureIcon} />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>

              <div className={styles.footer}>
                <div className={styles.duration}>
                  <Clock size={14} />
                  <span>Est. Time: {service.duration}</span>
                </div>
                <Link href={`/services/${service.slug}`} className={styles.duration} style={{ textDecoration: 'underline' }}>
                  Details
                </Link>
                <button
                  onClick={() => (service.quoteOnly ? openChat() : openBooking(service.slug))}
                  className={styles.bookButton}
                >
                  {service.quoteOnly ? 'Get a Free Quote' : 'Book This Package'}
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          </motion.div>
        ))}
      </motion.div>
      </section>
      ))}

      <Footer onOpenBooking={() => openBooking('')} />

      {isBookingOpen && (
        <BookingModal
          isOpen={isBookingOpen}
          onClose={() => setIsBookingOpen(false)}
          initialServiceId={preselectedServiceId}
          initialVehicleSize={catalog.vehicleSizes[0]?.slug}
          catalog={catalog}
        />
      )}
    </main>
  );
}
