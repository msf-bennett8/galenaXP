# Galena XP — Child Protection Policy

**Effective Date**: 1 December 2026  
**Last Updated**: 19 December 2026  
**Version**: 2.0

This policy sets out how **Galena XP** ("the Lounge"), operated by **Studio.dev** under the **Galena Group**, protects children who use the Lounge and the Service. It applies to all staff, players, guardians, and visitors.

We comply with the **Kenya Data Protection Act, 2019** and the **Children Act, 2022**, and apply the principle that the **best interests of the child** come first.

---

## 1. Who is a child

Under the **Children Act, 2022**, a child is any person **under 18 years**. For the purpose of this policy:

- **Under-18 players** may use the Lounge only as **managed players** with recorded guardian consent.
- **Under-13 players** additionally require the **guardian to be physically present at check-in**.
- **18+ players** may use the Lounge with a standard Clerk account.

---

## 2. Managed player accounts

A managed player account is created by lounge staff at the counter. It contains:

| Field | Purpose |
|-------|---------|
| `username` | The player's lounge name (public on the leaderboard) |
| `pinHash` | A 4-digit numeric PIN, hashed with Argon2id — never stored in plaintext |
| `guardianName` | The guardian who dropped the child off |
| `guardianPhone` | The guardian's contact number (never the child's) |
| `consentGivenAt` | The timestamp when the guardian gave consent |
| `consentMethod` | How consent was recorded (e.g. "verbal at counter, witnessed by attendant") |
| `isMinor` | `true` — used to hide the player from public discovery |

**We do not collect a child's email address or phone number.**

---

## 3. Guardian consent

3.1 Before a managed player account is created, the attending staff member **must record the guardian's consent** — name, phone, timestamp, and method.

3.2 The guardian confirms they are the parent or legal guardian of the child and consent to the child using the Lounge and the Service.

3.3 The guardian is responsible for the child's conduct while in the Lounge.

3.4 The guardian may **withdraw consent** at any time by contacting **safeguarding@galenahub.com** or **privacy@studio.dev**. We will deactivate the account and handle the child's data per the retention schedule.

---

## 4. Data minimisation and visibility

4.1 We collect only the data needed to provide the Service — no child email, no child phone, no unnecessary personal details.

4.2 **Public visibility** — a managed player's **username only** appears on the leaderboard. No email, phone, guardian data, `isMinor` flag, or other personal data is exposed publicly.

4.3 **Player discovery** — managed players marked `isMinor` are hidden from public "player discovery" search. Staff can still find them for session/match entry.

4.4 **Leaderboard & match history** — show display name and results only; no identifying data.

---

## 5. Supervision in the Lounge

5.1 Staff are present at all times during opening hours and supervise all sessions.

5.2 Under-13 players require the guardian to be **physically present at check-in**; staff confirm this before starting a session.

5.3 Staff may intervene in any situation that appears unsafe for a child, including disputes, harassment, or inappropriate conduct.

5.4 The Lounge has a clear line of sight to all stations; no unsupervised private areas are accessible to children.

---

## 6. Safeguarding — reporting a concern

6.1 **How to report**:
- In person: to any staff member (attendant, admin, or superadmin)
- Email: **safeguarding@galenahub.com**
- In-app: the **Helpdesk** with category **Safety & safeguarding**
- Online form: the safeguarding form on this page

6.2 **What happens next**:
- Every safeguarding report is reviewed by an Admin or Superadmin **who was not involved in the incident**.
- Where a child may be at risk, we may contact the **guardian**, **law enforcement**, or the **Directorate of Children's Services** (Kenya), as required to protect the child.
- Reports are documented and retained as required by Kenyan law.

6.3 **Confidentiality** — reports are handled confidentially; information is shared only with those who need it to protect the child.

6.4 **No retaliation** — anyone who reports a safeguarding concern in good faith will not face retaliation.

---

## 7. Staff obligations

7.1 All staff (attendants, admins, superadmins) are briefed on this policy at onboarding and on updates.

7.2 Staff must:
- verify guardian presence for under-13s at check-in;
- never request a child's email or phone;
- never share a child's personal data publicly;
- report any safeguarding concern immediately;
- follow the code of conduct in the [Community Guidelines & Safety](/legal/community-guidelines).

7.3 **Photography and recording** — we do not photograph or record children for marketing or public use without **written guardian consent**. Tournament media that includes minors requires specific guardian consent for that event.

---

## 8. Children's rights

For a child, these rights are exercised by the **guardian**:

- **Access** — request a copy of the child's personal data
- **Rectification** — correct inaccurate data
- **Erasure** — request deletion (subject to legal retention)
- **Withdraw consent** — at any time
- **Complain** — to the Office of the Data Protection Commissioner (ODPC), Kenya

**Contact**: **safeguarding@galenahub.com** or **privacy@studio.dev**. We respond within **30 days**.

---

## 9. Escalation and external authorities

Where a safeguarding concern involves a potential criminal offence or a child at risk, we will:
- contact the **guardian** (unless the guardian is the subject of the concern);
- contact **law enforcement** (Kenya Police Service);
- contact the **Directorate of Children's Services** or a registered children's charity as appropriate;
- cooperate with any investigation.

---

## 10. Review

This policy is reviewed at least annually, and whenever there is a material change in the law, the Service, or a safeguarding incident.

---

## 11. Contact

**Safeguarding**: safeguarding@galenahub.com  
**Privacy & data**: privacy@studio.dev  
**General**: hello@studio.dev

**Studio.dev** (operating under **Galena Group** — registration in progress), Nairobi, Kenya.

---

*This policy is scoped to the Galena XP pilot lounge. It will be superseded by Galena's full multi-tenant child-protection framework upon migration.*
