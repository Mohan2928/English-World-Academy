# English World Academy – Project Audit (Phase 1)

**Audit date:** 2026-11-13 (workspace inspection)  
**Scope:** Existing repository inspected read-only (no application source, configuration, migrations, or database modified).  
**Stack observed:** React 19 + Vite 8 + Tailwind CSS v4 + React Router 6 (frontend), Django 6 + Django REST Framework 3.18 + Django ORM/session auth/CSRF (backend), PostgreSQL 18 configured (SQLite in-memory for tests), Windows dev environment.

> Note: This audit is based on static inspection and previously executed verification recorded in the session context (Module 3 backend/frontend work completed earlier; see “Verification evidence”). Claims below distinguish observed code, observed tests, and items not runtime-verified in this audit pass.

---

## 1. Repository & structure overview

- **Root:** `academy/` (project settings/urls), `website/` (core app: models, forms, serializers, template views, API views, admin APIs, admin registration, migrations, tests), `frontend/` (Vite React SPA), `media/`, `backup_20231112/`, `.env`, `manage.py`, `requirements.txt`.
- **Documentation/config gaps:** No `CLAUDE.md`, no `PROJECT_PROGRESS.md`, no `academy_data/academy_details.md`, no `.gitignore`, no `.env.example`, no `README*` found at root. `.env` exists locally (contains secrets/credentials; must not be committed).
- **Migrations:** `website/migrations/0001_initial.py` through `0004_course_studentprofile_courseenrollment_and_more.py` present; no deletions observed.
- **Dual UI paths:** Django server-rendered templates (`website/templates/*`, `website/views.py`, `website/urls.py`) coexist with a React SPA (`frontend/src/*`) consuming `/api/*` endpoints via Vite dev proxy (`/api`, `/media`, `/static` → `127.0.0.1:8000`).

## 2. Completed / implemented features (observed)

### Public & content (API + UI)
- **Models:** `Contact` (enquiries), `Review` (rating/message, `approved` moderation flag), `Gallery`, `Course` (`name/description/duration/fee/image/category/is_active/created_at`), `StudentProfile` (OneToOne user, name/email/phone, CI-unique email), `CourseEnrollment` (student/course PROTECT FKs, `enrolled_at`, `status` pending/approved/rejected, `admin_remarks`, unique student+course). (`website/models.py`)
- **Public/student APIs:** CSRF cookie endpoint, course list/detail (active), contact submit, review list (approved) + submit (unapproved), gallery list, student register/login/logout/me (session), student enrollments list/create. (`website/api_urls.py`, `website/api_views.py`, `website/serializers.py`)
- **Django template site:** Home/about/courses/course detail/gallery/contact, student register/login/logout/dashboard/profile/enrollments, course enrollment POST; review/contact forms with messages; approved reviews and active courses displayed. (`website/views.py`, `website/urls.py`, `website/forms.py`, `website/templates/*`)
- **React SPA:** Public pages (Home, About, Courses, Gallery, Contact) and components (Navbar/Footer/Layout, WhatsApp button, demo modal/design helpers). Home/Courses fetch `/api/courses` and `/api/reviews` with fallbacks; contact/review submission via API with CSRF. (`frontend/src/components/pages/*`, `frontend/src/App.jsx`)

### Student portal
- **Auth (self-service):** Public registration and login via session auth in both template flow and React (`AuthContext`, `/api/students/register|login|logout|me`). Profile update (name/phone) via API/template; enrollment requests and history in dashboard. (`website/forms.py` `StudentRegistrationForm`, `website/api_views.py`, `frontend/src/context/AuthContext.jsx`, `frontend/src/components/pages/{Login,Register,Dashboard}.jsx`)
- **Enrollment:** Students can request enrollment for active courses; duplicate handled; status/remarks stored and visible in student-facing serializers/views (remarks included read-only in `CourseEnrollmentSerializer`).

### Admin portal (Phase 4, Modules 1–3)
- **RBAC/permission:** `IsAcademyAdmin` (authenticated staff or superuser) enforced on admin APIs. (`website/api_admin_views.py`)
- **Admin auth/session APIs:** CSRF-protected login (username/email), logout, `me`, session-based; rejects non-admin credentials/sessions appropriately (per tests). (`api_admin_views.py`, `api_urls.py`)
- **Dashboard stats API:** Aggregated counts and recent enrollments/enquiries (staff-only). (`AdminStatsAPIView`)
- **Student management APIs:** Paginated/searchable student list, student detail with enrollments, safe deactivation via `DELETE` setting `user.is_active=False` (no hard delete, preserves records). (`api_admin_views.py`)
- **Enrollment management APIs:** Paginated/searchable/filterable list, detail, `PATCH` approve/reject and `admin_remarks` update with validation/transaction. (`api_admin_views.py`)
- **React admin UI:** `/admin-portal/login`, protected layout with nested routes for dashboard, students, student details, enrollments; searchable/paginated tables, detail views, confirm dialogs, loading/error/empty states, CSRF+credentials integration. (`frontend/src/App.jsx`, `frontend/src/components/admin/*`, `frontend/src/context/AdminAuthContext.jsx`)
- **Django admin site:** Registered models with list/search/filter/edit conveniences (e.g. course `fee`/`is_active`, enrollment status editable, review approval toggle). (`website/admin.py`)

### Verification evidence (recorded, not re-executed in this audit pass)
- Prior session results (reported): `python manage.py test website -v 1` **69 tests OK** (104.753s), `python manage.py test website.test_admin_module3 -v 2` **20 tests OK**, `frontend npm.cmd run build` **success** (Vite). `python manage.py check` failed in that environment due to production env guards (`DJANGO_SECRET_KEY`/DB vars required when `DEBUG=False` outside tests), not due to inspected code syntax.

## 3. Partially implemented features

- **Admin management breadth:** Student and enrollment management implemented; sidebar/layout indicates placeholders for **Course Management (Module 4), Contact/Demo Requests (Module 5), Review Moderation (Module 6), Gallery Management (Module 6)** in React admin. Django admin can manage some of these, but unified SPA admin workflows are incomplete.
- **Enrollment workflow semantics:** Status updates supported, but no audit fields (actor/timestamp) in schema; no explicit transition policy beyond allowed values/updates; no notifications.
- **Student profile/contact lifecycle:** Profile edit limited to name/phone; email immutable in UI/API paths but overall identity/change flows (verification, admin-managed provisioning) not aligned to target policy.
- **Search/filter/pagination:** Implemented for new admin endpoints (per-view pagination) but not standardized globally; public endpoints mostly unpaginated lists.
- **Dual frontend strategy:** Template pages and React SPA both exist with overlapping journeys (e.g. courses, contact, student auth/dashboard). Integration/entry-point strategy and feature parity are unclear.
- **Configuration for deployment:** `.env` present locally but `.env.example`/documented required vars missing; prod security toggles exist in settings but operational readiness (static/media serving, HTTPS/CORS, logging) not fully evidenced.

## 4. Missing features (relative to stated project goals & business rules)

- **Policy-aligned student onboarding:** Admin-created accounts only, temporary password issuance, forced password change on first login, admin-initiated secure credential delivery (currently public self-registration exists).
- **Device security:** One-active-device-per-student enforcement, device registration/reset workflow, admin identity-verified reset (unlimited) with audit log (reason/admin/time); cookie/IP-only identification absent.
- **Roles beyond staff/superuser:** Distinct `SUPER ADMIN / ADMIN / STAFF` model with granular Django permissions and auditable assignment; no staff-limited views for payments/global security evident.
- **Offline admissions/fees compliance controls:** No explicit admission workflow model; `Course.fee` exists and is exposed in admin/API contexts (see risks) — no guardrails preventing public/student fee exposure by construction.
- **Private internal payment records (admin-only, audited):** Not implemented.
- **Learning materials / authorization:** No models/APIs for assigned courses/materials access control, private file storage/serving, or per-student authorization checks beyond enrollment ownership in current APIs.
- **Attendance, certificates (optional), richer CMS:** Not observed.
- **Email flows:** No transactional email integration/verification/reset flows evidenced.
- **AI chatbot / RAG:** Not implemented.
- **Abuse/cost protection:** No rate limiting, honeypot/CAPTCHA, prompt-injection defenses, or cost caps on public forms/chatbot.
- **Audit logging:** No comprehensive audit log for sensitive admin actions (device resets, deactivations, enrollment decisions, data access) beyond standard Django/admin logs.
- **Retention/archival tooling:** No explicit archival policies/workflows implemented.
- **Testing/CI hardening:** No Playwright/Vitest/RTL/Pytest config, GitHub Actions, or coverage reporting evidenced; lint/typecheck scripts limited (`oxlint` only).

## 5. Bugs, correctness & UX issues (observed)

- **React Home “View All Courses” link:** Hardcoded to `http://127.0.0.1:8000/courses/` (Django template route) instead of SPA route `/courses`, breaking portability and SPA navigation. (`frontend/src/components/pages/Home.jsx`)
- **Course detail/fees in React:** Courses page/list renders duration/category; `CourseSerializer` includes `fee` field (public API). If consumed, fee could be displayed; current React course components do not render `fee`, but API exposure is a policy risk (see security/business rules).
- **Student-facing enrollment remarks:** `CourseEnrollmentSerializer` (used by student enrollment endpoints/dashboard) includes `admin_remarks` read-only — acceptable if intended, but should be reviewed for appropriateness; ensure no internal-only notes leak.
- **Remarks visibility in student template/dashboard flows:** Template views pass enrollments; confirm templates do not show unintended data (not fully enumerated) — potential inconsistency.
- **Inconsistent fallback/static asset paths:** React uses `/images/...` and static assets; alignment with Vite `public/`/build and Django static/media serving should be verified in deployment.
- **`manage.py check` under prod-like config:** Fails without required env vars by design; missing `.env.example` increases misconfiguration risk for developers/CI.
- **Review form (template/React):** Submissions set unapproved (good), but public UX/anti-spam protections absent.
- **Duplicate/legacy surface area:** `website/review.py` exists alongside other modules (purpose unclear from naming; potential dead/duplicate code).

## 6. Security risks & business-rule conflicts (high priority)

- **Public student self-registration conflicts with business rule:** `StudentRegistrationForm`, `/api/students/register/`, and React `/register` allow anyone to create accounts. **Business rule requires admin-created accounts after offline admission with temporary password and forced first-login change.**
- **Course fees exposed via data model/API/admin:** `Course.fee` stored and included in `CourseSerializer` (public course endpoints) and editable in Django admin; public/student UI must never show fees and APIs should avoid leaking them. Current design risks accidental disclosure.
- **No device binding / session-to-device enforcement:** Single active registered device, admin-verified resets with audit trail, and “never use IP alone” are not implemented.
- **No rate limiting / spam protection:** Contact, review submission, and login/registration endpoints lack throttling, CAPTCHA/honeypot, or abuse controls.
- **File/media handling not hardened for private materials:** Gallery/course images served via media; no evidence of strict content-type/size validation pipeline beyond framework defaults, safe filename strategy, or separation/authorized serving for private learning materials.
- **Django admin exposure:** `/admin/` enabled with standard Django admin; relies on Django auth but broad model access (including fees) and no explicit staff scoping/audit beyond defaults.
- **Secrets/config hygiene:** `.env` present in workspace; no `.gitignore` observed (risk of accidental commit). No `.env.example` to guide safe setup.
- **CORS/headers/HTTPS posture:** Settings include several security headers when configured, but CORS package/settings not observed; production deployment details (HTTPS termination, cookie flags in prod, proxy headers) require validation.
- **Authorization granularity:** `IsAcademyAdmin` treats all staff/superusers broadly; no SUPER ADMIN/ADMIN/STAFF separation or per-action permission checks/audit logging as specified.
- **Data exposure review needed:** Ensure admin-only fields (remarks intended audience, internal notes) and any future payment-related data are never reachable from student/public endpoints or SPA bundles.
- **`DEBUG` default behavior:** `DEBUG` defaults to `False` but local `.env` sets `True` (per inspection); safe if not deployed, but misconfiguration risk remains without templates/CI checks.

## 7. Architectural issues

- **Two parallel frontends/backends-for-UI:** Django templates and React SPA duplicate flows and can drift (routing, validation, messaging, policy enforcement). Increases maintenance and security-review surface.
- **Business logic split across forms, template views, DRF views/serializers:** Consistent enforcement of future rules (no public fees, admin-only registration, device policy) will require careful consolidation.
- **No centralized permission/audit layer:** Sensitive actions (deactivation, enrollment decisions) not uniformly audit-logged.
- **Per-view pagination/config drift risk:** Admin endpoints paginate locally while DRF global pagination is unset; future APIs may behave inconsistently.
- **Testing tied to SQLite in-memory:** `settings.py` switches to SQLite for `test` runs while production targets PostgreSQL 18; behavior/parity differences (constraints, JSON, indexing, CI DB features) possible.
- **Unclear deployment artifact flow:** Vite build output exists in `frontend/dist` (from prior build) but integration with Django static/templates or separate hosting not defined in repo.

## 8. Summary assessment

- **Strengths:** Solid core domain models (students/courses/enrollments with statuses/remarks), working session-based auth patterns with CSRF on React flows, implemented admin RBAC for key APIs, Module 3 student/enrollment management (backend + React UI) with good targeted test coverage in the website app, and preservation of migrations/existing functionality.
- **Primary gaps:** Alignment with critical business policies (admin-provisioned accounts, no public fees, device binding, audited admin roles/actions), missing abuse protections and private-file security controls, incomplete admin modules/capabilities, and dual-UI architectural complexity.
- **Recommended immediate focus (post-approval):** Resolve policy conflicts (disable public registration, remove/guard fee exposure), define verified academy data and role/permission model, add audit logging and rate limiting, then complete remaining admin modules and harden media/security — per roadmap.

*End of PROJECT_AUDIT.md*