'use client';

import { AlertTriangle, RotateCcw } from 'lucide-react';
import s from '@/components/admin/admin.module.css';

export default function PanelError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className={s.card} style={{ maxWidth: 640 }}>
      <div className={`${s.alert} ${s.alertError}`} style={{ marginBottom: 14 }}>
        <AlertTriangle size={18} />
        <span>No se pudo cargar esta sección. Lo más común es que la base de datos no esté disponible o que falte ejecutar <code>npm run db:setup</code>.</span>
      </div>
      {error.digest && <p className={s.hint}>Código de error: <span className={s.mono}>{error.digest}</span></p>}
      <button type="button" className={`${s.btn} ${s.btnPrimary}`} style={{ marginTop: 12 }} onClick={reset}>
        <RotateCcw size={15} /> Reintentar
      </button>
    </div>
  );
}
