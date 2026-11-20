'use client';

import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import s from '@/components/admin/admin.module.css';

export default function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo iniciar sesión.');
      window.location.href = next;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión.');
      setLoading(false);
    }
  }

  return (
    <form className={s.form} onSubmit={submit}>
      {error && (
        <div className={`${s.alert} ${s.alertError}`} role="alert">
          <AlertTriangle size={16} /> {error}
        </div>
      )}
      <label className={s.field}>
        <span className={s.label}>Correo electrónico</span>
        <input className={s.input} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className={s.field}>
        <span className={s.label}>Contraseña</span>
        <input className={s.input} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      <button className={`${s.btn} ${s.btnPrimary}`} type="submit" disabled={loading} style={{ marginTop: 6, padding: '12px 16px' }}>
        {loading ? 'Ingresando…' : 'Ingresar'}
      </button>
    </form>
  );
}
