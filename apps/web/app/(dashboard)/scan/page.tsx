'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  QrCode,
  Camera,
  Upload,
  ArrowRight,
  ShieldCheck,
  Info,
  AlertTriangle,
} from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Button, Badge } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { JsonLd } from '@/components/marketing/JsonLd';
import { parseBookingQr, bookingVerifyHref } from '@/lib/qr';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';

const LEFT_NAV = [
  { id: 'scan', label: 'Scan a QR' },
  { id: 'how', label: 'How it works' },
  { id: 'faq', label: 'FAQ' },
];

export default function ScanPage() {
  const { user, status } = useCurrentUser();
  const userLoading = status === 'loading';
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<string | null>(null);

  const isStaff =
    !!user && (user.role === 'attendant' || user.role === 'admin' || user.role === 'superadmin');

  useEffect(() => {
    if (!scanning) return;
    let stream: MediaStream | null = null;
    let cancelled = false;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const { BrowserQRCodeReader } = await import('@zxing/browser');
        const reader = new BrowserQRCodeReader();
        const controls = await reader.decodeFromVideoDevice(
          undefined,
          videoRef.current!,
          (result, err) => {
            if (cancelled) return;
            if (result) {
              handlePayload(result.getText());
              controls.stop();
              setScanning(false);
            } else if (err && err.name !== 'NotFoundException') {
              /* ignore — decode retries every frame */
            }
          },
        );
      } catch {
        setError('Camera unavailable — try the upload option below.');
        setScanning(false);
      }
    })();

    return () => {
      cancelled = true;
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [scanning]);

  function handlePayload(text: string) {
    const parsed = parseBookingQr(text);
    if (!parsed) {
      setLastResult('QR decoded but not a booking ticket.');
      setError('This QR is not a booking ticket.');
      return;
    }
    setLastResult(`Booking ${parsed.uuid.slice(0, 8)}… → verifying`);
    router.push(bookingVerifyHref(parsed.uuid, parsed.sig));
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const { BrowserQRCodeReader } = await import('@zxing/browser');
      const reader = new BrowserQRCodeReader();
      const url = URL.createObjectURL(file);
      const result = await reader.decodeFromImageUrl(url);
      URL.revokeObjectURL(url);
      handlePayload(result.getText());
    } catch {
      setError('Could not read a QR code from that image.');
    }
  }

  if (!userLoading && !isStaff) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <PageShell
          crumbs={[{ label: 'Home', href: '/' }, { label: 'Scan QR Code' }]}
          eyebrow="Player Actions"
          title="Scan QR Code"
          description="Staff-only QR scanner — scan a player's booking ticket to prefill the booking verification form."
          ctaTitle="Staff only"
          ctaBody="Only attendants, admins and superadmins can use the scanner. Players verify their booking at the counter."
          ctaHref="/accounts"
          ctaLabel="Accounts"
        >
          <SectionCard
            id="sign-in"
            eyebrow="Restricted"
            title="Staff only"
            icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
          >
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-6 text-center text-fluid-sm text-destructive">
              You do not have access to the scanner.
            </div>
          </SectionCard>
        </PageShell>
      </TenantLayout>
    );
  }

  return (
    <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: 'Galena XP — Scan QR Code',
          description:
            "Staff-only QR scanner — scan a player's booking ticket to prefill the booking verification form.",
          isPartOf: { '@type': 'WebSite', name: 'Galena XP', url: '/' },
        }}
      />
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Scan QR Code' }]}
        eyebrow="Player Actions"
        title="Scan QR Code"
        description="Staff-only QR scanner — scan a player's booking ticket to prefill the booking verification form."
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-primary" aria-hidden />
              Ticket → verify → start
            </h2>
            <p className="mt-1 text-fluid-xs leading-relaxed text-muted-foreground">
              The QR encodes the booking&apos;s UUID and HMAC signature. After scanning you land on{' '}
              <Link href="/bookings" className="text-primary hover:underline">/bookings</Link> with the
              form prefilled — verify and start the session.
            </p>
          </div>
        }
        ctaTitle="Manual entry?"
        ctaBody="If the camera will not focus, use the file-upload option or enter the UUID manually on the Bookings page."
        ctaHref="/bookings"
        ctaLabel="Open Bookings"
      >
        {error && (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-fluid-sm text-destructive">
            <AlertTriangle className="me-2 inline h-4 w-4" aria-hidden />
            {error}
          </div>
        )}

        <SectionCard
          id="scan"
          eyebrow="Scan a QR"
          title="Scan a booking ticket"
          icon={<QrCode className="h-5 w-5" aria-hidden />}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="flex items-center gap-2 text-fluid-base font-semibold text-foreground">
                <Camera className="h-4 w-4 text-primary" aria-hidden />
                Camera
              </h3>
              <div className="mt-3 aspect-video w-full overflow-hidden rounded-lg bg-black">
                <video
                  ref={videoRef}
                  className="h-full w-full object-cover"
                  playsInline
                  muted
                />
              </div>
              <div className="mt-3">
                {scanning ? (
                  <Button variant="outline" size="lg" onClick={() => setScanning(false)}>
                    Stop camera
                  </Button>
                ) : (
                  <Button variant="primary" size="lg" onClick={() => setScanning(true)}>
                    <Camera className="h-4 w-4" aria-hidden />
                    Start camera
                  </Button>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="flex items-center gap-2 text-fluid-base font-semibold text-foreground">
                <Upload className="h-4 w-4 text-primary" aria-hidden />
                Upload an image
              </h3>
              <p className="mt-2 text-fluid-sm leading-relaxed text-muted-foreground">
                If the camera is unavailable, upload a screenshot or photo of the player&apos;s QR
                code.
              </p>
              <label className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-border px-4 text-fluid-sm font-medium text-foreground transition-colors hover:bg-secondary focus-within:ring-2 focus-within:ring-ring">
                <Upload className="h-4 w-4" aria-hidden />
                Choose an image
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => void handleFile(e)}
                />
              </label>
            </div>
          </div>
          {lastResult && (
            <div aria-live="polite" className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-4 text-fluid-sm text-muted-foreground">
              {lastResult}
            </div>
          )}
        </SectionCard>

        <SectionCard
          id="how"
          eyebrow="How it works"
          title="Three steps after the scan"
          icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
        >
          <ol className="space-y-4">
            {[
              { n: 1, title: 'Scan or upload', body: 'Point the camera at the QR (or upload an image).' },
              { n: 2, title: 'Land on Bookings', body: 'The scanner opens /bookings with the UUID and signature prefilled.' },
              { n: 3, title: 'Verify & start', body: 'Verify the ticket, confirm payment and start the session.' },
            ].map((step) => (
              <li key={step.n} className="flex gap-4 rounded-xl border border-border/60 bg-background/50 p-5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-fluid-sm font-bold text-primary">
                  {step.n}
                </span>
                <div className="min-w-0">
                  <h3 className="text-fluid-base font-semibold text-foreground">{step.title}</h3>
                  <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </SectionCard>

        <SectionCard
          id="faq"
          eyebrow="FAQ"
          title="Troubleshooting"
        >
          <ul className="space-y-2 text-fluid-sm leading-relaxed text-muted-foreground">
            <li>• <strong className="text-foreground">Camera blocked?</strong> — check the browser permission; the upload option is a fallback.</li>
            <li>• <strong className="text-foreground">QR won&apos;t decode?</strong> — ask the player to brighten the screen or re-open the ticket. Manual UUID entry on Bookings always works.</li>
            <li>• <strong className="text-foreground">Wrong QR?</strong> — the scanner only accepts booking QR codes — anything else is rejected with an error.</li>
          </ul>
        </SectionCard>
      </PageShell>
    </TenantLayout>
  );
}
