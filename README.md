# Galena XP

> PlayStation Gaming Lounge Management — Case Study #1 of Galena

## What is Galena XP

Galena XP is a standalone, offline-first web application for managing a PlayStation gaming lounge. It is built as a **tenant of Galena** — strictly following Galena's styling system, architectural conventions, and stack discipline — while remaining independently deployable until the lounge operation is mature enough to be migrated into the Galena main SaaS.

**Positioning**: Live proof-of-work for investors, developers, and future SME clients. Every friction point encountered in the lounge becomes a feature ticket in GalenaHub Idea Lab, feeding directly into Galena's main POS module design.

## Strategic Purpose

1. **Live Control Room** — Daily operation of a 2-console lounge: sessions, payments, reconciliation, maintenance, tournaments, player relationships.
2. **Investor/Developer Proof** — "This is the exact operating system running our live retail gaming lounge today — and this is how the full Galena ERP/POS scales to 19+ modules."
3. **GalenaHub Case Study #1** — Anonymized live metrics (reconciliation accuracy, net margin, payback period) for co-investment narratives.
4. **Galena Feature Pipeline** — Product discovery notes directly inform main Galena POS design.

## Tech Stack (Approved)

| Layer | Choice |
|-------|--------|
| Monorepo | Turborepo + pnpm workspaces |
| Web | Next.js 15 App Router + React 19 + Tailwind + Shadcn/ui |
| PWA | Workbox + IndexedDB (Dexie.js) + Background Sync |
| API | NestJS + Fastify (hexagonal ports/adapters) |
| Internal API | tRPC + Zod schemas |
| External API | REST / OpenAPI 3.1 |
| Database | PostgreSQL via **Neon** (approved free tier, pooled connection) |
| ORM | Prisma (with `directUrl` for migrations) |
| Cache/Queue | **Upstash Redis** (approved free tier) + BullMQ |
| Real-time | SSE (inventory/session) + WebSocket w/ Redis adapter (chat) |
| Auth | Clerk (players) + NestJS JWT (admin) + PIN (attendant) |
| Search | Meilisearch (event-driven incremental indexing) |
| Payments | M-Pesa Daraja API (STK Push + C2B) + Cash |
| Storage | MinIO / S3 (receipts, maintenance photos) |
| Observability | OpenTelemetry + Sentry + PostHog |
| API Hosting | **Render** (approved) |
| Web Hosting | **Vercel** (approved) |
| DNS/CDN/WAF | Cloudflare |

## Offline-First Architecture (Hard Requirement)

All core operations — session logging, payment recording, shift reconciliation — **must function without network**. The PWA uses:
- Workbox `BackgroundSyncPlugin` to queue mutations with `Idempotency-Key` (UUID v7)
- Dexie.js for local IndexedDB persistence
- SSE for live sync when online; conflict resolution on reconnect

## Multi-Tenant Reserved

Every database table includes `tenantId String @default("galena-xp-pilot")`. This enables future migration into Galena main SaaS without schema rewrites.

## Styling — Galena Theme System v2

All components **must** integrate with `@galena/tenant-shared`:
- `useTheme()` — dual hex/HSL variables, 10 curated themes + system
- `usePreferencesStore` — Zustand persisted preferences (theme, fontScale, language, reduceMotion, highContrast)
- `TenantLayout` — responsive shell (max-w-[1920px], safe-area insets, skip-to-content)
- NFoT blocking script in `layout.tsx` — reads localStorage before React hydration

**Default theme**: `galena-terminal`  
**Responsive**: Tailwind breakpoints + container queries + fluid typography  
**Accessibility**: WCAG 2.2 AA + 44×44px target size (exceeds AA)

## Project Structure
galenaXP/
├── apps/
│ ├── web/ # Next.js 15 + PWA
│ └── api/ # NestJS + Fastify (hexagonal)
├── packages/
│ ├── database/ # Prisma schema + client
│ ├── ui/ # Shared components
│ ├── shared/ # Zod schemas, types, constants
│ └── config/ # ESLint, TypeScript, Tailwind configs
├── docs/
│ ├── architecture/
│ ├── deployment/
│ ├── legal/
│ └── runbooks/
├── infra/ # Docker, K8s (future), Terraform
├── scripts/ # DB, deploy automation
└── tests/ # e2e, integration, unit

text

## Getting Started

```bash
# Prerequisites: Node 20+, pnpm 9+
pnpm install

# Database
cp packages/database/.env.example packages/database/.env
# Add Neon DATABASE_URL + DIRECT_URL

# Generate Prisma client
pnpm --filter @galena-xp/database db:generate

# Run migrations
pnpm --filter @galena-xp/database db:migrate

# Development (all apps)
pnpm dev

# Individual apps
pnpm --filter web dev
pnpm --filter api dev
Environment Variables
See .env.example at root and per-app. Required for local development:

DATABASE_URL (Neon pooled endpoint)

DIRECT_URL (Neon direct endpoint, for migrations)

UPSTASH_REDIS_URL + UPSTASH_REDIS_TOKEN

CLERK_SECRET_KEY + NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY

JWT_SECRET (admin auth)

MPESA_CONSUMER_KEY + MPESA_CONSUMER_SECRET + MPESA_PASSKEY + MPESA_SH
ORTCODE

SENTRY_DSN
 + 
NEXT_PUBLIC_POSTHOG_KEY

Phase 12 Deployment Checklist
Sub-phase    Status
12.1 Deploy prep (vercel.json, render.yaml, .env.example, health checks)    ☐
12.2 Deploy Web (Vercel, domain, CSP, Sentry/PostHog)    ☐
12.3 Deploy API (Render, migrations, seed, CSP connect-src)    ☐
12.4 Cloudflare DNS + SSL + smoke test    ☐
Legal
Terms of Service

Privacy Policy

Refund Policy

License
Proprietary — Galena / Studio.dev. All rights reserved.

Contact
Superadmin: Roy (Studio.dev)
Repository: Private — GalenaHub
