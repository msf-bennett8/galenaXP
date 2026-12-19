# Galena XP — Terms of Service

**Effective Date**: 1 December 2026  
**Last Updated**: 19 December 2026  
**Version**: 2.0

These Terms of Service ("Terms") govern your access to and use of **Galena XP** ("the Service"), a PlayStation gaming lounge management platform operated by **Studio.dev** under the **Galena Group** ("we", "us", "our") at the physical lounge location specified during registration.

By creating an account, booking a session, or using the Service in any capacity, you agree to be bound by these Terms. If you are under 18, you may use the Service only as a **managed player** with recorded guardian consent — see [Child Protection](/legal/child-protection).

---

## 1. Definitions

- **"Lounge"** — The physical gaming lounge location managed through the Service.
- **"Player"** — Any individual who creates an account to book sessions, participate in tournaments, or interact with other players. A Player may be a **Clerk-account player** (self-registered with email) or a **managed player** (created by staff at the counter, no email, username + PIN login).
- **"Managed Player"** — A Player whose account is provisioned by lounge staff, with a recorded guardian name and phone, guardian consent timestamp and method, and a 4-digit numeric PIN. Managed players have full feature parity (leaderboard, matches, tournaments, teams, sessions) but no email login.
- **"Guardian"** — A parent or legal guardian who provides consent for a managed player's account and is the contact for safeguarding matters.
- **"Attendant"** — Lounge staff authorized to manage sessions, record payments, and perform shift reconciliation.
- **"Admin"** — Lounge management authorized to oversee operations, equipment, and player accounts.
- **"Superadmin"** — System owner with full access including financial dashboards and private notes.
- **"Session"** — A reserved period of gameplay on a designated station (console + display).
- **"Booking"** — A confirmed reservation for a Session, represented by a UUID v7 identifier and QR code ticket.
- **"Team"** — A group of Players formed to enter tournaments together, with a captain and members.
- **"Match"** — A recorded game result between two Players, feeding the leaderboard.
- **"Tournament"** — An organised competition with defined format, entry fee (if any), schedule and prizes.
- **"Content"** — Any text, image, message, note or other material you submit through the Service.

---

## 2. Eligibility, Accounts and Managed Players

2.1 **Clerk-account players** must be 18 years or older and create an account with a valid email address and a unique username. Account creation requires a valid email address, and you confirm the email is yours.

2.2 **Managed players (minors and phone-less players)** may be created by lounge staff at the counter. The staff member records the player's **username**, a **4-digit numeric PIN**, the **guardian's name and phone number**, and the **guardian's consent** (timestamp + method). No email or phone is collected for the child. See [Child Protection](/legal/child-protection).

2.3 **Under-18 players** play as managed players with recorded guardian consent. **Under-13 players** additionally require the guardian to be **physically present at check-in**. The guardian remains responsible for the child's conduct in the Lounge.

2.4 **Usernames** are public and searchable by other Players. You may optionally provide an Instagram handle for easier pairing and social discovery. Do not use a username that impersonates another person, a brand, or staff.

2.5 You are responsible for maintaining the confidentiality of your account credentials and PIN. You must notify us immediately of any unauthorized use. PINs are hashed (Argon2id) and never stored in plaintext; failed PIN attempts are rate-limited and lock the account after repeated failures.

2.6 **Accounts are personal and non-transferable.** You may not create multiple accounts to circumvent restrictions, bans, or tournament limits.

2.7 **Upgrade path** — when a managed player later obtains an email, staff may upgrade the account to a Clerk login; all history (matches, leaderboard rank, sessions) is preserved on the same Player record.

---

## 3. Booking and Session Rules

3.1 **Mandatory Booking**: Sessions must be booked through the Service. Walk-ins without a booking may be accommodated at the attendant's discretion but must be logged retroactively.

3.2 **Ticket Verification**: Upon arrival, you must present your booking UUID or QR code (Phase 1: manual UUID entry; QR scanning in a later phase). The attendant verifies the booking before starting the Session. A Session cannot begin without verified payment.

3.3 **Payment Before Play**: Payment must be recorded by the attendant before the Session timer starts. Accepted methods: **M-Pesa (STK Push or Till)**, **Cash**, or **Split**. Payment method must be tagged per Session — totals are never blended, so reconciliation is auditable per shift.

3.4 **No-Show Policy**: Bookings not checked in within **15 minutes** of the scheduled start time may be marked as no-show. Repeated no-shows (3 within 30 days) may result in booking restrictions.

3.5 **Session Timer**: Sessions are timed by the attendant-marked start. A buzz notification signals when the allotted time expires. Extensions may be purchased if the station remains available.

3.6 **Pricing Presets** (subject to change, displayed at the Lounge and in-app):
   - EA Sports FC Match: **KSh 40 / 12 minutes**
   - GTA Hour: **KSh 200 / 60 minutes**
   - Promotions: **5 Matches Paid via M-Pesa = 1 Free Match**

3.7 **Offline-first operation**: The lounge runs an offline-first PWA. If the network is unavailable, session logging, payment recording and reconciliation keep working and sync when the connection returns. In the event of a sync conflict, the shift reconciliation report is the authoritative record.

3.8 **Walk-ins and managed players**: A managed player may book through staff; the booking is linked to the same Player record.

---

## 4. Conduct and Behavior

4.1 You agree to treat attendants, other Players, and equipment with respect. Full rules: [Community Guidelines & Safety](/legal/community-guidelines).

4.2 **Prohibited Conduct** includes: abusive language, physical intimidation, intentional damage to equipment, cheating in tournaments, harassment of other Players, discriminatory or hateful conduct, sharing another person's personal data without consent, and any illegal activity.

4.3 **Equipment Care**: You are responsible for the controllers and accessories assigned to your station during your Session. Report any pre-existing damage to the attendant before starting. Damage caused by negligence may result in repair charges.

4.4 **Reporting Misconduct**: Misconduct can be reported through the in-app **Helpdesk** or to a staff member. Reports are reviewed by Admin. A public status page shows resolved and pending issues (anonymized). Safeguarding concerns go to **safeguarding@galenahub.com** or the safeguarding form on the [Child Protection](/legal/child-protection) page.

4.5 **Public group chat** is moderated by Admin. Admin may pin, edit, or delete messages that violate these Terms or disrupt the community.

4.6 **Zero tolerance for harassment** — including sexual harassment, bullying, and harassment of minors. Reports are investigated and may result in immediate suspension pending review.

---

## 5. Payments and Refunds

5.1 All payments are recorded by the attendant and reconciled at shift end.

5.2 **M-Pesa Payments**: M-Pesa transaction receipts are the primary reconciliation anchor. Phone numbers are masked by Safaricom in callbacks; reconciliation uses receipt numbers and booking IDs. Payments are idempotent — duplicate callbacks for the same receipt do not create duplicate charges.

5.3 **Refund Policy**: See [Refund Policy](/legal/refund). Refunds are processed at Admin discretion and may be subject to M-Pesa reversal timelines.

5.4 **Chargebacks**: Fraudulent chargebacks may result in account suspension and permanent booking restrictions.

5.5 **Disputes**: Raise a payment dispute via the in-app **Helpdesk** within **7 days** of the transaction. The Lounge's shift reconciliation report is the authoritative record for payment verification.

---

## 6. Tournaments

6.1 Tournament entry fees, formats, and schedules are announced in-app and at the Lounge.

6.2 Tournament results are logged by Admin. Disputes must be raised within **24 hours** of match completion.

6.3 Prize fulfillment (free play, awards) is subject to tournament rules published for each event.

6.4 **Teams** may enter tournaments where the format allows. Team captains are responsible for their members' eligibility and conduct.

6.5 **Entry fees** are non-refundable once the tournament has started, except where the Lounge cancels the tournament (see [Refund Policy](/legal/refund)).

---

## 7. Messaging and Public Chat

7.1 Private messaging is provided for coordination between Players. **Phase 1**: transport encryption (TLS) + database field encryption. **Phase 2**: end-to-end encryption via Web Crypto API.

7.2 Public group chat is moderated by Admin. Admin may pin, edit, or delete messages that violate these Terms or disrupt the community.

7.3 Do not share sensitive personal information (phone numbers, addresses, financial details) in public chat.

7.4 Messages may be retained for moderation and safety, per the retention schedule in the [Privacy Policy](/legal/privacy).

---

## 8. Equipment and Maintenance

8.1 The Lounge maintains equipment logs. Hours played are tracked per console/controller.

8.2 Scheduled maintenance alerts (e.g., "Station 1 hit 150 hours — inspect analog sticks") are internal operational notices and do not entitle Players to compensation for downtime.

8.3 Known issues are published on the public status page. By booking a Session, you acknowledge awareness of any published equipment status.

---

## 9. Intellectual Property and Content

9.1 The Service, its design, code, and documentation are owned by Studio.dev / Galena Group and protected by applicable intellectual property laws.

9.2 You retain ownership of **Content** you submit (messages, notes, photos). By submitting Content you grant the Lounge a non-exclusive, royalty-free licence to store, display, and moderate that Content for the purposes of operating the Service.

9.3 You must not upload Content that is unlawful, infringing, or harmful. See [Community Guidelines & Safety](/legal/community-guidelines).

---

## 10. Suspension and Termination

10.1 We may suspend or terminate an account for:
- breach of these Terms or the [Community Guidelines](/legal/community-guidelines);
- fraud, chargeback, or payment abuse;
- harassment, threats, or violence;
- safeguarding concerns involving a minor;
- legal or regulatory requirement.

10.2 Suspension may be immediate where there is a risk to safety, staff, or other Players. Otherwise, we will give notice where practicable.

10.3 On termination, we will retain records as required by law (see [Privacy Policy](/legal/privacy)); you may request export or erasure of your personal data under the Data Protection Act, 2019.

10.4 **Appeals** — email **legal@studio.dev** within **14 days** of a suspension/termination decision. An Admin who was not involved in the original decision will review.

---

## 11. Limitation of Liability

11.1 The Service is provided "as is" for lounge management purposes. We do not guarantee uninterrupted availability of any specific station, game title, or network connectivity.

11.2 To the maximum extent permitted by Kenyan law, Studio.dev / Galena Group shall not be liable for indirect, incidental, or consequential damages arising from use of the Lounge or Service.

11.3 Nothing in these Terms excludes or limits liability for death, personal injury caused by negligence, or fraud.

11.4 **Consumer protections** — nothing in these Terms removes rights you have under the Consumer Protection Act, 2012 (Kenya).

---

## 12. Data and Privacy

12.1 Your use of the Service is also governed by our [Privacy Policy](/legal/privacy) and, for minors, our [Child Protection](/legal/child-protection) policy.

12.2 Operational data (session logs, payment records, reconciliation reports) is retained per the retention schedule defined in the Privacy Policy.

12.3 We comply with the **Kenya Data Protection Act, 2019**. Data-protection requests: **privacy@studio.dev**.

---

## 13. Modifications

13.1 We may update these Terms from time to time. Material changes will be announced in-app at least **7 days** before taking effect.

13.2 Continued use of the Service after changes take effect constitutes acceptance. If you do not agree, you may stop using the Service and request deletion of your account.

---

## 14. Governing Law and Dispute Resolution

14.1 These Terms are governed by the laws of **Kenya**.

14.2 Before commencing court proceedings, the parties will attempt to resolve any dispute in good faith by contacting **legal@studio.dev**.

14.3 Any unresolved dispute shall be submitted to the courts of competent jurisdiction in **Nairobi County**.

---

## 15. Contact

**Studio.dev** (operating under **Galena Group** — registration in progress)  
Nairobi, Kenya

- General: **hello@studio.dev**
- Legal: **legal@studio.dev**
- Privacy & data: **privacy@studio.dev**
- Refunds: **refunds@studio.dev**
- Safeguarding: **safeguarding@galenahub.com**

---

*Galena XP is a Case Study #1 deployment of Galena — a vertically integrated Business Operating System for frontier markets. This policy is scoped to the Galena XP pilot lounge and will be superseded by Galena's full multi-tenant terms upon migration.*
