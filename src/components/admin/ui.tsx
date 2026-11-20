'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { X, CheckCircle2, AlertTriangle } from 'lucide-react';
import s from './admin.module.css';
import { STATUS_LABELS } from './labels';

export function StatusBadge({ status }: { status: string }) {
  const cls = s[`badge_${status}`] || s.badge_neutral;
  return <span className={`${s.badge} ${cls}`}>{STATUS_LABELS[status] ?? status}</span>;
}

export class ApiError extends Error {
  constructor(message: string, public status: number, public fields?: Record<string, string>) {
    super(message);
  }
}

/** fetch wrapper for the admin API: JSON in/out, readable errors, redirect on expired session. */
export async function adminFetch<T = unknown>(url: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: options.method ?? 'GET',
      headers: options.body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: 'no-store',
    });
  } catch {
    throw new ApiError('No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    window.location.href = `/admin/login?next=${encodeURIComponent(window.location.pathname)}`;
    throw new ApiError('Sesión expirada', 401);
  }
  if (!res.ok) throw new ApiError((data as { error?: string }).error || `Error ${res.status}`, res.status, (data as { fields?: Record<string, string> }).fields);
  return data as T;
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Ocurrió un error inesperado.';
}

type ToastState = { kind: 'success' | 'error'; text: string } | null;

export function useToast() {
  const [toast, setToast] = useState<ToastState>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((kind: 'success' | 'error', text: string) => {
    setToast({ kind, text });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), kind === 'error' ? 7000 : 3500);
  }, []);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const node = toast ? (
    <div className={`${s.alert} ${toast.kind === 'success' ? s.alertSuccess : s.alertError} ${s.toast}`} role="status">
      {toast.kind === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
      <span style={{ flex: 1 }}>{toast.text}</span>
      <button type="button" onClick={() => setToast(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }} aria-label="Cerrar">
        <X size={16} />
      </button>
    </div>
  ) : null;
  return { show, node };
}

export function Modal({ title, open, onClose, children, wide }: { title: string; open: boolean; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className={s.modalBackdrop} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`${s.modal} ${wide ? s.modalWide : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className={s.modalHeader}>
          <h2 className={s.modalTitle}>{title}</h2>
          <button type="button" className={s.iconBtn} onClick={onClose} aria-label="Cerrar">
            <X size={16} />
          </button>
        </div>
        <div className={s.modalBody}>{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`${s.field} ${className ?? ''}`}>
      <span className={s.label}>{label}</span>
      {children}
      {error ? <span className={s.hint} style={{ color: '#B91C1C' }}>{error}</span> : hint ? <span className={s.hint}>{hint}</span> : null}
    </label>
  );
}

export function PriceInput({ value, onChange, placeholder, className, ariaLabel }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string; ariaLabel?: string }) {
  return (
    <div className={s.priceInput}>
      <span>$</span>
      <input
        className={`${s.input} ${className ?? ''}`}
        inputMode="decimal"
        value={value}
        placeholder={placeholder}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ''))}
      />
    </div>
  );
}

/** Parses a price text box: '' → null, invalid → NaN. */
export function parsePrice(value: string): number | null {
  if (value.trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN;
}
