import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { SITE_URL } from '@/lib/site';

export const OG_SIZE = { width: 1200, height: 630 };

async function asDataUrl(relPath: string, mime: string): Promise<string | null> {
  try {
    const buf = await readFile(join(process.cwd(), 'public', relPath));
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

/** Branded social-share card (Facebook, WhatsApp, LinkedIn, X, iMessage…). */
export async function renderOgImage({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle: string }) {
  // hero_bg_new.png is a JPEG despite its extension.
  const background = await asDataUrl('hero_bg_new.png', 'image/jpeg');

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: '#0A1428' }}>
        {background && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={background} alt="" width={1200} height={1200} style={{ position: 'absolute', top: -285, left: 0, width: 1200, height: 1200, objectFit: 'cover' }} />
        )}
        <div style={{ position: 'absolute', top: 0, left: 0, width: 1200, height: 630, display: 'flex', backgroundImage: 'linear-gradient(90deg, rgba(10,20,40,0.96) 0%, rgba(10,20,40,0.86) 58%, rgba(10,20,40,0.4) 100%)' }} />
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '64px 72px', width: '100%' }}>
          <div style={{ display: 'flex', fontSize: 40, fontWeight: 800, color: '#fff' }}>
            Esmerald<span style={{ color: '#10B981' }}>Apex</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 820 }}>
            <div style={{ display: 'flex', fontSize: 26, fontWeight: 600, color: '#10B981', textTransform: 'uppercase', letterSpacing: 3, marginBottom: 18 }}>{eyebrow}</div>
            <div style={{ display: 'flex', fontSize: 68, fontWeight: 800, color: '#fff', lineHeight: 1.08 }}>{title}</div>
            <div style={{ display: 'flex', fontSize: 30, color: '#CBD5E1', marginTop: 22, lineHeight: 1.35 }}>{subtitle}</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ display: 'flex', background: '#10B981', color: '#fff', fontSize: 26, fontWeight: 700, padding: '14px 30px', borderRadius: 50 }}>Book online in 60 seconds</div>
            <div style={{ display: 'flex', fontSize: 26, color: '#E5E7EB' }}>{SITE_URL.replace(/^https?:\/\//, '')}</div>
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE },
  );
}
