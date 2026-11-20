import type { Metadata } from 'next';
import Link from 'next/link';
import s from '@/components/admin/admin.module.css';
import CustomerEditor from '@/components/admin/CustomerEditor';
import { formatDate, money } from '@/components/admin/labels';
import { listCustomers } from '@/lib/server/customers';

export const metadata: Metadata = { title: 'Clientes' };
export const dynamic = 'force-dynamic';

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);

export default async function CustomersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() ?? '';
  const sort = one(sp.sort) ?? 'recent';
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const result = await listCustomers({ search: q || undefined, sort, page, pageSize: 25 });
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const href = (p: number) => `/admin/customers?${new URLSearchParams({ ...(q ? { q } : {}), sort, page: String(p) })}`;

  return (
    <>
      <div className={s.pageHeader}>
        <div>
          <h1 className={s.pageTitle}>Clientes</h1>
          <p className={s.pageSubtitle}>{result.total} cliente(s). Se crean automáticamente al reservar desde la web.</p>
        </div>
        <CustomerEditor />
      </div>

      <form className={s.toolbar} action="/admin/customers">
        <label className={`${s.field} ${s.searchField}`}>
          <span className={s.label}>Buscar</span>
          <input className={s.input} name="q" defaultValue={q} placeholder="Nombre, correo, teléfono o dirección" />
        </label>
        <label className={s.field}>
          <span className={s.label}>Ordenar por</span>
          <select className={s.select} name="sort" defaultValue={sort}>
            <option value="recent">Más recientes</option>
            <option value="name">Nombre</option>
            <option value="visits">Más citas</option>
            <option value="spent">Mayor gasto</option>
          </select>
        </label>
        <button type="submit" className={`${s.btn} ${s.btnSecondary}`}>Aplicar</button>
        {q && <Link href="/admin/customers" className={`${s.btn} ${s.btnSecondary}`}>Limpiar</Link>}
      </form>

      <div className={s.tableWrap}>
        <table className={s.table}>
          <thead>
            <tr><th>Cliente</th><th>Contacto</th><th className={s.num}>Citas</th><th className={s.num}>Gastado</th><th>Última</th><th>Próxima</th></tr>
          </thead>
          <tbody>
            {result.rows.length === 0 && <tr><td colSpan={6} className={s.empty}>{q ? 'Sin resultados.' : 'Aún no hay clientes.'}</td></tr>}
            {result.rows.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link className={s.rowLink} href={`/admin/customers/${c.id}`}>{c.first_name} {c.last_name}</Link>
                  <div className={s.cellMuted}>Desde {formatDate(c.created_at)}</div>
                </td>
                <td>
                  <div>{c.email}</div>
                  <div className={s.cellMuted}>{c.phone || '—'}</div>
                </td>
                <td className={s.num}>{c.appointments_count}</td>
                <td className={s.num}>{money(c.total_spent)}</td>
                <td>{c.last_appointment ? formatDate(c.last_appointment) : '—'}</td>
                <td>{c.next_appointment ? formatDate(c.next_appointment) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className={s.pagination}>
          <span>Página {result.page} de {pages}</span>
          <div className={s.headerActions}>
            {result.page > 1 && <Link className={`${s.btn} ${s.btnSecondary} ${s.btnSm}`} href={href(result.page - 1)}>Anterior</Link>}
            {result.page < pages && <Link className={`${s.btn} ${s.btnSecondary} ${s.btnSm}`} href={href(result.page + 1)}>Siguiente</Link>}
          </div>
        </div>
      )}
    </>
  );
}
