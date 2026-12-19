'use client';

import { useEffect, useState } from 'react';
import { QrCode } from 'lucide-react';
import { encodeQrPayload, type QrPayload } from '@/lib/qr';

interface QrDisplayProps {
  payload: QrPayload;
  /** Caption under the QR (e.g. "Scan to join this team"). */
  caption?: string;
  /** Size in pixels (default 192). */
  size?: number;
}

/**
 * Renders a QR code for a QrPayload. Uses the `qrcode` package lazily so the
 * main bundle stays small. Works on both desktop and mobile.
 */
export function QrDisplay({ payload, caption, size = 192 }: QrDisplayProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const QR = await import('qrcode');
        const url = await QR.toDataURL(encodeQrPayload(payload), {
          width: size,
          margin: 1,
        });
        if (!cancelled) setDataUrl(url);
      } catch {
        if (!cancelled) setError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [payload, size]);

  if (error) {
    return (
      <div className="flex flex-col items-center gap-2 text-fluid-xs text-muted-foreground">
        <div className="flex h-40 w-40 items-center justify-center rounded-lg border border-dashed border-border">
          <QrCode className="h-8 w-8" aria-hidden />
        </div>
        <span>QR unavailable</span>
      </div>
    );
  }

  if (!dataUrl) {
    return (
      <div
        className="rounded-lg bg-background/60"
        style={{ width: size, height: size }}
        aria-hidden
      />
    );
  }

  return (
    <div className="flex flex-col items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={dataUrl}
        alt={caption ?? 'QR code'}
        width={size}
        height={size}
        className="rounded-lg bg-white p-2"
      />
      {caption && (
        <p className="text-center text-fluid-xs text-muted-foreground">{caption}</p>
      )}
    </div>
  );
}
