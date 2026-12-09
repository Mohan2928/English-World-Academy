# English World Academy – Implementation Roadmap (Phase 1 Output)

**Basis:** `PROJECT_AUDIT.md` findings and business rules in project rules/`CLAUDE.md` guidance provided.  
**Principle:** Preserve working functionality, reuse existing models/components, small reversible changes, no DB/migration/source modifications in this audit; future phases require approval and (where applicable) DB backup before migrations on real data.

## Phase sequencing (proposed)

### Phase 2 – Policy alignment & security foundations (highest priority)
**Goal:** Bring existing auth/data exposure into compliance with non-negotiable business rules.
- **Student onboarding:** Disable/remove public self-registration (template + API + React). Implement admin-created student accounts, temporary password flow, forced password change on first login, and email-change verification rules as specified.
- **Fee/payment privacy:** Remove `fee` from public/student-facing serializers and APIs; ensure React/template public pages never render fees; restrict fee visibility/editing to explicitly authorized admin contexts only (and plan admin-only private payment records separately, audited, never public/student-exposed).
- **RBAC hardening:** Define and enforce SUPER ADMIN / ADMIN / STAFF with Django permissions/groups; scope Django admin and custom APIs accordingly; protect global security settings.
- **Audit logging:** Introduce auditable records for sensitive admin actions (account creation/deactivation, enrollment decisions, future device resets, permission changes).
- **Abuse protection (baseline):** Rate limiting/throttling and spam mitigation (honeypot/CAPTCHA as chosen) for enquiry, review, and auth-related endpoints; input validation review.
- **Config hygiene:** Add `.gitignore`, `.env.example`, and `PROJECT_PROGRESS.md`; document required env vars; ensure secrets not committed.
- **Verification:** Targeted tests for permission boundaries, no-fee-leak guarantees, and registration lockdown; `manage.py check` in properly configured env.

**Dependencies/inputs:** Confirmed identity/verification workflow details, verified academy data, role matrix decisions.

### Phase 3 – Device policy & session security
**Goal:** Enforce “one active registered device per student”.
- Device registration model/logic (not IP-only), login binding, conflict handling UX/API.
- Admin identity-verified device reset flow (unlimited) with mandatory reason/admin/timestamp logging.
- Secure recovery process documentation/UI hooks; session/cookie hardening review for production.
- Tests for device enforcement, reset auditing, and unauthorized access prevention.

**Dependencies:** Phase 2 RBAC/audit foundations.

### Phase 4 – Complete admin portal modules (SPA)
**Goal:** Unified, authorized admin workflows in existing React/Django stack.
- **Module 4:** Course management (respect fee privacy rules; active/inactive; no public fee leakage).
- **Module 5:** Contact/demo enquiries management (triage, status/notes if modeled, archival).
- **Module 6:** Review moderation and gallery/media management (approval workflow, safe uploads).
- Reuse existing APIs/patterns, `IsAcademyAdmin`/new granular permissions, pagination/search/filter consistency, and CSRF/session handling.
- Resolve SPA vs template admin overlap (Django admin remains for superuser operations only if appropriate).

**Dependencies:** Phase 2 permissions/audit; media/upload policies.

### Phase 5 – Student portal, admissions & records (offline-aligned)
**Goal:** Support offline admissions/attendance/certificates and authorized learning access.
- Admission/student lifecycle records (admin-managed), optional certificates, attendance tracking as required.
- Authorized materials/resources: private storage outside public media, backend-authorized download/view endpoints, per-student/course access checks.
- Enrollment/student views refined to show only assigned/authorized data; archival over deletion for important records.
- Student UX for forced password change, device state, and support/recovery messaging (aligned with admin processes).

**Dependencies:** Phases 2–3; storage/retention decisions.

### Phase 6 – Public website/CMS, quality, and operations
**Goal:** Accurate public presence, performance, and maintainability.
- Consolidate public content source (CMS/admin-managed approved content), remove hardcoded/dev-only links (e.g. localhost course link), align React/template strategy.
- Verified academy information integration (`academy_data/academy_details.md`), placeholders clearly marked.
- Accessibility, SEO basics, responsive QA, and content moderation/consent flows (reviews).
- CI/testing expansion as justified (targeted Pytest/Vitest/RTL/Playwright), linting, build checks.

**Dependencies:** Verified information from owner.

### Phase 7 – Communications, AI (optional/justified), and production hardening
**Goal:** Safe, cost-controlled enhancements.
- Transactional email (test mode/mocks until credentials) for approved flows only.
- AI chatbot/RAG only from approved knowledge base with rate limits, prompt-injection defenses, monthly cost cap, and clear uncertainty handling (requires explicit justification and provider/pgvector decisions).
- Production readiness: HTTPS/CORS/security headers validation, logging/monitoring (no sensitive data), backups/retention, deployment pipeline (Docker/GitHub Actions if adopted).
- DPDP/legal-review checkpoints flagged for privacy/consent/retention.

**Dependencies:** Credentials, approved knowledge base, infra decisions, legal review inputs.

## Cross-cutting tracks (apply in every phase)
- **Security:** Backend-enforced authorization, CSRF/sessions, input validation/output escaping, secure file handling, no secret/token logging.
- **Data integrity:** Reversible migrations where practical, no deletion of existing migrations/records, backups before real-data migrations.
- **Verification:** Run relevant tests/builds; report actual results/counts; do not claim unverified integrations.
- **Progress tracking:** Update `PROJECT_PROGRESS.md` each phase (done/remaining/files/migrations/tests/issues/next/inputs needed). **Stop after each phase for approval.**

## Suggested near-term execution order (after approval)
1. Create governance/docs (`.gitignore`, `.env.example`, `PROJECT_PROGRESS.md`, `academy_data/academy_details.md` skeleton).  
2. Phase 2 compliance fixes (registration lockdown, fee exposure removal, baseline throttling, audit log scaffold, RBAC clarification).  
3. Phase 3 device policy.  
4. Phases 4–5 feature completion.  
5. Phases 6–7 hardening and optional integrations.

*End of IMPLEMENTATION_ROADMAP.md*