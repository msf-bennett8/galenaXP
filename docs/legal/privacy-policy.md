# Galena XP — Privacy Policy

**Effective Date**: 1 December 2026  
**Last Updated**: 1 December 2026  
**Version**: 1.0

This Privacy Policy explains how **Studio.dev** ("we", "us") collects, uses, stores, and protects personal information when you use **Galena XP** — the PlayStation gaming lounge management platform.

We comply with the **Kenya Data Protection Act, 2019** and align with GDPR principles where applicable.

---

## 1. Data Controller

**Studio.dev**  
Email: privacy@studio.dev  
Lounge address: As displayed at the premises.

---

## 2. What We Collect

### 2.1 From Players

| Category | Data | Purpose |
|----------|------|---------|
| Identity | Email, username, optional Instagram handle | Account creation, player discovery, pairing |
| Booking | Session history, match results, win/loss records, tournament participation | Service delivery, leaderboards, analytics |
| Payment | M-Pesa receipt numbers (no phone numbers — masked by Safaricom), cash amounts tagged per session | Reconciliation, dispute resolution |
| Messages | Private message content (Phase 1: encrypted at rest; Phase 2: end-to-end encrypted), public chat messages | Communication, moderation |
| Technical | Device type, browser, IP address (anonymized in analytics) | Security, debugging, aggregate insights |

### 2.2 From Attendants/Admin

| Category | Data | Purpose |
|----------|------|---------|
| Identity | Name, PIN (hashed), role | Shift attribution, access control |
| Operational | Shift reports, opening/closing checklists, issue logs, handoff notes | Lounge operations, audit trail |

### 2.3 Automatically Collected

- **Session logs**: station used, start/end time, payment method tag, amount
- **Equipment logs**: hours played per console/controller, maintenance alerts
- **Error/performance data**: Sentry (error stack traces, PII redacted), PostHog (feature usage, anonymized)

---

## 3. How We Use Data

3.1 **Service Delivery**: Managing bookings, verifying tickets, starting/ending sessions, processing payments, reconciling shifts.

3.2 **Operations**: Equipment maintenance scheduling, checklist compliance, shift handoff communication.

3.3 **Safety and Security**: Detecting no-shows, preventing fraudulent bookings, moderating misconduct, enforcing Terms of Service.

3.4 **Analytics (Anonymized)**: Aggregate metrics for GalenaHub Case Study #1 (reconciliation accuracy, net margin, payback period) — **no personally identifiable information is included**.

3.5 **Communication**: Booking confirmations, session reminders (if opted in), tournament announcements.

**We do not sell personal data.**

---

## 4. Legal Basis (GDPR-Aligned)

| Basis | Application |
|-------|-------------|
| Contract | Account creation, booking, session delivery |
| Legitimate Interest | Security, fraud prevention, operational analytics (anonymized) |
| Consent | Optional Instagram handle, marketing communications |
| Legal Obligation | Tax records, M-Pesa reconciliation retention |

---

## 5. Data Sharing

5.1 **Sub-processors**:
- **Clerk** — Player authentication (email, hashed credentials)
- **Neon** — PostgreSQL database hosting (all operational data)
- **Upstash** — Redis (session cache, queue metadata — transient)
- **Render** — API hosting (logs may contain request IDs, tenantId; PII redacted)
- **Vercel** — Web hosting (access logs, anonymized)
- **Sentry** — Error tracking (stack traces, PII redacted before transmission)
- **PostHog** — Product analytics (anonymized, no PII)
- **M-Pesa (Safaricom)** — Payment processing (receipt numbers only, phone masked by Safaricom)

5.2 **Legal Requirements**: We may disclose data if required by Kenyan law, court order, or regulatory authority.

5.3 **Business Transfer**: In the event of merger/acquisition, data may transfer to the successor entity with equivalent protections.

---

## 6. Data Retention

| Data Type | Active Retention | Cold Storage | Deletion |
|-----------|-----------------|--------------|----------|
| Session logs | 3 months | 3 months – 2 years (S3/MinIO) | After 2 years if not accessed |
| Payment records | 7 years (tax requirement) | — | After 7 years |
| Shift reconciliation | 3 months | 3 months – 2 years | After 2 years |
| Player accounts | Until deletion request | — | Within 30 days of request |
| Private messages | Until deletion request | — | Within 30 days of request |
| Equipment/issue logs | 2 years | — | After 2 years |
| Sentry/PostHog | 90 days (provider default) | — | Per provider policy |

---

## 7. Security Measures

7.1 **Encryption**:
- TLS 1.3 for all data in transit
- AES-256-GCM for sensitive fields at rest (Phase 1: payment references, private messages)
- Phase 2: End-to-end encryption for private messaging (Web Crypto ECDH + AES-GCM)

7.2 **Access Control**:
- Role-based access (Player / Attendant / Admin / Superadmin)
- PIN-based attendant sessions with hashed storage
- Admin JWT with short expiry + refresh rotation
- All database queries filtered by `tenantId`

7.3 **Infrastructure**:
- Neon pooled connections with SSL required
- Upstash Redis with TLS + token auth
- Cloudflare WAF + DDoS protection
- Secrets managed via environment variables (Render/Vercel native secret stores)

7.4 **Monitoring**:
- OpenTelemetry traces with `tenantId` + `requestId` correlation
- PII redaction before Sentry persistence
- Structured logging (no raw PII in logs)

---

## 8. Your Rights (Kenya DPA / GDPR-Aligned)

You have the right to:

- **Access** — Request a copy of your personal data
- **Rectification** — Correct inaccurate data
- **Erasure** — Request deletion (subject to legal retention obligations)
- **Restriction** — Limit processing in certain circumstances
- **Portability** — Receive your data in a machine-readable format
- **Objection** — Object to processing based on legitimate interest
- **Withdraw Consent** — For optional processing (Instagram handle, marketing)

**Exercise rights**: Email privacy@studio.dev. We respond within **30 days**.

---

## 9. Children

The Service is not intended for individuals under **16 years** of age. If we discover a child under 16 has provided personal data, we will delete it promptly.

---

## 10. International Transfers

Data is primarily stored in Neon (region selected at setup) and processed by sub-processors listed above. Where data leaves Kenya, we rely on:
- Adequacy decisions (where applicable)
- Standard contractual clauses
- Sub-processor security commitments

---

## 11. Cookies and Local Storage

11.1 **Essential**: Authentication tokens (Clerk), session state, NFoT theme preferences (localStorage).

11.2 **Analytics**: PostHog anonymous events (opt-out available via settings).

11.3 **No advertising cookies** are used.

---

## 12. Changes to This Policy

Material changes will be announced in-app at least **7 days** before taking effect. Continued use constitutes acceptance.

---

## 13. Contact

**Data Protection Contact**: privacy@studio.dev  
**Studio.dev**, Nairobi, Kenya.

---

*Galena XP is a Case Study #1 deployment of Galena. This policy is scoped to the pilot lounge operation and will be superseded by Galena's full multi-tenant privacy framework upon migration.*
