# Galena XP — Deployment Runbook

## Pre-Deploy Checklist (MANDATORY)

- [ ] **All secrets rotated from any leaked value.** See `docs/runbooks/incident-response.md` § "Credential Rotation".
- [ ] All `.env.example` files contain **only placeholders** — no real values.
- [ ] `git ls-files | grep -E '\.env(\.|$)'` returns only `*.env.example` files.
- [ ] `pnpm turbo run lint typecheck test` is green locally.
- [ ] Migrations applied to production Neon branch: `pnpm --filter @galena-xp/database exec prisma migrate deploy`.

## Deploy Order

1. **Database** — migrations first.
2. **API** — Render Docker deploy.
3. **Web** — Vercel.
4. **DNS** — Cloudflare.
5. **Smoke test** — end-to-end flow.

## 1. Database (Neon)

```bash
# Apply pending migrations to production
pnpm --filter @galena-xp/database exec prisma migrate deploy
Verify:

bash
psql "$DATABASE_URL" -c "\dt"
Expected tables: players, sessions, bookings, payments, shift_reports, pricing_presets, issues, helpdesk_tickets, notes, handoff_notes, messages, threads.

