# Galena XP — Privacy Policy

**Effective Date**: 1 December 2026  
**Last Updated**: 19 December 2026  
**Version**: 2.0

This Privacy Policy explains how **Studio.dev**, operating under the **Galena Group** ("we", "us"), collects, uses, stores, and protects personal information when you use **Galena XP** — the PlayStation gaming lounge management platform.

We comply with the **Kenya Data Protection Act, 2019** and align with GDPR principles where applicable.

---

## 1. Data Controller

**Studio.dev** (operating under **Galena Group** — registration in progress)  
Nairobi, Kenya

**Data protection contact**: privacy@studio.dev  
**Safeguarding contact**: safeguarding@galenahub.com

> **ODPC registration**: Studio.dev is preparing its registration with the Office of the Data Protection Commissioner (ODPC), Kenya, as required by the Data Protection Act, 2019. Until registration is complete, we process data in accordance with the Act's principles and this policy; the contact above handles all data-protection requests.

---

## 2. What We Collect

### 2.1 From Clerk-account Players (18+)

| Category | Data | Purpose |
|----------|------|---------|
| Identity | Email, username, optional Instagram handle | Account creation, player discovery, pairing |
| Booking | Session history, match results, win/loss records, tournament participation | Service delivery, leaderboards, analytics |
| Payment | M-Pesa receipt numbers (no phone numbers — masked by Safaricom), cash amounts tagged per session | Reconciliation, dispute resolution |
| Messages | Private message content (Phase 1: encrypted at rest; Phase 2: end-to-end encrypted), public chat messages | Communication, moderation |
| Technical | Device type, browser, IP address (anonymized in analytics) | Security, debugging, aggregate insights |

### 2.2 From Managed Players (minors / phone-less players)

| Category | Data | Purpose |
|----------|------|---------|
| Identity | Username, 4-digit numeric PIN (Argon2id-hashed, never plaintext), optional Instagram handle | Account, leaderboard, matching |
| Guardian | Guardian name, guardian phone, consent timestamp, consent method | Safeguarding, contact, legal compliance |
| Booking / Match | Session history, match results, win/loss records, tournament participation | Service delivery, leaderboards |
| Payment | M-Pesa receipt numbers / cash amounts tagged per session | Reconciliation, dispute resolution |

**We do not collect a child's email address or phone number.** The guardian's phone is the contact for safeguarding.

### 2.3 From Attendants/Admin

| Category | Data | Purpose |
|----------|------|---------|
| Identity | Name, PIN (hashed), role | Shift attribution, access control |
| Operational | Shift reports, opening/closing checklists, issue logs, handoff notes | Lounge operations, audit trail |

### 2.4 Automatically Collected

- **Session logs**: station used, start/end time, payment method tag, amount
- **Equipment logs**: hours played per console/controller, maintenance alerts
- **Error/performance data**: Sentry (error stack traces, PII redacted), PostHog (feature usage, anonymized)

---

## 3. How We Use Data

3.1 **Service Delivery**: Managing bookings, verifying tickets, starting/ending sessions, processing payments, reconciling shifts.

3.2 **Operations**: Equipment maintenance scheduling, checklist compliance, shift handoff communication.

3.3 **Safety and Security**: Detecting no-shows, preventing fraudulent bookings, moderating misconduct, enforcing Terms of Service, safeguarding minors.

3.4 **Analytics (Anonymized)**: Aggregate metrics for GalenaHub Case Study #1 (reconciliation accuracy, net margin, payback period) — **no personally identifiable information is included**.

3.5 **Communication**: Booking confirmations, session reminders (if opted in), tournament announcements.

**We do not sell personal data.**

---

## 4. Legal Basis (Kenya DPA 2019 / GDPR-Aligned)

| Basis | Application |
|-------|-------------|
| Contract | Account creation, booking, session delivery |
| Legitimate Interest | Security, fraud prevention, operational analytics (anonymized) |
| Consent | Optional Instagram handle, marketing communications, **guardian consent for managed players** |
| Legal Obligation | Tax records, M-Pesa reconciliation retention |
| Vital Interests / Safeguarding | Protecting a child's safety where a concern is reported |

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

5.3 **Safeguarding disclosures**: Where a safeguarding concern involving a minor is reported, we may share information with the guardian, law enforcement, or the relevant Kenyan authority (including the Directorate of Children's Services) as required to protect the child.

5.4 **Business Transfer**: In the event of merger/acquisition, data may transfer to the successor entity with equivalent protections.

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
| Managed player guardian records | Until account closure or upgrade | — | 2 years after last activity (or as required by law) |
| Safeguarding reports | As required to protect the child | — | Per Kenyan law / DCS guidance |
| Sentry/PostHog | 90 days (provider default) | — | Per provider policy |

---

## 7. Security Measures

7.1 **Encryption**:
- TLS 1.3 for all data in transit
- AES-256-GCM for sensitive fields at rest (Phase 1: payment references, private messages)
- Phase 2: End-to-end encryption for private messaging (Web Crypto ECDH + AES-GCM)

7.2 **Access Control**:
- Role-based access (Player / Attendant / Admin / Superadmin)
- PIN-based attendant sessions with hashed storage (Argon2id)
- Player PINs hashed with Argon2id, rate-limited, lockout after repeated failures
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

## 8. Your Rights (Kenya DPA 2019 / GDPR-Aligned)

You (or, for a managed player, the guardian) have the right to:

- **Access** — Request a copy of personal data
- **Rectification** — Correct inaccurate data
- **Erasure** — Request deletion (subject to legal retention obligations)
- **Restriction** — Limit processing in certain circumstances
- **Portability** — Receive data in a machine-readable format
- **Objection** — Object to processing based on legitimate interest
- **Withdraw Consent** — For optional processing (Instagram handle, marketing, guardian consent for managed players)
- **Complain** — Lodge a complaint with the Office of the Data Protection Commissioner (ODPC), Kenya

**Exercise rights**: Email **privacy@studio.dev**. We respond within **30 days**. We may need to verify identity (for a managed player, guardian identity) before fulfilling a request.

---

## 9. Children (Managed Players)

9.1 **Under-18s** may use the Service only as **managed players**, created by lounge staff with a recorded **guardian name, guardian phone, consent timestamp, and consent method**.

9.2 **Under-13s** additionally require the guardian to be **physically present at check-in**.

9.3 **We do not collect a child's email address or phone number.** The guardian's phone is the contact for safeguarding.

9.4 **Consent** is given by the guardian at account creation. The guardian may withdraw consent at any time by contacting **privacy@studio.dev** or **safeguarding@galenahub.com**; we will then deactivate the account and handle data per the retention schedule.

9.5 **Data minimisation** — we collect only the username, PIN (hashed), guardian name/phone, consent record, session/match/payment data needed to provide the Service.

9.6 **Public visibility** — a managed player's username is displayed on the leaderboard; no email, phone, guardian data, or `isMinor` flag is exposed publicly.

9.7 **Upgrade** — when a managed player later obtains an email, staff may upgrade the account to a Clerk login, preserving all history.

9.8 **Full child-safety policy**: [Child Protection](/legal/child-protection).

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

## 12. Data Breach Notification

If a personal data breach occurs, we will notify the **Office of the Data Protection Commissioner (ODPC)** and affected data subjects (or guardians, for managed players) within **72 hours** of becoming aware, where the breach poses a risk to their rights and freedoms, in line with the Data Protection Act, 2019.

---

## 13. Changes to This Policy

Material changes will be announced in-app at least **7 days** before taking effect. Continued use constitutes acceptance.

---

## 14. Contact

**Data Protection Contact**: privacy@studio.dev  
**Safeguarding**: safeguarding@galenahub.com  
**Studio.dev** (operating under **Galena Group** — registration in progress), Nairobi, Kenya.

---

*Galena XP is a Case Study #1 deployment of Galena. This policy is scoped to the pilot lounge operation and will be superseded by Galena's full multi-tenant privacy framework upon migration.*
