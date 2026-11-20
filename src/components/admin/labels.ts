/** Shared (server + client) admin labels/formatters — no 'use client' here on purpose. */
export const STATUS_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmada',
  completed: 'Completada',
  cancelled: 'Cancelada',
  no_show: 'No asistió',
};

export const money = (n: number) =>
  `$${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export function formatDate(dateKey: string) {
  if (!dateKey) return '—';
  const [y, m, d] = dateKey.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('es-US', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function formatDateTimeUtc(value: string | null) {
  if (!value) return '—';
  const iso = value.replace(' ', 'T') + 'Z';
  return new Date(iso).toLocaleString('es-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Los_Angeles' });
}

/** "2026-11-20" -> "viernes, 20 de noviembre de 2026" */
export function formatDateLongEs(dateKey: string) {
  const [y, m, d] = dateKey.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('es-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
