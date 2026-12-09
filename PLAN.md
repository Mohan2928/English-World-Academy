# English World Academy – Master Implementation Plan (PLAN.md)

This phased roadmap outlines the architectural execution for **English World Academy**, moving from foundation through MVP launch, student experience, CMS, practice tools, AI tutoring, and enterprise hardening.

---

## Phase 1: Foundation
*Goal: Rock-solid core architecture, authentication, RBAC (Admin, Student, Public), automated testing, security lockout, and Render/DigitalOcean deployment readiness.*

### Module 1.1: RBAC & User Identity Audit (Admin, Student, Public)
- **What it does**: Audits and verifies existing role-based access control for `Admin` (the academy owner with full access), `Student` (authenticated learner with restricted access to their enrolled courses), and `Public` (unauthenticated visitors). Confirms permission classes operate cleanly and fixes any gaps without rebuilding working code.
- **Dependencies**: Django `contrib.auth`, DRF `BasePermission`, PostgreSQL.
- **Acceptance Criteria ("Done Means...")**:
  - Permissions are cleanly structured using DRF permission classes (`IsAcademyAdmin`, `IsStudentPasswordCurrent`, etc.) so future roles (such as Teacher) can be added later without rewriting endpoint permissions.
  - Role checks verify that unauthenticated visitors and students cannot access administrative endpoints (returns HTTP 401/403).
  - Admin users have full access to manage courses, enrollments, materials, enquiries, reviews, and audit logs.
  - Automated test suite tests all role boundaries and passes with 100% success.
- **Risks**: Regression in existing working permissions; mitigate by auditing and writing non-destructive regression tests first.

### Module 1.2: Authentication, Session Security & Brute-Force Lockout
- **What it does**: Enforces secure session management (`HttpOnly`, `SameSite=Lax`, CSRF protection) and locks accounts after 5 failed login attempts for 1 hour across student and admin portals.
- **Dependencies**: `website/security_lockout.py`, `LoginAttemptTracker`.
- **Acceptance Criteria ("Done Means...")**:
  - Valid student/admin credentials log in and receive secure session cookies.
  - 5 consecutive failed logins block subsequent attempts for 60 minutes with a friendly, security-conscious error.
  - Successful login resets the failure counter immediately.
- **Risks**: Blocking legitimate users due to IP collisions; mitigate by scoping attempts by username/identifier.

### Module 1.3: Transactional Email Foundations (Brevo) – Password Reset & Verification
- **What it does**: Configures Brevo transactional email delivery (API/SMTP) for password reset by email and email verification workflows before handling payments.
- **Dependencies**: Brevo API / SMTP credentials, Django email backend.
- **Acceptance Criteria ("Done Means...")**:
  - Password reset flow generates secure token, sends email via Brevo, and allows user to set a new password.
  - Email verification tokens confirm student email authenticity.
  - Fails gracefully with logged alerts if Brevo service is temporarily unreachable.
- **Risks**: Deliverability drops; mitigate with proper sender domain verification (SPF/DKIM/DMARC).

### Module 1.4: Core Database Models & Migration Integrity
- **What it does**: Audits existing normalized models for Courses, Enrollments, Course Materials, Enquiries, Reviews, and Audit Logs, verifying zero schema discrepancies or unapplied migrations.
- **Dependencies**: PostgreSQL 18.
- **Acceptance Criteria ("Done Means...")**:
  - `python manage.py check` passes with 0 issues.
  - All migrations apply cleanly from clean state.
  - Append-only `AuditLog` captures sensitive admin operations without logging passwords or secrets.
- **Risks**: Unintended schema breaks; mitigate with idempotent forward migrations.

### Module 1.5: Automated Database Backups & Tested Recovery
- **What it does**: Implements automated daily PostgreSQL database dumps and verifies the restoration procedure to guarantee disaster recovery.
- **Dependencies**: `pg_dump`, `pg_restore`, storage/cron.
- **Acceptance Criteria ("Done Means...")**:
  - Backup script dumps the database cleanly with compression.
  - Restore script successfully restores dump into a test database with full data integrity.
- **Risks**: Silent backup failures; mitigate with exit code and file size threshold assertions.

### Module 1.6: Deployment Pipeline & Environment Configuration
- **What it does**: Configures production readiness for Render / DigitalOcean (Procfile / gunicorn, environment parsing, production secret guard, secure headers).
- **Dependencies**: `.env.example`, `settings.py`.
- **Acceptance Criteria ("Done Means...")**:
  - System refuses to start in production if `DJANGO_SECRET_KEY` is missing or default.
  - HTTPS redirection and secure cookie flags activate when `DJANGO_DEBUG=False`.
  - Static files collect cleanly via `whitenoise`.
- **Risks**: Misconfigured CORS/CSRF trusted origins blocking login on staging/production.

---

## Phase 2: Public Launch MVP
*Goal: Complete public website, official course catalog, online student registration, enrollment approvals, manual & Razorpay payments, legal terms, and admin basics.*

### Module 2.1: Public Website & Canonical 8-Course Catalog
- **What it does**: Renders responsive public pages: Homepage (3 featured courses preview, "View All Courses" link, testimonials, contact form, demo request modal) and `/courses` page (all 8 official courses with complete syllabus checklists, target audiences, and categories).
- **Dependencies**: React 19, Vite, Tailwind CSS 4, `coursesData.ts`.
- **Acceptance Criteria ("Done Means...")**:
  - Homepage displays exactly 3 featured courses in exact canonical order with compact, clean cards.
  - "View All Courses" button navigates to `/courses`, rendering all 8 official courses with complete topics.
  - `Course.fee` is completely concealed from public visitors.
- **Risks**: Content discrepancies; mitigate by keeping `coursesData.ts` and `serializers.py` synchronized.

### Module 2.2: Student Registration & Enrollment Workflow
- **What it does**: Allows students to register an account and submit enrollment requests for specific courses. Retains safety admin review step.
- **Dependencies**: `StudentProfile`, `CourseEnrollment`.
- **Acceptance Criteria ("Done Means...")**:
  - Student registers with name, email, phone, and password with Zod frontend validation.
  - Enrollment creates a `PENDING` enrollment record.
  - Admin receives notice and can approve, reject, or mark status.
- **Risks**: Spam registrations; mitigate by validating phone/email format and rate-limiting signup.

### Module 2.3: Payments – Manual Offline Tracking & Razorpay Integration
- **What it does**: Enables two payment workflows: 1) Admin manual fee payment logging (offline cash/bank transfer), and 2) Razorpay checkout with webhook verification for UPI, cards, and netbanking. Resolves `Course.fee` privacy by issuing single-use authenticated checkout quotes.
- **Dependencies**: Razorpay Python SDK, `Course.fee`, `EnrollmentPayment` model.
- **Acceptance Criteria ("Done Means...")**:
  - Authenticated single-use checkout quote endpoint securely returns fee to enrolled student without exposing fees publicly.
  - Razorpay webhook signature is cryptographically verified on backend; server is strict source of truth for payment status.
  - Idempotency checks prevent duplicate payments for the same enrollment.
  - Admin can log an offline payment with amount, reference, and date.
- **Risks**: Webhook spoofing or double-crediting; mitigate by cryptographic signature validation and idempotency keys.

### Module 2.4: Admin Portal Basics & Email Notifications
- **What it does**: Dedicated administrative dashboard for the owner to manage students, enrollments, course content, and receive alerts.
- **Dependencies**: Admin UI, Brevo email service.
- **Acceptance Criteria ("Done Means...")**:
  - Admin can approve/reject enrollments with one click, triggering notification email to student.
  - Admin can inspect contact/demo enquiries and log follow-up notes.
- **Risks**: Admin interface complexity; mitigate with clean, filterable tables.

### Module 2.5: Privacy Policy, Terms of Service & Parental Consent
- **What it does**: Public legal pages (Privacy Policy, Terms of Service) and mandatory parental/guardian consent checkbox for students under 18 during registration.
- **Dependencies**: Legal policy templates, Registration schema.
- **Acceptance Criteria ("Done Means...")**:
  - Privacy Policy and Terms of Service accessible in public footer.
  - Registration captures date of birth / minor status and records parental consent confirmation when under 18.
- **Risks**: Regulatory non-compliance; mitigate with standard Indian IT Act and digital data protection disclosures.

---

## Phase 3: Student Experience
*Goal: Rich student portal with class schedules, Zoom/Google Meet links, attendance tracking, protected course materials, and academy notices.*

### Module 3.1: Student Dashboard & Course Materials Hub
- **What it does**: Central student hub showing active course enrollments, progress, and approved-only downloadable course materials (PDFs, worksheets, audio, video links).
- **Dependencies**: `CourseMaterial`, `protected_media/`.
- **Acceptance Criteria ("Done Means...")**:
  - Enrolled student accesses materials exclusively for their approved courses.
  - Direct URL access to material file by unauthenticated/unapproved user returns HTTP 403/404.
  - Admin uploads and categorizes materials through the Admin portal.
- **Risks**: Unauthorized file sharing; mitigate by streaming media through Django authentication view rather than public static hosting.

### Module 3.2: Live Class Schedule & Meeting Links
- **What it does**: Displays upcoming class timings, Zoom / Google Meet join links, and batch details per course.
- **Dependencies**: `ClassSchedule` model, Student Portal UI.
- **Acceptance Criteria ("Done Means...")**:
  - Students see date, time, topic, and "Join Class" button for their batch.
  - Admin updates meeting links and timings from the portal without building custom video hosting.
- **Risks**: Expired or invalid links; mitigate with simple admin link validation and schedule status flags (Upcoming, Live, Completed).

### Module 3.3: Attendance & Student Notices
- **What it does**: Allows Admin to record student attendance per session; gives students visibility into their attendance percentage and academy-wide notices.
- **Dependencies**: `AttendanceRecord`, `Notice` models.
- **Acceptance Criteria ("Done Means...")**:
  - Admin marks present/absent per student per batch date.
  - Student dashboard displays attendance rate and active announcements.
- **Risks**: Admin UI friction; mitigate by providing single-click "Mark All Present" toggle.

---

## Phase 4: Content Management (CMS)
*Goal: Intuitive administrative CMS for managing reviews, gallery images, FAQ accordions, announcements, and enquiry resolution.*

### Module 4.1: Review Moderation & Social Proof CMS
- **What it does**: Admin interface to inspect submitted student reviews, approve for public display, reject, edit typos, or delete.
- **Dependencies**: `Review` model, Admin UI.
- **Acceptance Criteria ("Done Means...")**:
  - Unapproved reviews never appear on the public homepage.
  - Admin toggle immediately publishes or unpublishes reviews with instant TanStack Query cache invalidation.
- **Risks**: Inappropriate content; mitigate by requiring explicit approval before public display.

### Module 4.2: Gallery & Media Asset Management
- **What it does**: Upload academy photos, categorize by event/classroom, validate file types (JPEG, PNG, WEBP) and enforce a 5MB size limit with Pillow integrity checks.
- **Dependencies**: `Gallery` model, Pillow.
- **Acceptance Criteria ("Done Means...")**:
  - Non-image files or files >5MB are rejected with clear error messages.
  - Image gallery renders smoothly in responsive grid on public site.
- **Risks**: Large uncompressed images slowing page speed; mitigate with automatic thumbnailing or WEBP compression.

### Module 4.3: FAQ & Enquiry Management CMS
- **What it does**: Admin tools to manage dynamic FAQs on courses/homepage, and triage contact/demo enquiries with status tags (New, In Progress, Resolved) and internal notes.
- **Dependencies**: `FAQ`, `Contact` models.
- **Acceptance Criteria ("Done Means...")**:
  - Admin marks enquiry as resolved and records follow-up notes.
  - FAQs update without redeploying code.
- **Risks**: Orphaned enquiries; mitigate by filtering by "New" status by default.

---

## Phase 5: Learning & Practice Tools
*Goal: Admin-curated English learning tools for grammar, vocabulary, reading, listening, interactive quizzes, and student progress tracking.*

### Module 5.1: Grammar & Vocabulary Practice Modules
- **What it does**: Interactive exercises (fill-in-the-blanks, sentence correction, multiple choice, flashcards) organized by grammar topic and vocabulary level.
- **Dependencies**: `Exercise`, `Topic` models, React interactive quiz UI.
- **Acceptance Criteria ("Done Means...")**:
  - Student completes exercise and receives immediate explanation and score.
  - Admin creates exercises via Admin CMS with draft/published status (with optional AI draft assistance, reviewed before publishing).
- **Risks**: Static question fatigue; mitigate by organizing by specific official syllabus topics.

### Module 5.2: Reading Comprehension & Listening Tools
- **What it does**: Passage reading with comprehension questions, plus audio player for listening practice (audio stored in protected media).
- **Dependencies**: `ComprehensionPassage`, `AudioExercise` models.
- **Acceptance Criteria ("Done Means...")**:
  - Audio plays reliably across desktop and mobile browsers.
  - Questions validate student comprehension with immediate feedback.
- **Risks**: Audio buffering latency; mitigate by keeping audio snippets short and compressed.

### Module 5.3: Student Quizzes & Progress Tracking
- **What it does**: Timed quizzes simulating Banking, SSC, and State exam patterns. Tracks student completion history, accuracy rates, and streak counters.
- **Dependencies**: `QuizAttempt`, `StudentProgress` models.
- **Acceptance Criteria ("Done Means...")**:
  - Students see score breakdown, correct answers, and explanations upon submission.
  - Admin dashboard visualizes student performance analytics.
- **Risks**: Network drop during timed quiz; mitigate with client-side state caching in `localStorage`.

---

## Phase 6: AI Features (Tutor & Practice)
*Goal: AI-powered 24/7 English tutor for conversational practice, instant grammar explanation, and essay feedback, protected by strict cost caps.*

### Module 6.1: Provider-Agnostic AI Service Adapter (`AITutorService`)
- **What it does**: Abstract service layer supporting current Google Gemini models (`gemini-1.5-flash` / `gemini-2.0-flash`), swappable to OpenAI or Claude, with system prompts enforcing polite, educational, English-teaching persona.
- **Dependencies**: Google Gemini API SDK / HTTP Client.
- **Acceptance Criteria ("Done Means...")**:
  - Service handles API errors, timeouts, and rate limits gracefully.
  - Switching provider requires changing only one environment variable without rewriting frontend code.
- **Risks**: API key exposure or model downtime; mitigate by proxying all AI requests through backend with circuit breaker.

### Module 6.2: Quota Enforcement & Hard Monthly Circuit Breaker
- **What it does**: Enforces a maximum daily interaction limit per student [to be confirmed by owner] and a global monthly budget cap in INR [to be confirmed by owner].
- **Dependencies**: `AIUsageLog` model, Redis / PostgreSQL counters.
- **Acceptance Criteria ("Done Means...")**:
  - When student exceeds daily quota, system replies with a polite message: "Daily practice limit reached. Resets tomorrow."
  - When monthly budget cap is approached (90%), admin receives alert; at 100%, AI safely disables itself with zero billing overrun.
- **Risks**: Runaway billing; mitigate by pre-checking total monthly token count before dispatching prompt.

### Module 6.3: Grammar Correction & Writing Assistant
- **What it does**: Student pastes a paragraph or essay; AI provides sentence-by-sentence grammar suggestions, vocabulary enhancements, and CEFR level assessment.
- **Dependencies**: `AITutorService`, React Writing Assistant UI.
- **Acceptance Criteria ("Done Means...")**:
  - Output highlights errors in red, corrections in green, and explains the grammar rule clearly.
  - Admin can inspect AI-generated writing feedback in the admin portal.
- **Risks**: AI hallucinating grammar rules; mitigate with few-shot system prompt grounding rules in standard British/Indian English.

---

## Phase 7: Reports, SEO, Performance & Backups
*Goal: Production hardening, search engine optimization, automated backups, and performance monitoring.*

### Module 7.1: Reports, Attendance & Performance Analytics
- **What it does**: Generates enrollment reports, student attendance summaries, quiz completion metrics, and revenue summaries for the Admin.
- **Dependencies**: Django aggregate queries, CSV/Excel export.
- **Acceptance Criteria ("Done Means...")**:
  - Admin can export student attendance and enrollment logs to CSV.
  - Performance dashboards show active student engagement trends.
- **Risks**: Heavy aggregate queries on large datasets; mitigate with database indexing.

### Module 7.2: SEO, Social Meta Tags & Sitemap
- **What it does**: Generates dynamic XML sitemap (`/sitemap.xml`), OpenGraph/Twitter card meta tags for all 8 courses, and structured JSON-LD schema markup for educational organization and courses.
- **Dependencies**: Django sitemap framework, React Helmet / Vite HTML meta.
- **Acceptance Criteria ("Done Means...")**:
  - Google Structured Data testing tool validates Academy and Course schemas without errors.
  - WhatsApp and social media links generate rich course previews with images.
- **Risks**: Stale URLs in sitemap; mitigate by auto-generating sitemap from active courses.

### Module 7.3: Performance Optimization & Production Monitoring
- **What it does**: Route-level code splitting, asset caching headers, Sentry transaction tracing, query optimization (`select_related` / `prefetch_related`), and gzip/brotli compression.
- **Dependencies**: Sentry, WhiteNoise, Vite bundler.
- **Acceptance Criteria ("Done Means...")**:
  - Initial JS bundle size remains under 200KB gzipped.
  - Sentry captures uncaught frontend and backend exceptions with sanitized context (passwords/PII scrubbed).
- **Risks**: N+1 database queries degrading performance; mitigate by enforcing `select_related` in serializers.
