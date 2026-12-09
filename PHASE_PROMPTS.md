# English World Academy – Phase Prompts

Always read CLAUDE.md and PROJECT_PROGRESS.md before starting.

Execute only the phase explicitly approved by the user.

## Phase 1 – Audit

Read-only project inspection.

Create:
- PROJECT_AUDIT.md
- IMPLEMENTATION_ROADMAP.md
- TECH_STACK_RECOMMENDATIONS.md
- VERIFIED_INFORMATION_REQUIRED.md

No application source, configuration, migrations or database modifications.

Status: Completed.

## Phase 2 – Security and Architecture

Create branch phase-2-security.

Implement:
- Admin-created student account workflow.
- Authentication and session security.
- Super Admin, Admin and Staff backend permissions.
- Student data isolation.
- API permission checks.
- Audit logging.
- Environment and secret protection.
- Public form and authentication abuse protection.
- Resource-fee access restricted to authorized administrators.

Important:
Preserve course fee functionality. Do not remove Course.fee or its existing records.

Students and public visitors must not access resource-fee information.

Do not implement private internal payment records.

Preserve existing Module 3 functionality.

Run relevant tests. Update PROJECT_PROGRESS.md. Commit and stop.

## Phase 3 – CMS and Public Website

Create branch phase-3-cms.

Implement:
- Dynamic homepage content.
- About page.
- Courses.
- Gallery.
- Contact details.
- Navigation and footer.
- FAQs.
- Reviews with visitor consent and admin moderation.
- Draft, preview and publishing.
- Revision history and restoration.
- Image uploads and secure validation.
- Privacy policy page.

Public content must update without a React rebuild.

Never expose resource fees publicly.

Preserve existing course fee functionality.

Run tests, update progress and commit. Stop.

## Phase 4 – Student Portal

Create branch phase-4-student.

Implement:
- Admin-created student accounts.
- Temporary password.
- Mandatory first-login password change.
- Login and logout.
- Password reset.
- Email-change verification.
- Student dashboard.
- Profile.
- Assigned courses.
- Attendance.
- Protected study materials.
- One active registered device.
- Admin device reset and recovery.
- Notices.
- Account security.

Students must never access resource fees, private admin remarks or other students' records.

Preserve existing course fee functionality.

Run tests, update progress and commit. Stop.

## Phase 5 – Admin Portal

Create branch phase-5-admin.

Implement or improve:
- Dashboard.
- Student management.
- Enrollment management.
- Course management.
- Offline admissions.
- Attendance.
- Study material management.
- Resource-fee management (authorized administrators only).
- Notices.
- Gallery.
- Reviews.
- Enquiries.
- Reports.
- Staff permissions.
- Device reset management.
- Audit logs.

Do not implement private internal payment records unless the user later approves them.

Preserve existing Module 3 functionality.

Run tests, update progress and commit. Stop.

## Phase 6A – AI Chatbot and Email

Create branch phase-6a-ai-email.

First compare LLM providers:
- Quality.
- Speed.
- Pricing.
- Free tier.
- Privacy.
- Integration complexity.

Recommend a cost-effective provider and WAIT for user approval.

After approval implement:
- Approved academy knowledge base.
- RAG where appropriate.
- Chatbot.
- Enquiry handoff.
- Prompt-injection protection.
- Per-visitor rate limits.
- Monthly cost cap.
- Spam protection.
- Email flows.

Email provider remains MOCK MODE ONLY until the user selects a provider and supplies credentials.

Do not claim real email delivery without successful verification.

Run tests, update progress and commit. Stop.

## Phase 6B – Final Testing and Deployment

Create branch phase-6b-release.

Implement:
- Final security audit.
- Backend tests.
- Frontend tests.
- Playwright tests where practical.
- Production build.
- Backup and recovery strategy.
- Retention policy.
- Monitoring and logging.
- Deployment instructions.
- Admin usage guide.
- Environment variable template.
- Legal review checklist.

Docker and CI/CD are not approved. Do not implement them without user approval.

Verify all four project areas.

Report actual test results, limitations and remaining tasks.

Update PROJECT_PROGRESS.md, commit and stop.

## Context recovery

When resuming:
1. Read CLAUDE.md.
2. Read PROJECT_PROGRESS.md.
3. Inspect only relevant changed files.
4. Identify the last approved task.
5. Do not repeat completed work.
6. Do not start another phase without approval.
