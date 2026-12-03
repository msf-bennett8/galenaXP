Phase-by-Phase Plan to 100%
Phase 0 — Foundation Config (Next, ~1 session)
Fill the empty root config files so the monorepo actually runs.

package.json — root scripts (dev, build, lint, test, db:*), packageManager pin.

pnpm-workspace.yaml — apps/*, packages/*.

turbo.json — pipeline with db:generate before dev/build (per Prisma + Turborepo best practice).

.npmrc, .nvmrc, .gitignore, .prettierrc, .prettierignore, .eslintrc.js.

.env.example at root — all required vars documented.

packages/config/* — typescript/base.json, nestjs.json, nextjs.json, eslint/index.js, tailwind/index.js.

Exit criterion: pnpm install runs clean; pnpm turbo run lint passes on empty workspace.

Phase 1 — Database & Shared Contracts (~2 sessions)
Lock the data model and cross-boundary types before any feature code.

packages/database/prisma/schema.prisma — all entities from Part Five of spec: Station, Session, Booking, Payment, ShiftReport, Checklist, Equipment, Issue, Player, Match, Tournament, Note, Message, Thread, HandoffNote, PricingPreset. Every table includes tenantId String @default("galena-xp-pilot"), createdAt, updatedAt, deletedAt. Enable Prisma directUrl for Neon migrations.

packages/database/src/client.ts — singleton Prisma client.

packages/database/src/tenant.ts — tenant-scoped query helper (future RLS hook).

packages/database/prisma/seed.ts — seed pricing presets (KSh 40 / 12 min EA FC, KSh 200 / 60 min GTA, 5-for-1 promo), legal doc references, default equipment list.

packages/shared/src/schemas.ts — Zod schemas for all ports: session, payment, booking, reconciliation.

packages/shared/src/types.ts, constants.ts, pricing.ts, uuid.ts — UUID v7 generator + HMAC signing helper for booking tickets.

First migration: pnpm --filter @galena-xp/database db:migrate.

Exit criterion: Neon DB provisioned, migrations applied, seed runs, db:generate produces client, shared Zod schemas compile.

Phase 2 — API Core & Hexagonal Ports (~3 sessions)
Stand up NestJS + Fastify with port/adapter discipline.

apps/api/src/main.ts — Fastify bootstrap, graceful SIGTERM shutdown, OpenTelemetry init.

apps/api/src/app.module.ts — wire modules, config, health.

apps/api/src/config/* — app.config.ts, database.config.ts, redis.config.ts, mpesa.config.ts, clerk.config.ts (Zod-validated env).

apps/api/src/shared/ports/ — define PaymentPort, EmailSenderPort, StoragePort, EventBusPort interfaces first (interfaces before implementations).

apps/api/src/shared/adapters/ — mpesa.adapter.ts (Daraja STK Push + C2B callback + stk_query round-trip verification), s3.adapter.ts (MinIO/S3), resend.adapter.ts.

apps/api/src/shared/events/event-bus.ts — typed EventEmitter2 wrapper.

apps/api/src/modules/health/ — /health/live, /health/ready controllers (Render + K8s probe ready).

Global guards: tenant guard, JWT guard (admin), Clerk guard (players), PIN guard (attendant), idempotency interceptor, PII redaction interceptor, rate limiter (Upstash-backed).

Exit criterion: API boots on Render, /health/live returns 200, ports compile, no business module yet.

Phase 3 — Business Modules: Ops Core (~4 sessions)
The modules that make the lounge actually run.

iam — roles (Player/Attendant/Admin/Superadmin), Clerk webhook sync, PIN sessions.

players — profile, username search, Instagram handle, match history, leaderboard.

bookings — UUID v7 + HMAC ticket generation, manual UUID verification endpoint, no-show flagging.

sessions — start/end, timer, buzz event via SSE, payment-method tagging, extension.

payments — M-Pesa STK Push initiate + callback handler (idempotency key), Cash entry, Split entry. Idempotency keys mandatory on all callbacks.

reconciliation — shift report CRUD, expected vs actual comparison, variance flagging, "ghost session" detection.

equipment — equipment registry, hours-played tracking, maintenance alerts (threshold-based), issue log with photo upload.

notifications — SSE endpoint for session/inventory push; WebSocket gateway for chat/online status (Redis adapter on Upstash).

Exit criterion: All modules have controllers + services + port adapters; tRPC router exposed; REST/OpenAPI 3.1 spec generated for external surfaces.

Phase 4 — Business Modules: Growth & Community (~3 sessions)
Player-facing features.

tournaments — bracket manager, entry fee tracking, queue manager for Station 1/2, results logging, disputes within 24h.

messaging — private threads (TLS + DB field encryption in Phase 1), public group chat (admin pin/edit/delete), real-time delivery via WebSocket, Helpdesk ticket flow, public status page.

notes — role-scoped notes (superadmin-private, superadmin-public, admin-private, admin-public), tags, search via Meilisearch.

handoff — shift handoff notes (#ps-base-ops).

discovery — Product Discovery Notes (#dogfooding-insights) that sync to GalenaHub Idea Lab (stub endpoint for now).

Exit criterion: Players can register, book, chat, see leaderboard, raise tickets; attendants can log handoff notes; admin can post offers.

Phase 5 — Web App: Shell, Theme, NFoT (~3 sessions)
Next.js 15 shell with Galena Theme System v2 wired in.

apps/web/app/layout.tsx — NFoT blocking script (localStorage → data-theme, lang, dir, --root-font-size, .dark/.reduce-motion/.high-contrast before hydration).

apps/web/lib/tenant.config.ts — default theme galena-terminal, default locale en, fontScale base.

apps/web/app/providers.tsx — Clerk provider, tRPC client, ThemeProvider, PreferencesStore hydration.

apps/web/stores/preferencesStore.ts — Zustand persisted store (theme, fontScale, language, reduceMotion, highContrast) with backend sync stub.

apps/web/components/layout.tsx — TenantLayout shell (max-w-[1920px], min-h-dvh, safe-area insets, skip-to-content, ARIA live regions).

apps/web/components/navbar.tsx — Theme/font/language toggles + settings panel.

apps/web/app/globals.css — Tailwind base + Galena dual-variable CSS (legacy hex + Shadcn HSL).

apps/web/tailwind.config.ts — breakpoints, fluid typography, container queries, RTL logical properties.

apps/web/app/manifest.ts — PWA manifest.

Exit criterion: Shell renders on all 9 breakpoints, theme switches without flash, RTL works for ar, Lighthouse a11y ≥ 95.

Phase 6 — Web App: Screens (~5 sessions)
All functional screens from Part Four.

(pos)/ledger — Pilot Ledger: Station 1 + Station 2 cards, +1 Match / +1 Hour buttons, payment badges, today's totals split by method, reconciliation card.

(pos)/bookings — Booking verification (manual UUID entry Phase 1), payment-record button, session start/stop with timer + buzz.

(pos)/checklists — Opening/Closing checklists, persistence, cold-storage indicator.

(pos)/issues — Quick-report buttons + photo upload + escalation.

(dashboard)/equipment — Hours played, maintenance alerts, KPLC token alert.

(dashboard)/tournaments — Bracket view, queue, results entry.

(dashboard)/notes — Role-scoped notes editor with public/private toggle.

(dashboard)/handoff — Shift handoff feed.

(player)/profile, (player)/matches, (player)/book, (player)/leaderboard, (player)/offers, (player)/status — player-facing screens.

(auth)/sign-in, (auth)/sign-up — Clerk flows.

(dashboard)/case-study — GalenaHub Case Study #1 widget (role-gated: superadmin/investor/co-founder).

Exit criterion: Every screen from spec exists, responsive across all breakpoints, WCAG 2.2 AA with 44×44 target size, focus-visible rings everywhere.

Phase 7 — Offline-First PWA (~3 sessions)
The hardest part, done properly.

apps/web/service-worker/index.ts — Workbox: CacheFirst for static, NetworkFirst for APIs, StaleWhileRevalidate for avatars; BackgroundSyncPlugin queues mutations with Idempotency-Key (UUID v7).

Dexie.js local DB mirroring: sessions, payments, shift reports, checklists.

Conflict resolution: server wins on reconciliation, client wins on session logging until shift close.

SSE reconnect with Last-Event-ID; WebSocket fallback to polling on flaky networks.

Install prompt + offline indicator banner.

Cold start mitigation: external uptime ping to Render health endpoint (UptimeRobot free tier).

Exit criterion: Full shift can be run with network disabled; reconnect syncs without duplicates; duplicate mutation is rejected server-side via idempotency key.

Phase 8 — Search, Analytics, Observability (~2 sessions)
Meilisearch: event-driven incremental indexing for players, sessions, notes (via EventBusPort).

OpenTelemetry: traces/metrics with tenantId + requestId correlation.

Sentry: DSN wired, source maps, PII redaction before send.

PostHog: anonymized events, feature flags for Phase 2 features.

Structured logging with PII redaction.

Exit criterion: Trace visible end-to-end for a booking; Sentry captures a forced error with no PII; PostHog shows session funnel.

Phase 9 — Tests (~2 sessions)
tests/unit — pricing engine, UUID v7 + HMAC, reconciliation math.

tests/integration — payment callback idempotency, shift reconciliation variance, offline sync dedup.

tests/e2e — booking → verification → session → payment → reconciliation happy path; no-show flow; M-Pesa callback simulation.

CI: .github/workflows/ci.yml runs lint + typecheck + tests on PR.

Exit criterion: All three tiers green on CI; E2E runs against ephemeral Neon branch.

Phase 10 — Security & Compliance Hardening (~2 sessions)
CSP headers (allow Sentry/PostHog domains in connect-src, block everything else).

Rate limiting per tenant + per IP (Upstash-backed).

Request body size ceilings + per-route upload limits.

HMAC key rotation plan for booking tickets (documented in docs/runbooks/).

Secrets audit: no secret in git, .env.example only.

Kenya DPA checklist: consent flows, data subject request endpoint, retention job (BullMQ scheduled).

docs/architecture/security.md completed.

Exit criterion: External security review checklist passes; penetration-test notes documented.

Phase 11 — Deploy Prep (Sub-phase 12.1) (~1 session)
apps/web/vercel.json — CSP, headers, redirects.

apps/api/render.yaml — service, health check, env groups.

.env.example updates across all apps.

docs/deployment/runbook.md, environment.md, vercel.md, render.md, neon.md.

Exit criterion: Dry-run deploy to staging passes health check.

Phase 12 — Deploy Web (Sub-phase 12.2) (~1 session)
Vercel project, domain, env vars.

CSP verified in production.

Sentry DSN + PostHog key wired.

PostHog CSP fix if needed.

Phase 13 — Deploy API (Sub-phase 12.3) (~1 session)
Render service, Neon DATABASE_URL + DIRECT_URL, Upstash URL/token.

Run migrations + seed legal docs.

Verify /health/live + /health/ready.

Wire CSP connect-src in web to API domain.

Phase 14 — Cloudflare DNS + Smoke (Sub-phase 12.4) (~1 session)
DNS records (A/CNAME), SSL strict.

WAF rules (basic OWASP).

End-to-end smoke from public network: book → verify → play → reconcile.

Phase 15 — First Live Shift (~1 session, real-world)
Founder runs an actual shift using the system.

Log every friction point into #dogfooding-insights.

Tag first GalenaHub Idea Lab tickets.

Exit criterion: Shift reconciliation passes with zero manual workarounds.

Phase 16 — Case Study #1 Widget + GalenaHub Integration (~1 session)
Anonymized metrics endpoint feeding GalenaHub Case Study widget.

Role-gated visibility (superadmin/investor/co-founder).

Lounge-in-a-Box Playbook mock content in GalenaHub docs.

Phase 17 — Stabilization & Handoff (~1 session)
Bug fixes from live shift.

CHANGELOG.md v1.0 entry.

All runbooks completed (incident-response.md, backup-restore.md, mpesa-reconciliation.md).

Migration readiness doc for Galena main SaaS (Phase 5 of roadmap).

Exit criterion: Founder can operate lounge solo, and a second attendant can be onboarded from docs alone.

Summary Table
Phase	Scope	Sessions	Cumulative
0	Foundation config	1	1
1	DB + shared contracts	2	3
2	API core + ports	3	6
3	Ops core modules	4	10
4	Growth/community modules	3	13
5	Web shell + theme + NFoT	3	16
6	Web screens	5	21
7	Offline-first PWA	3	24
8	Search/analytics/observability	2	26
9	Tests + CI	2	28
10	Security hardening	2	30
11	Deploy prep	1	31
12	Deploy web	1	32
13	Deploy API	1	33
14	DNS + smoke	1	34
15	First live shift	1	35
16	Case Study widget	1	36
17	Stabilization	1	37
~37 working sessions to full completion, with a shippable staging state at Phase 14 and real-world validation at Phase 15.