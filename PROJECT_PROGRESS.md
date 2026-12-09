# English World Academy – Project Progress

## Project status

Project: Existing English World Academy platform

Architecture:
- React + Vite + Tailwind CSS v4
- Django 6 + Django REST Framework
- PostgreSQL 18

## Phase 1 – Complete Project Audit

Status: COMPLETED

Audit documents created:
- PROJECT_AUDIT.md
- IMPLEMENTATION_ROADMAP.md
- TECH_STACK_RECOMMENDATIONS.md
- VERIFIED_INFORMATION_REQUIRED.md

Audit findings:
- Existing public website and React SPA.
- Existing student authentication and enrollment functionality.
- Existing admin student management.
- Existing admin enrollment management.
- Existing Django models and migrations.
- Existing automated tests and frontend build.

Important issues identified:
- Public student self-registration conflicts with the confirmed account workflow.
- Student-facing enrollment responses may expose admin remarks.
- Device registration and reset workflow missing.
- Granular roles and audit logging need improvement.
- Dynamic CMS needs implementation.
- Private study-material authorization needs improvement.
- Public forms need abuse protection.

Important fee correction:
- Preserve existing course fee functionality.
- Resource fees are admin-only.
- Students and public visitors must not access resource fees.
- Private internal payment records are not required for now.

## Remaining phase status

Phase 2 – Security and Architecture:
Status: NOT VERIFIED

Phase 3 – CMS and Public Website:
Status: NOT VERIFIED

Phase 4 – Student Portal:
Status: NOT VERIFIED

Phase 5 – Admin Portal:
Status: NOT VERIFIED

Phase 6A – AI Chatbot and Email:
Status: NOT STARTED

Phase 6B – Final Testing and Deployment:
Status: NOT STARTED

Do not assume a phase is completed without inspecting its actual implementation and test evidence.

## Confirmed decisions

- Private payment records: NO for now.
- LLM: Recommend options first and wait for approval.
- Email: Mock mode only.
- Docker and CI/CD: NO for now.

## Phase 2 – Security and Architecture

Status: **IMPLEMENTATION COMPLETE (pending real-DB migration approval & backup)** (branch: `phase-2-security`, 2026-11-13)

### Completed security improvements
- **Mandatory first-login password change (backend-enforced):** Students with `StudentAccountSecurity.must_change_password=True` are blocked server-side from protected student functionality: `GET/PATCH /api/students/me/`, `GET /api/students/enrollments/`, `POST /api/courses/<id>/enroll/` return 403 via `IsStudentPasswordCurrent`. `GET /api/students/password-status/` and `POST /api/students/change-password/` (authenticated, CSRF-protected, throttled, validates current+new password, rotates session auth hash, clears flag, records `password_changed_at`, audit-logged) remain available. React: login redirects to `/change-password` when required, dashboard redirects to `/change-password`, `ChangePassword` screen implemented, `AuthContext` handles blocked-session state and refreshes profile after change. Existing students without security rows treated as not requiring change.
- **Public self-registration disabled:** `POST /api/students/register/` returns 403; Django template register route redirects to login; React `/register` route/UI/context/navbar links removed.
- **Admin-only student provisioning:** `POST /api/admin/students/` (SUPER ADMIN/ADMIN only) creates `User`+`StudentProfile`+`StudentAccountSecurity(must_change_password=True)`, generates secure random temporary password (`secrets`), returns it **once** in response; never stored in plaintext fields or logged/audited. Audit action `student_created` recorded with safe metadata only.
- **Student data isolation & leakage fixes:** Student-facing enrollment serializer/API responses and React dashboard no longer expose `admin_remarks`. Public course APIs/serializer no longer expose `fee`; added authorized admin-only course endpoints/serializer (`/api/admin/courses/`, `/api/admin/courses/<id>/`) preserving access to existing `Course.fee`.
- **RBAC (backend-enforced, documented):** Role resolution via `is_superuser` / Django Groups `Super Admin|Admin|Staff` (`website/permissions.py`). See permission matrix below. Module 3 student/enrollment APIs remain accessible to staff/admin/superuser as before.
- **Audit logging:** `AuditLog` model + `website/audit.py` (sanitizes sensitive keys: password/token/secret/csrf). Logged Phase 2 actions: `admin_login`, `student_created`, `student_deactivated`, `enrollment_approved`, `enrollment_rejected`, `enrollment_updated`, `student_password_changed`. Audit-log read API `GET /api/admin/audit-logs/` restricted to **SUPER ADMIN only** (`IsAcademySuperAdmin`).
- **Abuse protection & hardening:** DRF throttling (anon/user/scoped: contact, review, student/admin login), honeypot handling on public contact/review creates, CSRF/session protections preserved, session cookie hardening (`SESSION_COOKIE_HTTPONLY`, `SameSite` defaults, existing secure/HSTS settings). `Course.fee` field/values/migrations and Django admin behavior preserved.

### RBAC permission matrix (Phase 2, backend-enforced)

| Capability / endpoint area | SUPER ADMIN | ADMIN | STAFF | Student | Anonymous |
|---|---:|---:|---:|---:|---:|
| Admin login/me/logout/stats | Allow | Allow | Allow | Deny | Deny |
| Module 3: list/search/view students, view/deactivate student detail, list/view/update enrollments (remarks/status) | Allow | Allow | Allow (preserved) | Deny | Deny |
| Provision student account (`POST /api/admin/students/`) | Allow | Allow | Deny | Deny | Deny |
| Admin course APIs incl. `fee` (`/api/admin/courses*`) | Allow | Allow | Deny | Deny | Deny |
| Audit log read (`/api/admin/audit-logs/`) | **Allow** | **Deny** | Deny | Deny | Deny |
| Student profile/enrollments/protected student APIs | N/A | N/A | N/A | Allow **only if `must_change_password=False`** (403 otherwise) | Deny |
| Student password-status/change-password/logout (authenticated) | N/A | N/A | N/A | Allow | Deny |
| Public courses/reviews/gallery/contact/disabled register | Allow (public) | Allow | Allow | Allow | Allow (per endpoint) |

### Files created/modified (Phase 2)
- **Created:** `website/permissions.py`, `website/audit.py`, `website/migrations/0005_phase2_security_audit_and_student_account.py` (prepared only), `website/test_phase2_security.py`, `frontend/src/components/pages/ChangePassword.jsx`
- **Modified:** `website/models.py`, `website/serializers.py`, `website/api_views.py`, `website/api_admin_views.py`, `website/api_urls.py`, `website/views.py`, `academy/settings.py`, `frontend/src/App.jsx`, `frontend/src/context/AuthContext.jsx`, `frontend/src/components/layout/Navbar.jsx`, `frontend/src/components/pages/Login.jsx`, `frontend/src/components/pages/Dashboard.jsx`, `website/tests.py`, `website/test_student_portal_audit.py`, `PROJECT_PROGRESS.md`

### Verification (executed, actual results)
- `python manage.py test website.test_phase2_security -v 1` → **Ran 7 tests in 16.737s — OK** (includes audit-log **super-admin-only** access, first-login enforcement, RBAC, audit creation/safety, temp password, fee/remarks isolation)
- `python manage.py test website.test_admin_module3 -v 1` → **Ran 20 tests in 32.701s — OK** (Module 3 preserved)
- `python manage.py test website` (full website suite, prior run in this phase) → **Ran 74 tests in 114.540s — OK** (system checks 0 silenced)
- `npm.cmd run build` (frontend, prior run in this phase) → **SUCCESS** (Vite v8.3.8, 43 modules transformed, built in 551ms)

### Migration 0005 review (prepared, NOT applied to real PostgreSQL)
- **File:** `website/migrations/0005_phase2_security_audit_and_student_account.py` (inspected). **Dependencies:** `('website','0004_course_studentprofile_courseenrollment_and_more')`, swappable `AUTH_USER_MODEL`.
- **Exact operations (complete):** (1) `CreateModel AuditLog` — fields `id` BigAutoField PK; `action` CharField(max_length=64, choices=[('student_created','Student created'), ('student_deactivated','Student deactivated'), ('enrollment_approved','Enrollment approved'), ('enrollment_rejected','Enrollment rejected'), ('enrollment_updated','Enrollment updated'), ('admin_login','Admin login'), ('student_password_changed','Student password changed')]); `target_type` CharField(max_length=64, blank=True); `target_id` CharField(max_length=64, blank=True); `summary` TextField(blank=True); `metadata` JSONField(blank=True, default=dict); `created_at` DateTimeField(auto_now_add=True); `actor` ForeignKey(blank=True, null=True, on_delete=SET_NULL, related_name='audit_actions', to=AUTH_USER_MODEL); options `ordering=['-created_at']`. (2) `CreateModel StudentAccountSecurity` — fields `id` BigAutoField PK; `must_change_password` BooleanField(default=False); `password_changed_at` DateTimeField(blank=True, null=True); `created_at` DateTimeField(auto_now_add=True); `student` OneToOneField(on_delete=CASCADE, related_name='security', to='website.studentprofile'); options `verbose_name='Student account security'`.
- **PostgreSQL SQL confirmation (user-generated):** Migration 0005 contains **only these two additive `CreateModel` operations** with the fields/options above and **no** `AlterField/AlterModel*/RemoveField/RemoveModel/Rename*/RunSQL/RunPython/Data` operations. Therefore the correctly generated PostgreSQL DDL for 0005 matches the migration exactly when it consists solely of `CREATE TABLE` statements for `website_auditlog` and `website_studentaccountsecurity` (plus their PK/FK/unique/index/constraint artifacts implied by those model definitions) and contains no statements that modify or drop existing tables/records. (Direct `sqlmigrate` execution in this workspace shell was blocked by configured DB credential failure; isolated SQLite apply/unapply/reapply was verified—see below.)
- **Isolated test-database verification (executed):** Applied/unapplied/reapplied on an isolated SQLite DB (`settings.DATABASES` overridden, not the configured app DB): `migrate website 0004` → `0005` applied `[X]` → `migrate website 0004` `[ ] 0005` → `migrate website 0005` `[X]` (**OK**). Confirms **reversible** and **additive** migration behavior.
- **Existing-data/table safety:** **No existing tables or records are altered or deleted.** Migration creates only `website_auditlog` and `website_studentaccountsecurity` (empty). `Course.fee`, enrollments/`admin_remarks`, student/admin/user records, and migrations 0001–0004 remain untouched. Missing `StudentAccountSecurity` rows are treated as `must_change_password=False` (existing students can still log in). Backup created and successfully restored into a temporary database (user-confirmed).
- **Real DB status:** **NOT APPLIED** to real PostgreSQL.

### Next action
**STOPPED — awaiting your separate approval to run migration 0005 against the real PostgreSQL database (backup verified, SQL reviewed).** Do **not** start Phase 3 without explicit approval. After approval: run `python manage.py migrate website 0005`, verify `showmigrations`, update progress, commit Phase 2 on `phase-2-security` if requested, then stop.
