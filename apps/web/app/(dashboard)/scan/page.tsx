'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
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
  Users,
  Trophy,
  MapPin,
  BookOpen,
  UserPlus,
  Receipt,
} from 'lucide-react';
import { TenantLayout, TenantNavbar, Footer, Button } from '@galena-xp/ui';
import { OnlineIndicator } from '@/components/OnlineIndicator';
import { PageShell } from '@/components/marketing/PageShell';
import { SectionCard } from '@/components/marketing/SectionCard';
import { JsonLd } from '@/components/marketing/JsonLd';
import { parseQrPayload, qrRouteToHref } from '@/lib/qr';
import { useCurrentUser } from '@/lib/hooks/useCurrentUser';

const LEFT_NAV = [
  { id: 'scan', label: 'Scan a QR' },
  { id: 'what', label: 'What can I scan?' },
  { id: 'how', label: 'How it works' },
];

const SUPPORTED = [
  { icon: Users, title: 'Team join', note: 'Open a team and request to join' },
  { icon: Trophy, title: 'Tournament register', note: 'Open the registration page for a tournament' },
  { icon: MapPin, title: 'Station', note: 'Open organize-match with the station preselected' },
  { icon: BookOpen, title: 'Training', note: 'Open request-training' },
  { icon: UserPlus, title: 'Account', note: 'Open accounts / create an account' },
  { icon: Receipt, title: 'Booking ticket (staff)', note: 'Verify a booking at the counter' },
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

  const handlePayload = useCallback(
    (text: string) => {
      const parsed = parseQrPayload(text);
      if (!parsed) {
        setLastResult('QR decoded but not a recognised Galena XP code.');
        setError('This QR is not a Galena XP code.');
        return;
      }
      const route = qrRouteToHref(parsed, isStaff);
      if (!route.ok) {
        setLastResult(route.reason);
        setError(route.reason);
        return;
      }
      setLastResult(route.label);
      setError(null);
      router.push(route.href);
    },
    [isStaff, router],
  );

  useEffect(() => {
    if (!scanning) return;
    let stream: MediaStream | null = null;
    let cancelled = false;
    let controls: { stop: () => void } | null = null;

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
        controls = await reader.decodeFromVideoDevice(
          undefined,
          videoRef.current!,
          (result) => {
            if (cancelled) return;
            if (result) {
              handlePayload(result.getText());
              controls?.stop();
              setScanning(false);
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
      controls?.stop();
    };
  }, [scanning, handlePayload]);

  const handleFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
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
    },
    [handlePayload],
  );

  if (!userLoading && !user) {
    return (
      <TenantLayout banner={<OnlineIndicator />} navbar={<TenantNavbar />} footer={<Footer />} dense>
        <PageShell
          crumbs={[{ label: 'Home', href: '/' }, { label: 'Scan QR Code' }]}
          eyebrow="Player Actions"
          title="Scan QR Code"
          description="Scan a Galena XP QR code — team, tournament, station, training or account — and jump straight to the right page."
          ctaTitle="Sign in to scan"
          ctaBody="Scanning is available to signed-in players and staff."
          ctaHref="/accounts"
          ctaLabel="Accounts"
        >
          <SectionCard
            id="sign-in"
            eyebrow="Sign in"
            title="Scan a QR code"
            icon={<QrCode className="h-5 w-5" aria-hidden />}
          >
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
              <p className="text-fluid-sm text-muted-foreground">
                Sign in to use the scanner.
              </p>
              <Link
                href="/login"
                className="ms-auto inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 text-fluid-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Sign in
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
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
            'Scan a Galena XP QR code — team, tournament, station, training or account — and jump straight to the right page.',
          isPartOf: { '@type': 'WebSite', name: 'Galena XP', url: '/' },
        }}
      />
      <PageShell
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Scan QR Code' }]}
        eyebrow="Player Actions"
        title="Scan QR Code"
        description="Scan a Galena XP QR code — team, tournament, station, training or account — and jump straight to the right page."
        leftHeading="On this page"
        leftItems={LEFT_NAV}
        rightSlot={
          <div className="rounded-xl border border-border/60 bg-card/40 p-4">
            <h2 className="flex items-center gap-2 text-fluid-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-primary" aria-hidden />
              What can I scan?
            </h2>
            <ul className="mt-2 space-y-1.5 text-fluid-xs text-muted-foreground">
              {SUPPORTED.map((s) => (
                <li key={s.title}>
                  • <strong className="text-foreground">{s.title}</strong> — {s.note}
                </li>
              ))}
            </ul>
          </div>
        }
        ctaTitle="Manual entry?"
        ctaBody="If the camera will not focus, use the upload option. Staff can enter a booking UUID manually on the Bookings page."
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
          title="Point your camera at a Galena XP QR code"
          icon={<QrCode className="h-5 w-5" aria-hidden />}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-border/60 bg-background/50 p-5">
              <h3 className="flex items-center gap-2 text-fluid-base font-semibold text-foreground">
                <Camera className="h-4 w-4 text-primary" aria-hidden />
                Camera
              </h3>
              <div className="mt-3 aspect-video w-full overflow-hidden rounded-lg bg-black">
                <video ref={videoRef} className="h-full w-full object-cover" playsInline muted />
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
                If the camera is unavailable, upload a screenshot or photo of the QR code.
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
          id="what"
          eyebrow="What can I scan?"
          title="Every supported QR code"
          icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
        >
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SUPPORTED.map((s) => (
              <li
                key={s.title}
                className="rounded-xl border border-border/60 bg-background/50 p-5"
              >
                <s.icon className="h-5 w-5 text-primary" aria-hidden />
                <h3 className="mt-3 text-fluid-base font-semibold text-foreground">{s.title}</h3>
                <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">{s.note}</p>
              </li>
            ))}
          </ul>
        </SectionCard>

        <SectionCard
          id="how"
          eyebrow="How it works"
          title="Scan → route"
          icon={<Info className="h-5 w-5" aria-hidden />}
        >
          <ol className="space-y-4">
            {[
              {
                n: 1,
                title: 'Scan or upload',
                body: 'Point the camera at a Galena XP QR code (or upload an image).',
              },
              {
                n: 2,
                title: 'The scanner recognises the kind',
                body: 'Each QR encodes the action — team join, tournament register, station, training, account, or a booking ticket.',
              },
              {
                n: 3,
                title: 'You land on the right page',
                body: 'The scanner opens the destination prefilled. Booking-ticket QR codes are staff-only — players should show the ticket at the counter.',
              },
            ].map((step) => (
              <li
                key={step.n}
                className="flex gap-4 rounded-xl border border-border/60 bg-background/50 p-5"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-fluid-sm font-bold text-primary">
                  {step.n}
                </span>
                <div className="min-w-0">
                  <h3 className="text-fluid-base font-semibold text-foreground">{step.title}</h3>
                  <p className="mt-1 text-fluid-sm leading-relaxed text-muted-foreground">
                    {step.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </SectionCard>
      </PageShell>
    </TenantLayout>
  );
}
