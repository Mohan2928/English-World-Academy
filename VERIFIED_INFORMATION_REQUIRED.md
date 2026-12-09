# English World Academy – Verified Information Required (Phase 1 Output)

The following items are **missing, unverified, conflicting, or policy-dependent**. Use clearly marked placeholders in code/content until confirmed. **Do not invent** academy details, contact information, prices, timings, policies, or legal positions.

## 1. Verified academy facts (for `academy_data/academy_details.md` and public content)
- **Official name, logo usage rights, and branding guidelines** (current UI references “English World Academy”, Dharwad).
- **Canonical address** (formatting and map link confirmation). Current materials show: `#66 Srinivas Nilaya, Lingyat Bhavan, Near Kadamba PG, 2nd Cross, Jay Nagar, Dharwad - 580001, Karnataka` (verify).
- **Primary phone/WhatsApp numbers** and which channels are official (UI shows `[PHONE TO VERIFY]` in places).
- **Official email address(es)** (UI shows `[EMAIL TO VERIFY]`).
- **Operating hours/days** (UI shows Mon–Sat, 9:00 AM–7:00 PM).
- **Google Maps/place link** (verify correct listing; reference listing provided in rules must not be copied and may be inaccurate).
- **Approved course catalog** (names, descriptions, duration, categories/levels, batches, eligibility, outcomes) — **fees must never be public** but internal/pricing policy needs owner clarification for admin-only handling.
- **Teaching approach, faculty/trainer details (if publishable), approved FAQs, social media links, and approved photos/media** with usage consent.
- **Languages supported on site** (default English only unless specified).

## 2. Business operations & policy confirmations
- **Offline-only scope confirmation:** classes, admissions, and fee collection processes (and any exceptions, if ever).
- **Admissions workflow:** who creates student accounts, required fields, identity verification steps at academy, document handling/retention.
- **Credential issuance:** secure method for delivering temporary passwords (in-person, sealed printout, other) and exact forced-first-login/reset behavior.
- **Email policy:** when/how student emails are collected and verified; whether admin-entered emails count as verified in all cases; process for email changes.
- **Device recovery operations:** identity verification checklist for device resets, SLA/handling expectations, and communication to students (no IP-only identification).
- **Course/material access rules:** which materials are assigned per student/course, visibility rules, and authorization boundaries.
- **Certificates:** optional or not, issuance criteria, and format/approval flow (if applicable).
- **Attendance:** required fields, frequency, who records it, and reporting needs.
- **Enquiries/demo requests:** desired statuses, assignment, response workflow, and retention/archival rules.
- **Reviews:** moderation criteria, consent wording/recording, and publication policy.

## 3. Roles, permissions, and governance
- **Role matrix:** exact capabilities for SUPER ADMIN, ADMIN, STAFF (including who can view/manage enrollments, students, enquiries, reviews, gallery, courses, CMS, device resets, and system settings).
- **Private internal payment records:** whether needed now; if yes, authorized roles, required fields, audit requirements, and strict non-exposure guarantees.
- **Approval/oversight:** who can approve enrollments, publish reviews/media, and modify approved knowledge/content.

## 4. Data protection, retention, and legal/compliance
- **Retention and archival policy:** duration and handling for enquiries, reviews, student records, enrollments, attendance, logs, and media.
- **Deletion authorization rules:** what may be permanently deleted, by whom, and under what conditions.
- **Privacy/consent requirements:** notices, consent capture points (forms, reviews, media), and data subject request handling process.
- **Legal review (India DPDP and applicable laws):** required; confirm counsel/process for compliance review — a privacy policy alone is not sufficient.

## 5. Technical, infrastructure, and integrations (verify before implementation/claims)
- **Deployment target/environment:** hosting provider(s), domain/HTTPS setup, environment variable management, and backup strategy for PostgreSQL/media.
- **Email provider and credentials:** selection, sending domain, test/production accounts; no delivery claims until configured and successfully tested.
- **AI/chatbot decision:** whether to implement; if yes, provider choice, budget/monthly cost cap, approved knowledge base source, and human escalation/uncertainty behavior.
- **Object storage/backup tooling:** provider or on-prem approach for private materials and backups, access controls, and retention.
- **CI/CD and quality gates:** desired required checks (tests, lint, build) and branching/release process.
- **Existing `.env`/secrets management:** confirm which credentials are valid/rotated and ensure `.env` is excluded from version control.

## 6. Conflicts to resolve (from audit)
- **Public self-registration currently exists** in UI/API but conflicts with “admin-created accounts only” — confirm cutover plan and handling of any existing self-registered accounts.
- **Course fees exist in data/APIs/admin** (`Course.fee`) but must never be public/student-visible — confirm admin-only visibility rules and any need for private internal payment records (separate concern).
- **Reference listing accuracy:** external PlanetSpark listing is reference-only; confirm all facts before publishing.
- **SPA vs Django template journeys:** confirm canonical user-facing paths and deprecation/integration plan to avoid inconsistent behavior.

## 7. Placeholders to mark clearly until verified
- Any unconfirmed contact detail, timing, course description, image ownership/consent, policy text, FAQ answer, testimonial usage right, or integration status (email/hosting/AI/backups).

*End of VERIFIED_INFORMATION_REQUIRED.md*