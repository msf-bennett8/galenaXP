Galena XP — Complete Product Specification Document
Document version: v1.0
Status: Pre-development specification, to be approved
Positioning: Standalone tenant application under Galena, Case Study #1
Core constraint: Do not alter the Galena main SaaS stack; do not slow down Galena main development; all exceptional stack choices must be approved before proceeding.

Part One: Product Definition and Strategic Positioning
1.1 What is Galena (parent system)
Galena is a vertically integrated, multi-tenant Business Operating System, built with Turborepo monorepo + pnpm workspaces, divided into three architectural layers: Platform layer (marketing site, admin dashboard, POS applications), Tenant Engine layer (19+ shared business modules), and TenantSkin layer (white-label Next.js storefronts). The backend is a NestJS modular monolith running on Fastify, following hexagonal ports/adapters discipline, with cross-module communication only through typed port interfaces. Internal APIs use tRPC, external surfaces and webhooks expose REST/OpenAPI 3.1, Zod provides shared runtime validation. Data persistence uses Prisma + PostgreSQL (via PgBouncer transaction pooling), ClickHouse handles analytics, Temporal orchestrates complex workflows, BullMQ handles background jobs, Meilisearch drives search, MinIO/S3 stores documents, OpenTelemetry + structured logging (with PII redaction) powers observability, Docker + K8s + Cloudflare constitute deployment infrastructure.

1.2 What is Galena XP
Galena XP is a PlayStation gaming lounge management product, positioned as "Galena's child tenant" but currently built as a standalone web app. It serves the actual retail gaming lounge operation of the founder (2 consoles + 2 displays + 2 computers + basic office/furniture/fridge/auxiliary equipment), proving Galena's capability to solve real frontier-market operational problems through live operations.

Core strategic purposes (in priority order):

Live control room: The founder uses it daily to manage the lounge's sessions, payments, reconciliation, maintenance, tournaments, and player relationships.

Investor/developer proof: Demonstrate "this is the operating system running our live retail gaming lounge today — and this is how the full Galena ERP/POS scales to 19+ modules."

GalenaHub Case Study #1: Display anonymized live metrics (reconciliation accuracy, net margin, payback period) within GalenaHub, supporting co-investment/co-founder recruitment narratives.

Galena main SaaS feature pipeline: Every friction point encountered in the lounge becomes a feature ticket in GalenaHub Idea Lab / Dev Notes, directly feeding into the main Galena POS module design.

1.3 Relationship Between Galena XP and Galena
Dimension	Galena (main SaaS)	Galena XP
Current form	Full multi-tenant SaaS in development	Standalone web app, single lounge deployment
Future direction	Continues to expand 19+ modules	Migrated/reconstructed as a first-class tenant/module in Galena
Stack constraint	Full Galena stack	Strictly follows Galena styling system and architectural conventions, exceptional stack points require approval
Data	Multi-tenant isolation	Currently single lounge, architecture reserves tenantId field
Branding	Galena	Galena XP (independent logo and name)
Delivery timeline	Long-term	Rapid deployment, supports offline-first PWA
Hard constraint: Galena XP must not alter the Galena main SaaS stack, must not delay Galena main development. All code style, folder structure, component naming, and theme integration must comply with Galena's unified specifications, ensuring future migration/merge requires no rewrites.

Part Two: Tech Stack
2.1 Overall Principles
Default to 100% following the Galena stack. Any deviation must be explicitly marked in section 2.4 "Exceptional Stack Points Requiring Approval" and must not be executed without your written approval.

Offline-first is a hard requirement. The lounge may experience network instability; core operations (session logging, payment recording, reconciliation) must function offline, syncing upon reconnection.

Single deployment for now, but reserved for multi-tenant. All data tables must include tenantId field (currently fixed value galena-xp-pilot), facilitating future integration into Galena main system.

2.2 Full Stack List (aligned with Galena)
Frontend (Galena XP Web + PWA)

Next.js 15 App Router + React 19

Tailwind CSS + Shadcn/ui

PWA: Workbox service worker + IndexedDB (via Dexie.js) offline queue 

State management: Zustand (aligned with Galena preferencesStore pattern)

Backend (aligned with Galena)

NestJS modular monolith + Fastify

tRPC (internal first-party) + REST/OpenAPI 3.1 (external/webhooks/public)

Zod shared schemas

Prisma ORM

Database: PostgreSQL (see exceptional point 2.4 for hosting choices)

Queue: BullMQ over Redis (offline sale replay, reconciliation jobs)

Real-time: SSE (inventory/session status push) + WebSocket w/ Redis adapter (chat/messaging)

Authentication

Clerk for player end-user accounts (aligned with Galena tenant user auth)

Custom NestJS JWT for admin/superadmin (aligned with Galena admin auth)

PIN-based sessions for attendant quick login (aligned with Galena POS PIN logic)

Search

Meilisearch (player search, session search, notes search; event-driven incremental indexing)

Payments

M-Pesa Daraja API (STK Push for session payment, C2B reconciliation callback) 

Cash (manual entry + reconciliation)

Stripe Connect (reserved for future online booking payments, not enabled in Phase 1)

File Storage

MinIO/S3 (receipt images, maintenance photos, legal documents)

Observability

OpenTelemetry + structured logging (tenantId + requestId correlation, PII redaction)

Deployment

Docker + Railway/Render (API) + Vercel (Web) + Neon (PostgreSQL) + Upstash (Redis) + Cloudflare (DNS/CDN/WAF)

See 2.4 for specific exceptional hosting choices

Monorepo

Turborepo + pnpm workspaces (aligned with Galena)

2.3 Key Technical Decisions Aligned with Galena (No Approval Needed)
Decision	Alignment with Galena
Hexagonal ports/adapters	All external integrations (M-Pesa, email, storage) via Port interface
Typed event bus	EventEmitter2 now, typed event contracts; future migration to Redis/NATS
Idempotency keys	All payment callbacks (M-Pesa STK callback, C2B confirmation) must carry idempotency keys to prevent duplicate charges
Tenant-scoped rate limiting	Even in single-lounge phase, implement rate limiting by tenantId
Backward-compatible migrations	Expand/contract pattern, does not break existing data
Graceful shutdown	SIGTERM drain, Prisma/Redis cleanup
Split liveness/readiness probes	K8s-ready health check endpoints
2.4 Exceptional Stack Points Requiring Your Approval
The following choices deviate from Galena's standard production stack but are necessary for "rapid launch + free tier + offline-first". Each item requires your explicit approval before execution.

⚠️ Exceptional Point A: Database Hosting — Neon (Free Tier)

Galena standard: Self-managed PostgreSQL + PgBouncer

Galena XP proposal: Neon Serverless PostgreSQL (free tier)

Rationale: Neon provides connection pooling built-in, zero ops, free tier sufficient for single lounge scale. PgBouncer not needed separately.

Risk: Neon free tier has cold start latency; migration to self-managed PG needed when later merged into Galena.

Mitigation: All database access via Prisma, abstraction layer exists; can switch connection string when migrating.

⚠️ Exceptional Point B: Redis Hosting — Upstash (Free Tier)

Galena standard: Self-managed Redis

Galena XP proposal: Upstash Redis (free tier)

Rationale: Serverless Redis, pay-per-request, free tier sufficient for single lounge BullMQ + WebSocket adapter.

Risk: Upstash free tier has command count limits; heavy real-time chat may trigger limits.

Mitigation: Chat messages in Phase 1 use SSE + database persistence, WebSocket only for online status and lightweight notifications; monitor Upstash usage.

⚠️ Exceptional Point C: API Hosting — Railway or Render (Free/Starter Tier)

Galena standard: Docker + K8s

Galena XP proposal: Railway or Render (free tier / lowest paid tier)

Rationale: One-click deploy from Dockerfile, built-in health checks, environment variable management. K8s complexity not justified in single-lounge phase.

Risk: Free tier may sleep, causing cold start; needs upgrade to paid tier later.

Mitigation: Health check endpoint + external monitoring (UptimeRobot free tier) pings periodically to keep alive; or accept cold start (offline-first PWA ensures frontend usability).

⚠️ Exceptional Point D: Web Hosting — Vercel (Free Tier)

Galena standard: Self-hosted or Cloudflare Pages

Galena XP proposal: Vercel (free tier, Next.js native)

Rationale: Next.js 15 native support, automatic preview deployments, free SSL, CSP header configuration.

Risk: Vercel free tier has bandwidth limits; commercial use may require Pro.

Mitigation: Lounge scale is extremely small (2 consoles, daily < 50 sessions), free tier sufficient; upgrade to Pro when commercial.

⚠️ Exceptional Point E: QR Code Ticket Implementation

Galena standard: No preset QR ticket spec

Galena XP proposal: UUID v7 + HMAC signature encoded in QR code; admin scans to verify booking authenticity offline

Rationale: Prevent fake bookings/no-shows. UUID v7 includes timestamp, can decode booking time; HMAC signature prevents forgery.

Risk: QR scanning plugin is deferred (Phase 1 manual UUID entry verification); HMAC key management needs planning.

Mitigation: Phase 1 implements manual UUID verification; QR scanner as todo for later phase.

⚠️ Exceptional Point F: End-to-End Encrypted Messaging

Galena standard: Not explicitly specified

Galena XP proposal: Web Crypto API (crypto.subtle) for client-side E2E encryption, using ECDH key exchange + AES-GCM 

Rationale: Private player-to-player messages require E2E encryption to protect privacy.

Risk: E2E encryption complicates key management and multi-device sync; Phase 1 can implement transport encryption (TLS) + server-side storage encryption, true E2E as Phase 2.

Mitigation: Phase 1 implements TLS + database field encryption; Phase 2 implements Web Crypto E2E.

⚠️ Exceptional Point G: Sentry + PostHog Monitoring

Galena standard: OpenTelemetry + structured logging

Galena XP proposal: Sentry (error tracking, free tier) + PostHog (product analytics, free tier), in addition to OTel

Rationale: Rapid diagnosis of frontend errors and user behavior; both have generous free tiers.

Risk: Additional dependencies; CSP needs to allow Sentry/PostHog domains.

Mitigation: Configure connect-src in CSP headers; can be disabled during build.

Approval Form: Please confirm whether you approve each of the above exceptional points (A–G). Do not proceed with any code until written approval is obtained.

Part Three: Styling System (Galena Theme System v2)
3.1 Mandatory Integration
All files created or rewritten for Galena XP must integrate with the unified theme system in @galena/tenant-shared. This is a hard constraint, no exceptions.

Exports used:

useTheme() from @galena/tenant-shared/theme — returns resolvedTheme, isDark, isRTL, colors (legacy hex), shadcnColors (HSL), and action methods

usePreferencesStore from @galena/tenant-shared/stores/preferencesStore — Zustand store persisted to localStorage + backend sync (theme, fontScale, language, reduceMotion, highContrast)

TenantLayout from @galena/tenant-shared/layouts — responsive shell (max-w-[1920px], min-h-dvh, safe-area insets, skip-to-content link, ARIA live regions)

TenantNavbar — theme/font/language toggles + settings panel

3.2 Theme Configuration for Galena XP
Default theme: galena-terminal (black background + neon green accent, suitable for gaming lounge atmosphere) — can be changed in lib/tenant.config.ts branding.theme

Default locale: en (English)

Font scale: base

Available themes: All 10 Galena curated themes + system auto-detect

3.3 NFoT (No-Flash-of-Wrong-Theme)
Each tenant's layout.tsx must include a blocking script that executes before React hydration:

Read localStorage for theme, fontScale, language, reduceMotion, highContrast

Set data-theme, lang, dir, --root-font-size and .dark/.reduce-motion/.high-contrast classes on <html>

If no user preference exists, use tenant.config.ts defaults

3.4 RTL and i18n
Supported languages: en | sw | ar | fr | kk

Arabic (ar) automatically triggers dir="rtl"

Must use Tailwind logical properties: ms-*, me-*, ps-*, pe-*, start-*, end-* (not ml-*, mr-*, pl-*, pr-*)

All user-facing strings must support translation; use next-intl or equivalent i18n solution

3.5 Accessibility (WCAG 2.2 AA)
Aligned with Galena and supplemented with WCAG 2.2 new criteria:

Focus Not Obscured (SC 2.4.11): Keyboard focus indicator must not be completely hidden by sticky header/footer/cookie banner 

Target Size (SC 2.5.8): All interactive targets at least 24×24 CSS px; Galena XP uses 44×44 px as default (higher than AA, suitable for touch/quick tap scenarios) 

Focus Appearance: focus-visible:ring-2 focus-visible:ring-ring must be present on all interactive elements

reduceMotion: Disable all non-essential animations

highContrast: Force 1px borders + 2px outlines

3.6 Responsive Breakpoints
Use Tailwind default breakpoints + Galena extensions :

Range	Target	Layout behavior
< 480px	Small phones	Stacked, smaller text, tighter padding
480–640px	Large phones	Same as above, slightly larger text
640–768px	Small tablets	2-column forms, larger text
768–1024px	Tablets	Full nav, 2-column layout
1024–1280px	Small laptops	3-column cards, full sidebar
1280–1536px	Standard laptops	max-width container
1536–1920px	Large monitors	max-width container
1920–2560px	Ultrawide	max-w-[1920px] + padding, content not stretched
> 2560px	TV/4K	Container capped or proportionally scaled
Use @container queries + fluid typography (text-fluid-xs to text-fluid-3xl) + fluid spacing (space-fluid-*).

Part Four: Functional Modules (Complete, Zero-Trimming)
4.1 Pilot Ledger (Core Operations Screen)
Purpose: Control room for attendant/superadmin. Replaces paper ledgers.

UI components:

Station 1 card: Current session info, elapsed time, payment method badge (M-Pesa/Cash/Split), +1 Match / +1 Hour quick buttons

Station 2 card: Same as above

Session start/end markers (admin-only)

Timer with buzz notification at session end

Today's total: M-Pesa total, Cash total, Split total (separated)

Reconciliation card: Opening float + M-Pesa total + Cash in box - Expenses = Expected; system compares against logged sessions, flags variance

Rules engine:

Preset pricing: 1 EA Sports FC match = KSh 40 / 12 mins; 1 hour GTA = KSh 200; 5 matches paid via M-Pesa = 1 free

Every session must be tagged with payment method: M-Pesa Till / Cash / Split (no blending)

Session duration tracking with admin-marked start/end (prevents disputes)

Timer buzz at session end; admin can extend/end session

4.2 Session Booking & Verification
Players must create accounts (Clerk) to book sessions

Booking generates UUID v7 + HMAC signature QR code

UUID decodable to extract booking timestamp + userId (for no-show flagging)

Admin must verify booking (manual UUID entry in Phase 1; QR scan deferred) before starting session

Admin marks payment received (button) before session start

Reservation includes station selection + time slot

4.3 Opening/Closing Checklist
Opening (daily, persistent):

Verify 4 controllers present + good condition (thumb grips checked)

Wi-Fi/router online status

Log opening cash float (e.g., KSh 1,000)

Consoles powered up properly (not just wall plug)

Closing (daily, persistent):

Power down consoles properly (never pull wall plugs while running)

Lock spare controllers in drawer

Lock metallic grills

Submit shift report (auto-reconciliation as per 4.1)

Data retention:

Active storage: 3 months

Cold storage: 3 months to 2 years (S3/MinIO)

Auto-delete after 2 years if not accessed

4.4 Issues & Repair Log
Quick-button attendant reporting (predefined categories: controller drift, HDMI loose, screen issue, etc.)

Free-text description + optional photo upload (MinIO)

Timestamps + status (reported → acknowledged → fixed → verified)

Escalation button for management

Public status page (players can see known issues)

4.5 Maintenance & Token Alerts
Automated reminders triggered by hours played (e.g., "Station 1 hit 150 hours — inspect DualSense analog sticks")

KPLC token balance alert (below KSh 500)

Admin can set thresholds; notifications via in-app + optional email (aligned with Galena Email module pattern)

4.6 Who's on Duty
Current person in charge of lounge

Next person in line

Shift handoff notes: short daily notes left by attendant (e.g., "Heavy rain 4–6 PM, slow traffic", "Regular customer Brian owes KSh 50")

Stored in database, visible to admin/superadmin

4.7 Inventory & Equipment
Fixed equipment list:

At least 2 consoles + 2 display screens

At least 2 computers

Printers

Furniture

Fridge (drinks for sale + personal drinks)

Auxiliary items: controllers, HDMI cables, headphones, phones, laptop/phone chargers, etc.

Item management:

Users can select from predefined list when creating inventory

Users can add custom items

Check-in/check-out log at session start/end

Condition tracking per item

4.8 Tournament & Peak-Hour Runner
Bracket manager: Friday/Sunday EA Sports FC knockout tournaments

Queue manager: Track who paid entry fees, who's next on Station 1/2

Player accounts: Create accounts, log results, view previous/upcoming matches

Match history: Last 5 matches, win/loss, select matches

Top 5 leaderboard: Ranked from 5 to 1

Player discovery: Search by username, view profiles, last 5 matches, win/loss record

Chat icon: Message players directly

Book session icon: Quick booking from player profile

Instagram username suggestion: Optional field for easier pairing/planning

4.9 Messaging System
End-to-end encrypted private messaging (Phase 2; Phase 1 = TLS + DB encryption)

Public group chat: WhatsApp-like features (admin pin, edit, delete)

Real-time threads with message delivery status

Helpdesk: Report problem, misconduct, behavior, abuse

Status page: Errors fixed, problems raised, addressed vs not addressed

4.10 Offers, Discounts & Game Prices
Clear game pricing display (e.g., equal pay, loser pay, play 2 get 1 free)

Open/Close toggle: Green/red blink indicator on player-facing page

Status updates: "Open in 15 minutes", "Closes in 15 minutes"

Admin can update status remotely (e.g., from home before arriving at shop)

Reminder prompt: If standard close time is 10:30, prompt at 9:00 asks "Remind in 45 min / 1 hour?"

4.11 Admin Notes (Role-Scoped)
Role	Notes type	Visibility
Superadmin	Private scratchpad	Superadmin only
Superadmin	Public notes	Admin + superadmin
Admin	Private notes	Admin only
Admin	Public notes	Admin + superadmin
Player	N/A	—
Superadmin private scratchpad content examples:

Supplier contacts

Landlord agreements

Monthly profit targets

Console purchase savings goal

Synced to database (not just localStorage)

4.12 GalenaHub Case Study #1 (Live Metrics Widget)
Location: GalenaHub (within Galena main app)

Content (anonymized live metrics from pilot lounge):

Shift reconciliation accuracy (e.g., "98.4%")

Monthly net margin (e.g., "KSh X/month")

Payback period (e.g., "11-month payback")

Co-invest narrative: Prove unit economics for expanding to 4–6 stations or Branch #2

Visibility: Superadmin, investor, co-founder roles only.

4.13 Lounge-in-a-Box Playbook (GalenaHub Doc)
Documented 2-console setup: pricing, rules, checklists, M-Pesa flow

Format: .md docs inside GalenaHub

Purpose: Future partner/co-founder can replicate exact model in another estate

Current status: Mock content; visibility gated by role (superadmin/investor/co-founder)

4.14 Shift Handoff Notes (#ps-base-ops)
Short daily notes left by attendant

Visible to admin/superadmin

Examples: weather, customer debts, equipment status

4.15 Product Discovery Notes (#dogfooding-insights)
Notes written by founder while watching lounge operate

Example: "Attendants struggle to tap tiny buttons during rush hour; POS needs big one-tap '+1 Match' buttons"

Direct feed into Galena main POS design via GalenaHub Idea Lab

4.16 Pilot Ledger Screen (Detailed)
Already covered in 4.1. Additional requirement: Strict offline-first. All session logging, payment recording, and reconciliation must function without network. Sync queue via IndexedDB (Dexie.js) + Workbox background sync .

Part Five: Data Model (Core Entities)
All tables include tenantId (default galena-xp-pilot), createdAt, updatedAt, deletedAt (soft delete).

Entity	Key fields
Station	id, name, consoleType, status (available/in-use/maintenance)
Session	id, stationId, playerId (nullable for walk-in), startTime, endTime, paymentMethod (mpesa/cash/split), amountMpesa, amountCash, status (booked/active/completed/no-show), bookingId
Booking	id, playerId, stationId, scheduledStart, scheduledEnd, uuidV7, hmacSignature, status (confirmed/checked-in/no-show/cancelled)
Payment	id, sessionId, method, amount, mpesaReceipt (nullable), idempotencyKey, status
ShiftReport	id, attendantId, openingFloat, mpesaTotal, cashTotal, expenses, expectedTotal, actualTotal, variance, status
Checklist	id, type (opening/closing), attendantId, itemsJson, completedAt
Equipment	id, name, type (console/controller/display/auxiliary), condition, hoursPlayed, lastMaintenance
Issue	id, equipmentId (nullable), reportedBy, description, photoUrl, status, resolvedAt
Player	id, clerkUserId, username, instagramHandle (nullable), createdAt
Match	id, player1Id, player2Id, stationId, result (p1win/p2win/draw), playedAt
Tournament	id, name, date, bracketJson, entryFee, status
Note	id, authorId, roleScope (superadmin-private/superadmin-public/admin-private/admin-public), content, tags
Message	id, threadId, senderId, encryptedContent (Phase 2), createdAt
Thread	id, type (private/group-public), participantIds, lastMessageAt
HandoffNote	id, attendantId, content, shiftDate
PricingPreset	id, name, durationMinutes, price, description
Part Six: Phase 12 — Deployment
12.1 Deploy Prep
vercel.json, railway.toml (or render.yaml), .env.example updates

Health check endpoints (/health/live, /health/ready)

docs/deployment/runbook.md

12.2 Deploy Web (Vercel)
Domain configuration

CSP headers verification in production

Sentry DSN + PostHog key configuration

PostHog blocked-by-CSP fix if needed

12.3 Deploy API (Railway/Render) + Neon + Upstash
Run migrations

Seed legal docs

Verify health endpoints

Wire CSP connect-src to API domain

12.4 Cloudflare DNS + Smoke Test
DNS records

SSL

End-to-end smoke test from public network

Total: 4 exchanges. Each ends with a working, verifiable state.

Part Seven: Roadmap After Initial Launch (Reserved for Migration to Galena)
Phase 2: QR scanner plugin, E2E encryption (Web Crypto), Instagram OAuth lookup

Phase 3: Full tournament bracket UI, player chat with E2E

Phase 4: Cold storage automation (S3 lifecycle rules)

Phase 5: Migration to Galena main app as first-class tenant/module

Replace Neon with Galena PG + PgBouncer

Replace Upstash with Galena Redis

Replace Railway with Galena K8s

Integrate with Galena Email module (replacing any ad-hoc email)

Integrate with Galena HubSpot/Hub (if applicable)

tenantId switches from fixed value to dynamic

Part Eight: Missing Items Supplemented (Based on Research)
The following items were not in your original description but are necessary for industry best practice:

WCAG 2.2 AA compliance details: Focus not obscured, target size 24×24 (we use 44×44), focus appearance 

PWA offline strategy details: Workbox caching strategies (CacheFirst for static assets, NetworkFirst for APIs, StaleWhileRevalidate for avatars), IndexedDB via Dexie.js, background sync queue 

M-Pesa Daraja callback security: Daraja callbacks are unsigned; settlement must be controlled via stk_query round-trip + amount verification; never auto-fail indeterminate results, mark as pending reconcile 

UUID v7 for booking QR: UUID v7 includes timestamp, decodable client-side; HMAC signature prevents forgery (aligned with Claim 169 pattern but simpler) 

CSP headers: Must explicitly allow Sentry/PostHog domains in connect-src

Database connection pooling: Neon provides built-in pooling; no PgBouncer needed

Cold start mitigation: External uptime monitor pings health endpoint; offline-first PWA ensures frontend usability during API sleep

Legal docs: Terms of Service, Privacy Policy, Refund Policy (for M-Pesa payments) must be seeded in 12.3

Error tracking: Sentry integration with source maps; PII redaction in Sentry events (aligned with Galena PII redaction)

Analytics: PostHog for session duration, conversion (booking → show-up), page views; anonymized metrics feed into Case Study #1

Part Nine: Approval Checklist
Before any code/file creation, please confirm:

□ Exceptional Point A: Neon (free tier) as PostgreSQL - yes
□ Exceptional Point B: Upstash (free tier) as Redis - yes
□ Exceptional Point C: Railway/Render (free tier) as API hosting - render 
□ Exceptional Point D: Vercel (free tier) as Web hosting -yes 
□ Exceptional Point E: UUID v7 + HMAC QR ticket (manual verification Phase 1) industry best, secure and scalable
□ Exceptional Point F: E2E encryption as Phase 2 (Phase 1 = TLS + DB encryption) - industry best, secure and scalable
□ Exceptional Point G: Sentry + PostHog (free tier) in addition to OTel - industry best, secure and scalable
□ Confirm acceptance of WCAG 2.2 AA + 44×44 target size -industry best, secure and scalable
□ Confirm acceptance of offline-first PWA as hard requirement - industry best, secure and scalable 
□ Confirm acceptance of tenantId field in all tables (fixed galena-xp-pilot) - industry best, secure and scalable . in all this above, lets stick to industryy best options, the secure option and the scalable onces.
 