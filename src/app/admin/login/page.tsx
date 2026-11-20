import type { Metadata } from 'next';
import LoginForm from './LoginForm';
import s from '@/components/admin/admin.module.css';

export const metadata: Metadata = { title: 'Iniciar sesión' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const safeNext = typeof next === 'string' && next.startsWith('/admin') && !next.startsWith('//') ? next : '/admin';
  return (
    <main className={s.loginPage}>
      <div className={s.loginCard}>
        <div className={s.loginBrand}>Esmerald<span>Apex</span></div>
        <p className={s.loginSub}>Panel de administración</p>
        <LoginForm next={safeNext} />
      </div>
    </main>
  );
}
