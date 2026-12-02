"use client";

import { useEffect } from 'react';
import { X } from 'lucide-react';
import FastBooking from './FastBooking';
import styles from './BookingModal.module.css';
import type { Catalog } from '@/lib/catalog-types';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialServiceId?: string;
  initialVehicleSize?: string;
  initialZip?: string;
  /** Catalog rendered by the server; FastBooking refreshes it from /api/catalog. */
  catalog?: Catalog;
}

/** Modal wrapper around the fast-booking flow (same props as the previous modal). */
export default function BookingModal({ isOpen, onClose, initialServiceId = '', initialVehicleSize = '', initialZip = '', catalog }: BookingModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className={styles.overlay} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.dialog} role="dialog" aria-modal="true" aria-label="Book your mobile detail">
        <button type="button" className={styles.close} onClick={onClose} aria-label="Close booking">
          <X size={20} />
        </button>
        <FastBooking
          // Re-mount when the preselection changes so the form starts fresh.
          key={`${initialServiceId}|${initialVehicleSize}|${initialZip}`}
          variant="modal"
          catalog={catalog}
          initialPackage={initialServiceId}
          initialSize={initialVehicleSize}
          initialZip={initialZip}
          onClose={onClose}
        />
      </div>
    </div>
  );
}
