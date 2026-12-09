# English World Academy – Project Rules & Engineering Guidelines

This document governs architecture, coding standards, security, role boundaries, and testing for **English World Academy**.

---

## 1. Technical Stack

- **Backend**: Python 3.13+, Django 6.0+, Django REST Framework 3.16+
- **Database**: PostgreSQL 18 (Managed on Render / DigitalOcean)
- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS 4
- **State & Data Fetching**: TanStack Query v5 with custom query/mutation hooks
- **Form Validation**: Zod on frontend + DRF Serializers on backend (DRF as source of truth)
- **Authentication**: Django session-based authentication with `HttpOnly`, `SameSite=Lax/Strict`, and secure cookies; CSRF tokens on state-changing requests
- **Testing**:
  - Backend: Django test runner (`python manage.py test`)
  - Frontend E2E: Playwright Chromium browser tests (`npm run test:e2e`)
  - Typecheck: TypeScript compiler (`tsc --noEmit`)
- **Hosting Target**: Render / DigitalOcean App Platform + Managed PostgreSQL
- **Transactional Email**: Brevo (API / SMTP)
- **Payment Gateway**: Razorpay (UPI, Credit/Debit Cards, NetBanking) + Admin Manual Payment Tracking
- **AI Tutoring Engine**: Google Gemini API (`gemini-1.5-flash` / `gemini-2.0-flash`) wrapped in an abstract service provider with daily per-student token quotas and an INR monthly circuit breaker.

---

## 2. Directory & Architecture Structure

```
English_World_Academy_Home_React_Implemented/
├── academy/                   # Django project root configuration
│   ├── settings.py            # Security, DB, DRF, Brevo, Sentry & Session configuration
│   ├── urls.py                # Root URL dispatcher
│   ├── asgi.py & wsgi.py      # WSGI/ASGI entrypoints
├── website/                   # Core application module
│   ├── models.py              # User, StudentProfile, Course, Enrollment, Materials, etc.
│   ├── api_views.py           # Public and Student REST API endpoints
│   ├── api_admin_views.py     # Admin REST API endpoints
│   ├── serializers.py         # DRF serializers (strictly enforcing Course.fee privacy)
│   ├── permissions.py         # Role-based access control (Admin, Student; extensible for future roles)
│   ├── security_lockout.py    # Brute-force lockout middleware & tracking
│   ├── services/              # Business logic (payments, emails, AI tutor adapter)
│   │   ├── email_service.py   # Brevo transactional email sender
│   │   ├── payment_service.py # Razorpay integration & webhook verification
│   │   └── ai_tutor_service.py# Swappable AI provider with usage cap enforcement
│   ├── migrations/            # Django database migrations
│   └── tests/                 # Django automated test suite
├── frontend/                  # React 19 SPA
│   ├── src/
│   │   ├── api/               # Centralized apiClient with CSRF & credential inclusion
│   │   ├── components/        # React components (pages, modals, cards, layouts)
│   │   │   ├── pages/         # Route views (Home, Courses, Dashboard, AdminPortal, etc.)
│   │   │   └── ui/            # Reusable UI widgets (Navigation, Footer, Helpers)
│   │   ├── data/              # Static constants and metadata sources of truth
│   │   ├── hooks/queries/     # TanStack Query custom hooks
│   │   ├── schemas/           # Zod validation schemas
│   │   ├── types/             # TypeScript interfaces
│   │   ├── App.jsx & main.jsx # Route definitions with React.lazy and Suspense
│   │   └── index.css          # Tailwind CSS 4 design system
│   ├── tests/                 # Playwright E2E browser test specs
│   └── playwright.config.ts   # Playwright configuration
├── protected_media/           # Course materials file storage (not publicly browsable)
├── PROJECT_RULES.md           # This guidelines file
├── PLAN.md                    # Phased roadmap
├── manage.py                  # Django CLI runner
└── requirements.txt           # Python dependency manifest
```

---

## 3. Naming Conventions

### Backend (Python / Django)
- **Files & Modules**: `snake_case` (e.g. `payment_service.py`, `security_lockout.py`).
- **Classes**: `PascalCase` (e.g. `CourseEnrollment`, `AdminCourseSerializer`, `AITutorService`).
- **Functions & Methods**: `snake_case` (e.g. `record_failed_login()`, `check_login_blocked()`).
- **Constants**: `UPPER_SNAKE_CASE` (e.g. `MAX_FAILED_ATTEMPTS = 5`, `LOCKOUT_DURATION_SECONDS = 3600`).
- **Database Tables**: Django defaults with `website_` prefix (e.g. `website_coursematerial`).

### Frontend (React / TypeScript)
- **Component Files**: `PascalCase.jsx` or `PascalCase.tsx` (e.g. `Courses.jsx`, `StudentDashboard.tsx`).
- **Utility / Data Files**: `camelCase.ts` (e.g. `coursesData.ts`, `apiClient.ts`).
- **TypeScript Interfaces & Types**: `PascalCase` (e.g. `Course`, `StudentProfileData`).
- **Custom Hooks**: `camelCase` prefixed with `use` (e.g. `usePublicCourses`, `useAdminEnquiries`).
- **CSS Classes**: BEM-inspired `.ewa-*` prefix for core layout, Tailwind utility classes for UI elements.

---

## 4. Security Rules & Boundaries

1. **Password Hashing & Storage**:
   - Always use Django's PBKDF2/Argon2 password hashers. Never store plain text passwords.
   - Passwords must be excluded from all serializers, logs, error traces, and API responses.
2. **Secrets & Credentials**:
   - Never commit `.env`, live API keys, Sentry live auth DSNs, Razorpay secrets, Brevo keys, or database passwords.
   - Production settings must refuse startup if `DJANGO_DEBUG=False` and `DJANGO_SECRET_KEY` is missing or set to the development fallback.
3. **Role-Based Access Control (RBAC)**:
   - **Admin (Owner)**: Full access to the academy platform (enrolments, courses, materials, fees, payments, student accounts, system audit, CMS, notices, attendance).
   - **Student**: Access only to their own profile, approved course enrollments, assigned course materials, class links, notices, and personal learning/AI practice tools.
   - **Public / Unauthenticated**: Public website, course list (names, topics, descriptions), gallery, testimonials, contact/demo enquiry forms.
   - *Extensibility*: Permission architecture uses DRF permission classes (`IsAcademyAdmin`, `IsStudentPasswordCurrent`, etc.) rather than hardcoded view checks, allowing a Teacher role to be introduced in a future phase without rewriting permission logic.
4. **Course Fee Privacy**:
   - `Course.fee` and payment details are strictly restricted to Super Admin / Admin roles.
   - Public and Student serializers must completely omit `Course.fee`.
5. **Protected Media & Materials**:
   - Course material files must never be stored in publicly accessible static or media web directories.
   - Downloads must be gated behind authentication and verified approved enrollment checks.
6. **Input Validation**:
   - Frontend validation with Zod to provide immediate user feedback.
   - Backend validation with Django Rest Framework serializers as the final authority.
7. **Rate Limiting & Lockout**:
   - Student and Admin logins must enforce a maximum of 5 failed attempts within 5 minutes, triggering a 1-hour account lockout.
   - AI endpoints must enforce strict per-student daily limits (e.g. 20 requests/day) and a global monthly cost cap.

---

## 5. Automated Testing Rules

Every feature, API endpoint, and critical user flow **must have automated tests**:
1. **Never ship code without tests**: No PR or phase module is considered complete without passing automated tests.
2. **Backend**: Unit tests in Django verifying model logic, permissions, serializers, and endpoint response codes.
3. **Frontend**: Playwright browser tests verifying rendering, form validations, navigation, and access control.
4. **Regression Gate**: Every phase change must pass `python manage.py test website`, `npm run typecheck`, and `npm run build` with zero errors.
