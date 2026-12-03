/* eslint-disable react/no-unescaped-entities, @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
"use client";

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { Clock, Shield, CheckCircle2, Star, MapPin, Mail, Phone, MessageSquare, Droplets, Sparkles, Car, Menu, X, Check, Maximize, DoorOpen, Disc, Wind, Layers, Home as HomeIcon } from 'lucide-react';
import FastBooking from '@/components/FastBooking';
import { locations } from '@/data/locations';
import { openChat } from '@/lib/ui-events';
import styles from './page.module.css';
import dynamic from 'next/dynamic';
import { GOOGLE_RATING, GOOGLE_REVIEW_COUNT, GOOGLE_REVIEWS_URL } from '@/lib/trust';
import { bookablePackages, flattenFeatures, type Catalog, catalogFromPrice } from '@/lib/catalog-types';

import Header from '@/components/Header';
import Footer from '@/components/Footer';

const MapComponent = dynamic(() => import('@/components/MapComponent'), { ssr: false });
const BookingModal = dynamic(() => import('@/components/BookingModal'), { ssr: false });

const fadeUp: Variants = {
  hidden: { opacity: 1, y: 0 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: "easeOut" } }
};



const HERO_SLUGS = ['seattle', 'bellevue', 'redmond', 'kirkland', 'renton', 'bothell', 'lynnwood', 'everett', 'tacoma'];
const HERO_CITIES = HERO_SLUGS.map((slug) => locations.find((l) => l.city === slug)).filter((l): l is NonNullable<typeof l> => Boolean(l));

export default function HomeClient({ catalog, children }: { catalog: Catalog; children?: React.ReactNode }) {
  const sizes = catalog.vehicleSizes;
  const fromPrice = catalogFromPrice(catalog);
  const bookable = bookablePackages(catalog);
  const featured = bookable.find((p) => p.featured) ?? bookable[0];
  // Home shows a short selection; the full menu lives on /services
  const HOME_PICKS = ['premium-interior-detail', 'premium-exterior-detail', 'polish-and-premium', 'signature-full-detail'];
  const rest = bookable.filter((p) => p.slug !== featured?.slug);
  const picked = HOME_PICKS.map((slug) => rest.find((p) => p.slug === slug)).filter((p): p is NonNullable<typeof p> => Boolean(p));
  const others = (picked.length ? picked : rest).slice(0, 4);
  const priceOf = (pkgSlug: string, sizeSlug: string) => catalog.packages.find((p) => p.slug === pkgSlug)?.prices[sizeSlug];
  const renderPriceRows = (pkgSlug: string) => (
    <div className={styles.cardPricingList}>
      {sizes.filter((z) => priceOf(pkgSlug, z.slug) !== undefined).map((z) => (
        <div key={z.slug} className={styles.cardPricingRow}>
          <span>{z.name}</span>
          <strong>${priceOf(pkgSlug, z.slug)}</strong>
        </div>
      ))}
    </div>
  );
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [fullDetailSize, setFullDetailSize] = useState<string>(catalog.vehicleSizes[0]?.slug ?? 'sedan');
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [preselectedServiceId, setPreselectedServiceId] = useState<string>('');
  const [preselectedVehicleSize, setPreselectedVehicleSize] = useState<string>(catalog.vehicleSizes[0]?.slug ?? 'sedan');

  const openBooking = (serviceId: string = '', vehicleSize: string = catalog.vehicleSizes[0]?.slug ?? 'sedan') => {
    setPreselectedServiceId(serviceId);
    setPreselectedVehicleSize(vehicleSize);
    setIsBookingOpen(true);
  };

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <main className={styles.main}>
      <Header onOpenBooking={() => openBooking()} />

      {/* 1. HERO SECTION */}
      <section id="hero" className={styles.hero}>
        <div className={styles.heroBgImageWrapper}>
          <Image
            src="/hero_bg_new.png"
            alt="Mobile car detailing Seattle — professional hand wash and ceramic coating service"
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
            className={styles.heroContent}
          >
            <p className={styles.heroEyebrow}>Seattle · Eastside · Greater Seattle, WA</p>

            <h1 className={styles.heroTitle}>
              Mobile Car<br />
              <span className={styles.heroAccent}>Detailing</span><br />
              in Seattle, WA
            </h1>

            <div className={styles.heroDivider}></div>

            <p className={styles.heroSubtitle}>
              Full detail, interior detailing and exterior hand wash &amp; wax — done in your driveway, garage or office parking lot anywhere in the Greater Seattle area.{' '}
              {fromPrice ? <>Packages from <strong>${fromPrice}</strong>. </> : null}Book online in about 60 seconds.
            </p>

            <div className={styles.heroCtaGroup}>
              <button onClick={() => openBooking()} className={styles.heroBtnPrimary}>
                Book My Service
              </button>
              <button onClick={openChat} className={styles.heroBtnSecondary}>
                Chat With Us
              </button>
            </div>

            <div className={styles.heroGuaranteeBadge}>
              <Shield size={14} className={styles.heroGuaranteeShield} />
              <span>100% Free Booking &mdash; Pay After Service</span>
            </div>

            {GOOGLE_RATING && (
              <a
                href={GOOGLE_REVIEWS_URL || '#reviews'}
                target={GOOGLE_REVIEWS_URL ? '_blank' : undefined}
                rel="noopener noreferrer"
                className={styles.heroRatingLink}
              >
                <span className={styles.heroRatingStars} aria-hidden>★★★★★</span>
                <span><strong>{GOOGLE_RATING}</strong> on Google{GOOGLE_REVIEW_COUNT ? ` · ${GOOGLE_REVIEW_COUNT} reviews` : ''}</span>
              </a>
            )}

            <nav aria-label="Mobile detailing service areas" style={{ marginTop: 18 }}>
              <span style={{ display: 'block', fontSize: '0.72rem', letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.65)', marginBottom: 6 }}>
                Mobile service areas
              </span>
              <ul style={{ listStyle: 'none', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '4px 12px', padding: 0, margin: 0 }}>
                {HERO_CITIES.map((c) => (
                  <li key={c.city}>
                    <Link href={`/locations/wa/${c.city}`} style={{ color: '#fff', fontSize: '0.9rem', opacity: 0.9 }}>{c.cityName}</Link>
                  </li>
                ))}
                <li><Link href="/locations" style={{ color: '#6EE7B7', fontSize: '0.9rem', fontWeight: 600 }}>+{locations.length - HERO_CITIES.length} more</Link></li>
              </ul>
            </nav>
          </motion.div>
        </div>
      </section>


      {/* TRUST STRIP */}
      <div className={styles.trustStrip}>
        <div className={styles.trustStripInner}>
          <div className={styles.trustItem}>
            <Shield size={14} />
            <span>Pay After the Service</span>
          </div>
          <div className={styles.trustItem}>
            <CheckCircle2 size={14} />
            <span>Flat Prices, Shown Upfront</span>
          </div>
          <div className={styles.trustItem}>
            <Droplets size={14} />
            <span>We Bring Water &amp; Power</span>
          </div>
          <div className={styles.trustItem}>
            <Sparkles size={14} />
            <span>Showroom Shine Guarantee</span>
          </div>
        </div>
      </div>

      {/* HOW IT WORKS */}
      <section className={styles.howSection} aria-labelledby="how-title">
        <span className={styles.sectionTag}>How it works</span>
        <h2 id="how-title" className={styles.howTitle}>Booked in a minute. Done in your driveway.</h2>
        <ol className={styles.howSteps}>
          <li>
            <span className={styles.howNum}>1</span>
            <div>
              <h3>Pick your detail</h3>
              <p>Choose a package and see the exact price for your vehicle. No deposit, no card needed.</p>
            </div>
          </li>
          <li>
            <span className={styles.howNum}>2</span>
            <div>
              <h3>Confirm by email</h3>
              <p>We email you a link to confirm your time, plus a reminder before we arrive.</p>
            </div>
          </li>
          <li>
            <span className={styles.howNum}>3</span>
            <div>
              <h3>We come to you</h3>
              <p>We arrive with our own water and power. You pay only after you have seen the result.</p>
            </div>
          </li>
        </ol>
      </section>

      {/* 2. INTRO VALUE PROPOSITIONS */}
      <section className={styles.introValueSection}>
        <div className={styles.introValueGrid}>
          <div className={styles.introValueItem}>
            <div className={styles.introValueIconWrapper}>
              <Sparkles size={22} />
            </div>
            <div>
              <h3>Showroom-Grade Results</h3>
              <p>Hand wash, steam and extraction tools that bring paint and cabins back to a like-new finish.</p>
            </div>
          </div>

          <div className={styles.introValueItem}>
            <div className={styles.introValueIconWrapper}>
              <Car size={22} />
            </div>
            <div>
              <h3>Interior / Exterior</h3>
              <p>Meticulous hand cleaning for that like-new shine, highly rated and recommended.</p>
            </div>
          </div>

          <div className={styles.introValueItem}>
            <div className={styles.introValueIconWrapper}>
              <HomeIcon size={22} />
            </div>
            <div>
              <h3>At Your Location</h3>
              <p>Convenient automotive detailing completed right at your home or business.</p>
            </div>
          </div>
        </div>
      </section>

      {/* FLEET PHILOSOPHY SECTION */}
      <section className={styles.fleetSection}>
        <div className={styles.fleetContainer}>
          {/* Left Column: Visuals */}
          <div className={styles.fleetVisuals}>
            <div className={styles.fleetDecorativeCorner}></div>
            <div className={styles.fleetImageWrapper}>
              <Image
                src="/work_3.png"
                alt="Esmerald Mobile Detailing Fleet"
                fill
                style={{ objectFit: 'cover' }}
              />
            </div>
            <div className={styles.fleetBadgeCard}>
              <span className={styles.fleetBadgeNumber}>100%</span>
              <span className={styles.fleetBadgeText}>MOBILE SERVICE</span>
            </div>
          </div>

          {/* Right Column: Content */}
          <div className={styles.fleetContent}>
            <div className={styles.fleetTag}>Fleet Philosophy</div>

            <h2 className={styles.fleetTitle}>
              WE BRING THE <br />
              <span className={styles.fleetHighlight}>EXPERIENCE</span>
            </h2>

            <p className={styles.fleetParagraph}>
              Esmerald Apex started with one goal: <strong>give Seattle drivers their weekend back.</strong> Instead of dropping your car at a shop and waiting, you book online in a minute and our detailing van comes to your home, apartment garage or office lot.
            </p>

            <blockquote className={styles.fleetQuote}>
              "Every van carries its own filtered water tank and quiet power supply, so all we need is access to your car — no hose, no outlet, no waiting room."
            </blockquote>
          </div>
        </div>
      </section>

      {/* 3. PREMIUM FULL DETAIL SECTION */}
      <section id="services" className={styles.signatureFullSection}>
        <div className={styles.signatureFullContainer}>
          <div className={styles.signatureFullHeader}>
            <span className={styles.sectionTag}>Flagship Service</span>
            <h2 className={styles.signatureFullTitle}><Link href={`/services/${featured?.slug ?? ''}`}>{featured?.name ?? 'Premium Full Detail'}</Link></h2>
            <p className={styles.signatureFullSubtitle}>
              Our most requested package: a complete inside-and-out mobile detail for cars, SUVs and trucks — paint decontamination, wax protection and a steam-cleaned interior, done in your driveway.
            </p>
          </div>

          <div className={styles.sigDetailShowcase}>
            {/* Left side: Visual card & highlights */}
            <div className={styles.sigDetailVisuals}>
              <div className={styles.sigDetailImageWrapper}>
                <Image src="/imagenes/18.png" alt="Premium Mobile Detailing Result" fill style={{ objectFit: 'cover' }} />
                <div className={styles.sigDetailBadge}>
                  <Sparkles size={16} />
                  <span>Showroom Shine Guarantee</span>
                </div>
              </div>
            </div>

            {/* Right side: Complete breakdown of the service */}
            <div className={styles.sigDetailContent}>
              <div className={styles.sigDetailPriceContainer}>
                <span className={styles.sigPriceLabel}>Select Vehicle Size</span>
                <div className={styles.sizeTabs}>
                  {sizes.map((z) => (
                    <button
                      key={z.slug}
                      type="button"
                      className={`${styles.sizeTab} ${fullDetailSize === z.slug ? styles.activeSizeTab : ''}`}
                      onClick={() => setFullDetailSize(z.slug)}
                    >
                      {z.name}
                    </button>
                  ))}
                </div>
                <div className={styles.sigPriceDisplay}>
                  <span className={styles.sigPriceLabel}>Investment:</span>
                  <span className={styles.sigPriceValue}>
                    {featured && priceOf(featured.slug, fullDetailSize) !== undefined ? `$${priceOf(featured.slug, fullDetailSize)}` : 'See prices'}
                  </span>
                </div>
              </div>

              <h3 className={styles.sigDetailContentTitle}>What's Included in This Package</h3>

              <div className={styles.sigFeaturesGrid}>
                {/* Exterior Block */}
                <div className={styles.sigFeatureBlock}>
                  <div className={styles.sigFeatureBlockHeader}>
                    <Car size={18} />
                    <h4>Exterior Decontamination & Seal</h4>
                  </div>
                  <ul className={styles.sigFeatureList}>
                    {(featured && !Array.isArray(featured.features) ? featured.features.exterior : flattenFeatures(featured?.features ?? []).slice(0, 5)).map((f) => (
                      <li key={f}><Check size={14} /> {f}</li>
                    ))}
                  </ul>
                </div>

                {/* Interior Block */}
                <div className={styles.sigFeatureBlock}>
                  <div className={styles.sigFeatureBlockHeader}>
                    <Sparkles size={18} />
                    <h4>Interior Sanitation & Refresh</h4>
                  </div>
                  <ul className={styles.sigFeatureList}>
                    {(featured && !Array.isArray(featured.features) ? featured.features.interior : flattenFeatures(featured?.features ?? []).slice(5)).map((f) => (
                      <li key={f}><Check size={14} /> {f}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className={styles.sigDetailCtaGroup}>
                <button onClick={() => openBooking(featured?.slug ?? '', fullDetailSize)} className={styles.sigDetailBtnPrimary}>
                  Book {featured?.name ?? 'Now'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3B. ADDITIONAL SERVICES SECTION */}
      <section className={styles.additionalPackagesSection}>
        <div className={styles.additionalPackagesContainer}>
          <div className={styles.additionalHeader}>
            <span className={styles.sectionTag}>All Packages</span>
            <h2 className={styles.additionalTitle}>Full, Exterior &amp; Interior Detailing</h2>
            <p className={styles.additionalSubtitle}>From a quick maintenance detail to a full restoration — flat prices by vehicle size, done at your home or office.</p>
          </div>

          <div className={styles.additionalPackagesGrid}>
            {others.map((pkg) => (
              <div key={pkg.slug} className={styles.additionalCard}>
                <div className={styles.additionalCardImageWrapper}>
                  <Image
                    src={pkg.image || '/hero_bg_new.png'}
                    alt={`${pkg.name} — mobile car detailing in Seattle`}
                    fill
                    style={{ objectFit: 'cover' }}
                    sizes="(max-width: 768px) 80vw, (max-width: 1200px) 50vw, 500px"
                  />
                </div>
                <div className={styles.additionalCardBody}>
                  <div className={styles.additionalCardHeader}>
                    <div>
                      {pkg.tag && <span className={styles.additionalCardTag}>{pkg.tag}</span>}
                      <h3><Link href={`/services/${pkg.slug}`}>{pkg.name}</Link></h3>
                    </div>
                  </div>
                  <p className={styles.additionalCardDesc}>{pkg.description}</p>

                  {renderPriceRows(pkg.slug)}

                  <div className={styles.additionalCardFooter}>
                    <ul className={styles.addCardList}>
                      {flattenFeatures(pkg.features).slice(0, 3).map((f) => (
                        <li key={f}><Check size={14} /> {f}</li>
                      ))}
                    </ul>
                    <button onClick={() => openBooking(pkg.slug)} className={styles.additionalCardBtn}>
                      Book {pkg.name}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <span className={styles.swipeHint} style={{ marginTop: '1.5rem' }}>← Swipe to view other packages →</span>
          <div style={{ textAlign: 'center', marginTop: '2rem' }}>
            <Link href="/services" className={styles.additionalCardBtn} style={{ display: 'inline-block', width: 'auto', padding: '0.9rem 2rem' }}>
              See all {bookable.length} packages &amp; prices
            </Link>
          </div>
        </div>

        {/* Ceramic Upgrade Banner */}
        <div className={styles.ceramicUpgradeBanner}>
          <div className={styles.ceramicBannerContent}>
            <div className={styles.ceramicBadgeIcon}>
              <Shield size={28} />
            </div>
            <div className={styles.ceramicBannerText}>
              <h3><Link href="/services/ceramic-coating">Ceramic Coating</Link> &amp; <Link href="/services/paint-correction">Paint Correction</Link></h3>
              <p>9H ceramic protection and multi-stage machine polishing to remove swirls — priced per vehicle. Send a photo and get a free quote in minutes.</p>
            </div>
            <button onClick={openChat} className={styles.ceramicBannerBtn}>
              Get a Free Quote
            </button>
          </div>
        </div>
      </section>

      {/* 3C. ADD-ONS SECTION */}
      <section className={styles.addonsSection}>
        <div className={styles.addonsContainer}>
          <div className={styles.addonsHeader}>
            <span className={styles.sectionTag}>À La Carte Options</span>
            <h2 className={styles.addonsTitle}>Add-Ons &amp; Extras</h2>
            <p className={styles.addonsSubtitle}>Personalize your detailing package with specialized à la carte additions.</p>
          </div>

          <div className={styles.addonsGrid}>
            {catalog.addons.map((addon) => (
              <div key={addon.id} className={styles.addonCard}>
                <div className={styles.addonCardHeader}>
                  <div className={styles.addonIconWrapper}>
                    {(() => {
                      const Icon = ({ 'aquapel-glass': Droplets, 'engine-dress': Car, 'pet-hair': Layers, 'clay-bar-sealant': Layers, 'mold-removal': Shield, 'seat-washing': Wind, 'trim-restore': Maximize } as Record<string, typeof Sparkles>)[addon.slug] ?? Sparkles;
                      return <Icon size={18} />;
                    })()}
                  </div>
                  <div className={styles.addonNameWrapper}>
                    <h3 className={styles.addonName}>{addon.name}</h3>
                    <p className={styles.addonDescription}>{addon.description}</p>
                  </div>
                  <span className={styles.addonPrice}>+${addon.price}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. SERVICES LIST GRID */}
      <section className={styles.servicesListSection}>
        <div>
          <span className={styles.sectionTag} style={{ display: 'block', textAlign: 'center' }}>What We Do</span>
          <h2 className={styles.servicesListTitle}>All Services Offered</h2>
          <p className={styles.servicesListSubtitle}>Every service performed by our expert detailers</p>

          <div className={styles.servicesListGrid}>
            <div className={styles.serviceListItem}>
              <Car size={20} className={styles.serviceListIcon} />
              <span>Paint Touch-Up & Scratch Repair</span>
            </div>
            <div className={styles.serviceListItem}>
              <Disc size={20} className={styles.serviceListIcon} />
              <span>Rims, Tires & Tire Treatment</span>
            </div>
            <div className={styles.serviceListItem}>
              <Maximize size={20} className={styles.serviceListIcon} />
              <span>Interior & Exterior Glass</span>
            </div>
            <div className={styles.serviceListItem}>
              <Wind size={20} className={styles.serviceListIcon} />
              <span>Full Interior & Trunk Vacuum</span>
            </div>
            <div className={styles.serviceListItem}>
              <DoorOpen size={20} className={styles.serviceListIcon} />
              <span>Door Jamb Deep Cleaning</span>
            </div>
            <div className={styles.serviceListItem}>
              <Sparkles size={20} className={styles.serviceListIcon} />
              <span>Leather Care & Conditioning</span>
            </div>
            <div className={styles.serviceListItem}>
              <Droplets size={20} className={styles.serviceListIcon} />
              <span>Premium Paint Sealant & Wax</span>
            </div>
            <div className={styles.serviceListItem}>
              <Layers size={20} className={styles.serviceListIcon} />
              <span>Upholstery & Fabric Steam</span>
            </div>
            <div className={styles.serviceListItem}>
              <Shield size={20} className={styles.serviceListIcon} />
              <span>Complete Detailing Services</span>
            </div>
          </div>

          <div style={{ textAlign: 'center', marginTop: '2.5rem' }}>
            <button onClick={() => openBooking()} className="btn-primary">
              Schedule Your Detailing
            </button>
          </div>
        </div>
      </section>

      {/* 5. STANDARD OF EXCELLENCE */}
      <section className={styles.excellenceSection}>
        <div className={styles.excellenceGrid}>
          <div className={styles.excellenceContent}>
            <span className={styles.sectionTag}>Why Choose Us</span>
            <h2 className={styles.excellenceTitle}>The Standard of Excellence</h2>
            <p className={styles.excellenceText}>We bring the expertise of a high-end detail studio directly to your driveway. Fully equipped with water, power, and premium products — we handle everything while you carry on with your day.</p>

            <div className={styles.excellenceChecklist}>
              <div className={styles.excellenceCheckItem}>
                <CheckCircle2 size={20} className={styles.excellenceCheckIcon} />
                <div>
                  <h4>Fully Mobile & Autonomous</h4>
                  <p>We arrive with spot-free water and independent power.</p>
                </div>
              </div>
              <div className={styles.excellenceCheckItem}>
                <CheckCircle2 size={20} className={styles.excellenceCheckIcon} />
                <div>
                  <h4>Premium Products Only</h4>
                  <p>Using industry-leading brands for safe, effective cleaning.</p>
                </div>
              </div>
              <div className={styles.excellenceCheckItem}>
                <CheckCircle2 size={20} className={styles.excellenceCheckIcon} />
                <div>
                  <h4>Punctual & Professional</h4>
                  <p>Clear communication and on-time arrivals, guaranteed.</p>
                </div>
              </div>
            </div>
          </div>

          <div className={styles.excellenceImageWrapper}>
            <Image src="/imagenes/34.png" alt="Excellence in Detailing" fill style={{ objectFit: 'cover' }} />
          </div>
        </div>
      </section>

      {/* 6. GALLERY */}
      <section id="gallery" className={styles.gallerySection}>
        <div className={styles.gallerySectionHeader}>
          <span className={styles.sectionTag}>Our Work</span>
          <h2 className={styles.galleryTitle}>Recent Work Gallery</h2>
          <p className={styles.gallerySubtitle}>A glimpse into the meticulous care we provide for every vehicle.</p>
        </div>

        <div className={styles.galleryGrid}>
          <div className={styles.galleryCard}>
            <Image src="/imagenes/34.png" alt="Exterior Perfection" fill style={{ objectFit: 'cover' }} />
            <div className={styles.galleryCardLabel}>Exterior Perfection</div>
          </div>
          <div className={styles.galleryCard}>
            <Image src="/imagenes/18.png" alt="Ceramic Coating Shield" fill style={{ objectFit: 'cover' }} />
            <div className={styles.galleryCardLabel}>Ceramic Shield</div>
          </div>
          <div className={styles.galleryCard}>
            <Image src="/imagenes/31.png" alt="Deep Interior Steam" fill style={{ objectFit: 'cover' }} />
            <div className={styles.galleryCardLabel}>Deep Interior Steam</div>
          </div>
          <div className={styles.galleryCard}>
            <Image src="/imagenes/12.png" alt="Paint Gloss Correction" fill style={{ objectFit: 'cover' }} />
            <div className={styles.galleryCardLabel}>Paint Correction</div>
          </div>
        </div>

        <span className={styles.swipeHint}>← swipe gallery →</span>

        <div style={{ textAlign: 'center', marginTop: '2rem', padding: '0 1.5rem' }}>
          <Link href="/gallery" className={styles.galleryBtnOutline}>
            View Full Gallery
          </Link>
        </div>
      </section>

      {/* 7. REVIEWS */}
      <section id="reviews" className={styles.reviewsSection}>
        <div className={styles.reviewsHeader}>
          <span className={styles.sectionTag}>Testimonials</span>
          <h2 className={styles.reviewsTitle}>Highly Rated by Seattle Car Owners</h2>
          <div className={styles.reviewsRatingContainer}>
            <div className={styles.reviewsRatingLarge}>{GOOGLE_RATING}</div>
            <div className={styles.reviewsStarsLarge}>★★★★★</div>
            <div className={styles.reviewsCount}>Based on {GOOGLE_REVIEW_COUNT} Google Reviews</div>
          </div>
        </div>

        <div className={styles.reviewsContainer}>
          <div className={styles.reviewItem}>
            <div className={styles.reviewHeader}>
              <div className={styles.reviewAvatar}>HR</div>
              <div>
                <h4>Hector Ray</h4>
                <div className={styles.miniStars}>★★★★★</div>
              </div>
            </div>
            <p>&quot;I highly recommend Fernando — good price and very precise with his work. Will definitely be doing more business 🤝&quot;</p>
          </div>

          <div className={styles.reviewItem}>
            <div className={styles.reviewHeader}>
              <div className={styles.reviewAvatar}>FM</div>
              <div>
                <h4>Fahad Muzaffar</h4>
                <div className={styles.miniStars}>★★★★★</div>
              </div>
            </div>
            <p>&quot;Excellent experience on my Tesla Y. He took his time to ensure everything was done cleanly and with great attention to detail.&quot;</p>
          </div>

          <div className={styles.reviewItem}>
            <div className={styles.reviewHeader}>
              <div className={styles.reviewAvatar}>NA</div>
              <div>
                <h4>Naomi Armstrong</h4>
                <div className={styles.miniStars}>★★★★★</div>
              </div>
            </div>
            <p>&quot;Last-minute interior detail — my car was in need of a major refresh. The results were incredible. Highly recommend!&quot;</p>
          </div>
        </div>

        <div style={{ textAlign: 'center' }}>
          {GOOGLE_REVIEWS_URL && (
            <p style={{ marginBottom: 16 }}>
              <a href={GOOGLE_REVIEWS_URL} target="_blank" rel="noopener noreferrer" className={styles.reviewsGoogleLink}>
                Read all {GOOGLE_REVIEW_COUNT} reviews on Google →
              </a>
            </p>
          )}
          <button onClick={() => openBooking()} className={styles.reviewWriteButton}>
            Book Your Detail
          </button>
        </div>
      </section>

      {/* 8. FAST BOOKING (inline) */}
      <section id="booking" className={styles.quoteSection}>
        <div style={{ maxWidth: 720, margin: '0 auto', padding: '0 16px', width: '100%' }}>
          <FastBooking catalog={catalog} variant="inline" />
        </div>
      </section>

      {/* 9. SERVING AREA MAP */}
      <section id="map" className={styles.areaSection}>
        {/* Header */}
        <div className={styles.areaHeader}>
          <span className={styles.sectionTag}>Service Area</span>
          <h2 className={styles.areaTitle}>
            We <span className={styles.areaTitleAccent}>come to you</span>
          </h2>
          <p className={styles.areaSubtitle}>
            We serve the Greater Seattle area only — {locations.length} cities across King, Snohomish &amp; Pierce counties.{' '}
            <Link href="/locations" style={{ textDecoration: 'underline' }}>Find your city</Link>
          </p>
        </div>
        {/* Full-width map */}
        <div className={styles.areaMapWrapper}>
          <MapComponent />
        </div>
      </section>

      {/* 9B. LOCAL SEO COVERAGE AREAS SECTION */}
      <section id="coverage" className={styles.coverageSection}>
        <div className={styles.coverageContainer}>
          <div className={styles.coverageHeader}>
            <span className={styles.sectionTag}>Coverage Area</span>
            <h2 className={styles.coverageTitle}>Seattle & Eastside Mobile Detailing Areas</h2>
            <p className={styles.coverageSubtitle}>
              Our self-contained detailing vans cover the whole Greater Seattle area — here are some of the neighborhoods we visit every week.
            </p>
          </div>

          <div className={styles.coverageGrid}>
            {/* Card 1: Seattle */}
            <div className={styles.coverageCard}>
              <h3>Seattle Detailing Services</h3>
              <p>
                Meticulous <strong>mobile car wash</strong>, paint decontamination, and premium <strong>ceramic coating services</strong> brought directly to your home or office in <strong>Capitol Hill</strong>, <strong>Queen Anne</strong>, <strong>Green Lake</strong>, and surrounding Seattle neighborhoods.
              </p>
            </div>

            {/* Card 2: Bellevue */}
            <div className={styles.coverageCard}>
              <h3>Bellevue Auto Detailing</h3>
              <p>
                Showroom-grade <strong>paint correction</strong>, leather seat conditioning, and deep <strong>interior steam sanitation</strong> for luxury sedans, electric vehicles, and family SUVs in <strong>Somerset</strong>, <strong>Meydenbauer</strong>, and <strong>Downtown Bellevue</strong>.
              </p>
            </div>

            {/* Card 3: Kirkland */}
            <div className={styles.coverageCard}>
              <h3>Kirkland Mobile Detailing</h3>
              <p>
                Shielding vehicles from harsh Pacific Northwest rain with high-performance <strong>hydrophobic paint sealants</strong> and water spot removal services along the <strong>Kirkland waterfront</strong>, <strong>Juanita</strong>, and <strong>Rose Hill</strong>.
              </p>
            </div>

            {/* Card 4: Redmond */}
            <div className={styles.coverageCard}>
              <h3>Redmond Car Care</h3>
              <p>
                Completely autonomous detailing vans equipped with <strong>spot-free filtered water</strong> and independent power generators, serving residential driveways and tech campuses in <strong>Redmond</strong>, <strong>Overlake</strong>, and <strong>Education Hill</strong>.
              </p>
            </div>

            {/* Card 5: Renton & Kent */}
            <div className={styles.coverageCard}>
              <h3>Renton & Kent Detailing</h3>
              <p>
                Eco-friendly exterior washing, leather nourishment, door jamb deep cleaning, and full upholstery steam extraction at your convenience in <strong>Renton Highlands</strong>, <strong>Tukwila</strong>, and <strong>Kent</strong>.
              </p>
            </div>

            {/* Card 6: Eastside Specialized Detail */}
            <div className={styles.coverageCard}>
              <h3>Eastside Specialized Detailing</h3>
              <p>
                Premium detailing packages, engine bay cleaning, fabric shampooing, and multi-year <strong>ceramic coating protection</strong> across <strong>Mercer Island</strong>, <strong>Issaquah</strong>, and <strong>Bothell</strong>.
              </p>
            </div>
          </div>

          <nav aria-label="All service areas" style={{ marginTop: '2.5rem', textAlign: 'center' }}>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>Mobile detailing near you</h3>
            <ul style={{ listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'center', padding: 0 }}>
              {locations.map((l) => (
                <li key={l.city}>
                  <Link
                    href={`/locations/wa/${l.city}`}
                    style={{ display: 'inline-block', padding: '0.45rem 0.9rem', borderRadius: 999, border: '1px solid var(--color-border)', fontSize: '0.9rem', fontWeight: 500 }}
                  >
                    {l.cityName}
                  </Link>
                </li>
              ))}
            </ul>
            <p style={{ marginTop: '1rem', fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
              We serve Washington State only — we don’t have teams in other states.
            </p>
          </nav>
        </div>
      </section>

      {children}

      <Footer onOpenBooking={() => openBooking()} />

      <BookingModal
        isOpen={isBookingOpen}
        onClose={() => setIsBookingOpen(false)}
        initialServiceId={preselectedServiceId}
        initialVehicleSize={preselectedVehicleSize}
        catalog={catalog}
      />
    </main>
  );
}
