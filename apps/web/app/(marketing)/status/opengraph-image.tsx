import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Lounge status & known issues · Galena XP';

export default async function OG() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 80px',
          background: '#0b0f17',
          color: '#f5f5f5',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span style={{ display: 'inline-block', width: 12, height: 12, borderRadius: 999, background: '#22d3ee' }} />
          <span style={{ fontSize: 18, letterSpacing: 6, textTransform: 'uppercase', color: '#22d3ee', fontWeight: 600 }}>
            Operations · Status
          </span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.1, letterSpacing: -1, maxWidth: 1050 }}>
            Lounge status & known issues
          </div>
          <div style={{ fontSize: 24, color: '#a3a3a3', maxWidth: 900 }}>
            Galena XP — the live control room for a real PlayStation lounge in Nairobi.
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 0 }}>
          <span style={{ fontSize: 44, fontWeight: 600, color: '#f5f5f5' }}>galena</span>
          <span style={{ fontSize: 44, fontWeight: 700, color: '#22d3ee' }}>XP</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
