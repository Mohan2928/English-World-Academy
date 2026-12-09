# English World Academy: Project Rules (read at the start of every session)

You are working on my EXISTING English World Academy project. It is not a new project.
Understand the current code, preserve working functionality, improve it carefully and complete the missing features.
Do not blindly rewrite existing code.

## 1. Goal

One unified platform: ONE React frontend, ONE Django backend, ONE PostgreSQL database.

Four areas:
1. Public Website
2. Student Portal
3. Admin Portal
4. Backend, Database, CMS, AI chatbot and Infrastructure

The academy teaches OFFLINE English-language classes.
Users: visitors, students, administrators, authorized staff.

## 2. Current stack (keep as the foundation)

- Frontend: React.js, JavaScript, Vite, Tailwind CSS v4, React Router
- Backend: Python, Django 6, Django REST Framework, Django ORM, Django session authentication, CSRF protection
- Database: PostgreSQL 18
- Development: VS Code, Windows, Git and GitHub

Django stays the primary backend.
Do not migrate to Next.js, Spring Boot, FastAPI, microservices, Redis or Kubernetes without a clear technical justification.

You may propose: TypeScript (gradual), TanStack Query, OpenAPI/Swagger, Vitest, React Testing Library, Playwright, Pytest, Docker, GitHub Actions, a transactional email service, an LLM API with RAG, pgvector, private object storage, logging and monitoring.
For each proposal explain: why it is needed, what problem it solves, compatibility, cost or free-tier limits, and complexity.
Do not add technology just because it is popular.

## 3. Business rules (these override any conflicting requirement)

1. All classes are offline.
2. Admissions are offline, at the academy.
3. Fee collection is offline, at the academy.
4. No online payment gateway.
5. Never show course fee amounts publicly.
6. Never show payment information in the student portal (no fees, status, balance, history, receipts, bank or UPI details).
7. Admin may keep private internal payment records only if needed. Admin-only, audited, never exposed through public or student APIs.
8. Certificates are optional.
9. Students see only their assigned courses and authorized materials.
10. One active registered device per student account.
11. Admin can reset a device after verifying the student's identity.
12. AI answers come only from approved academy information.
13. Never invent academy details, contact information, prices, timings or policies.
14. Protect student data and private administrative records.

## 4. Defaults I have decided (change them only if I say so)

- Student accounts are created by an admin after offline admission. No public self-registration.
- The student gets a temporary password through a secure process and must change it at first login.
- Email verification is required only when a student changes their email. An admin-entered email counts as verified.
- Device policy: one active device per student. Admin may reset it any number of times, and every reset is logged with the reason, the admin's name and the time.
- Device recovery: a student who is locked out (cleared cookies, new browser, new phone or laptop) contacts the academy. An admin verifies their identity and resets the device. The student's next successful login registers the new device. Never use IP address alone to identify a device.
- The site is in English only (no Kannada or Hindi) unless I say otherwise.
- Archive important business records instead of deleting them. Permanently delete only when authorized and consistent with retention rules.

## 5. Roles

- SUPER ADMIN: full access, manages admins and staff, permissions, system configuration, audit logs.
- ADMIN: students, courses, admissions, attendance, CMS, enquiries, resources.
- STAFF: only explicitly assigned responsibilities. Cannot manage super-admins, cannot see private payment records unless explicitly authorized, cannot change global security settings.

Enforce roles on the backend with Django permissions. Hiding frontend buttons is never enough.

## 6. Academy information

Reference listing (same academy, not our code):
https://www.planetspark.in/spoken_english_classes_in_hubli/english-world-academy-dharwad-1

- Use it only as a reference. Rewrite in original language. Do not copy text or images.
- Do not assume it is accurate or current.
- Keep verified facts in `academy_data/academy_details.md` (name, logo, address, phone, email, map link, courses, descriptions, timings, teaching approach, approved FAQs, social links, approved photos).
- If something is missing, use a clearly marked placeholder and ask me. Never invent it.
- Do not publish conflicting contact details without my confirmation.

## 7. Development rules

- Preserve existing working features. Reuse existing models and components.
- No duplicate models or APIs.
- Never delete existing migrations or database records. Never touch production data during development.
- Make migrations safe and reversible where practical.
- Secrets live in environment variables. Never commit credentials. Never log passwords, temporary passwords or reset tokens.
- Do not claim a feature or test is complete without verification. Report actual test counts.
- Do not claim email delivery, hosting or AI-provider integration works without real credentials and a successful test. Use a mock or test mode when credentials are missing.
- Be honest that a web app cannot prevent screenshots or photos of the screen.
- Flag anything that needs legal review (Indian DPDP requirements). A privacy policy alone is not legal compliance.

## 8. Git safety

- Work on a branch per phase (for example `phase-2-security`).
- Commit at the end of each phase with a clear message.
- Before running any migration against real data, tell me to back up the database first.

## 9. Credit and context rules

- No repeated broad audits. Do not reread unchanged files. Use targeted inspection.
- Do not rewrite working code. Batch related changes. Run only the relevant tests.
- At the end of each phase update `PROJECT_PROGRESS.md`: phase done, features done, files created and modified, migrations, tests run with actual results, remaining issues, next phase, information needed from me.
- Do NOT start the next phase automatically. Stop and wait for my approval.
- Do only the phase I name in my message. This file describes rules, not what to build right now.

## 10. Abuse and cost protection (applies to every public form and the chatbot)

- Add spam protection and rate limits to the enquiry form, review form and chatbot (for example rate limiting plus a honeypot field or CAPTCHA).
- Chatbot: per-visitor rate limit, monthly cost cap, defense against prompt injection ("ignore your rules" attempts), answers only from approved knowledge, politely redirect when unsure.
- Reviews are published only after admin approval and visitor consent.
- Log without storing unnecessary sensitive information.

## 11. File and media security (applies to every upload)

- Validate file extension AND real content type. Set a file-size limit per upload type.
- Generate safe filenames. Never trust the uploaded name.
- Keep public media (gallery, course images) separate from private learning materials.
- Store private files outside public media access and serve them only through a backend view that checks authorization on every request.
- Never expose a private file URL publicly.
- Configure backups and a retention policy.

## 12. Security basics (every phase)

- Roles and permissions enforced in Django. Hidden frontend buttons are not security.
- Secure sessions and cookies, CSRF protection, HTTPS in production, CORS restrictions, security headers.
- Validate input, escape output, use the ORM for queries.
- Audit-log sensitive admin actions.
- Never log passwords, temporary passwords, reset tokens or API keys.
- Students can never see other students' data.

## 13. Confirmed implementation decisions

- Private internal payment records: NO, not required for now. Do not implement payment-record management unless I approve it later.
- Chatbot LLM provider: RECOMMEND FIRST. Compare providers, pricing, privacy and free-tier limits. Wait for my approval before integration.
- Email provider: MOCK MODE ONLY until I select a real provider and supply credentials.
- Docker and CI/CD: NO for now. Do not implement without my approval.

## 14. Correct fee policy

- Preserve existing course fee functionality, fields, records and APIs unless I separately approve a change.
- Resource fees are different from course fees.
- Resource fees are visible only to authorized administrators.
- Students and public visitors must never access resource-fee information.
- Enforce this through Django permissions and serializers.
- Never delete existing fee fields or records based on assumptions.
