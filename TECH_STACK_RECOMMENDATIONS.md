# English World Academy – Technology Stack Recommendations (Phase 1 Output)

**Current foundation (retain):** React.js, JavaScript, Vite, Tailwind CSS v4, React Router; Python, Django 6, Django REST Framework, Django ORM, session auth, CSRF; PostgreSQL 18; Git/GitHub; Windows/VS Code dev.  
**Constraint:** Do not migrate to Next.js, Spring Boot, FastAPI, microservices, Redis, or Kubernetes without clear technical justification. Do not add technology for popularity.

For each proposal below: **why needed**, **problem solved**, **compatibility**, **cost/free-tier limits**, **complexity**.

---

## 1. TypeScript (gradual adoption)
- **Why needed:** Growing React/admin surface (students, enrollments, future modules) increases refactor and integration risk.
- **Problem solved:** Catches type/contract errors at build time (API payloads, props/state), improves maintainability and IDE support.
- **Compatibility:** Works with Vite/React/Tailwind; can be introduced incrementally (`.ts/.tsx` alongside `.jsx`) without rewriting working JS.
- **Cost/free-tier limits:** No licensing cost.
- **Complexity:** **Medium** (tooling/types for existing code, API typing discipline). Recommend gradual, module-by-module adoption.

## 2. TanStack Query (React Query)
- **Why needed:** Admin/public pages perform manual fetch/loading/error/cache handling and post-mutation refreshes.
- **Problem solved:** Standardizes server-state caching, retries, pagination/search query keys, invalidation after mutations (approve/reject/deactivate), and reduces duplicated fetch logic.
- **Compatibility:** Fits React SPA with existing REST/JSON + session/CSRF; no backend changes required.
- **Cost/free-tier limits:** Open source, no cost.
- **Complexity:** **Low–Medium** (introduce per feature; coexist with current fetch patterns during migration).

## 3. OpenAPI/Swagger (DRF schema + UI, e.g. drf-spectacular)
- **Why needed:** Multiple consumers (React SPA, template flows, future integrations) and growing admin/student APIs increase contract ambiguity.
- **Problem solved:** Documents endpoints/auth/permissions/request-response shapes; aids review for sensitive-field exposure (e.g. fees/remarks) and client integration.
- **Compatibility:** Integrates with Django REST Framework; can be added without changing API behavior.
- **Cost/free-tier limits:** Open source tooling; no runtime cost.
- **Complexity:** **Low** (basic setup) to **Medium** (accurate schemas/annotations across all views/serializers).

## 4. Vitest + React Testing Library
- **Why needed:** Frontend currently has no automated component/integration tests despite critical admin workflows.
- **Problem solved:** Regression protection for forms, tables, dialogs, routing guards, and API-integration behavior in the Vite/React app.
- **Compatibility:** Native fit for Vite ecosystem; complements (not replaces) Django tests.
- **Cost/free-tier limits:** Open source; CI minutes depend on GitHub plan (free tier available with limits).
- **Complexity:** **Low–Medium** (initial setup/mocks for fetch/CSRF/auth contexts).

## 5. Playwright (end-to-end tests)
- **Why needed:** Critical cross-stack flows (admin login, student management, enrollment approval, CSRF/session behavior, route protection) benefit from browser-level verification.
- **Problem solved:** Catches integration regressions that unit/API tests miss (routing, UI state, real interactions).
- **Compatibility:** Runs against local/dev deployments of Django+React; independent of framework choice.
- **Cost/free-tier limits:** Open source; browser binaries/download time in CI; GitHub Actions free-tier minutes/storage limits apply.
- **Complexity:** **Medium** (test environment orchestration, stable selectors/test data). Adopt selectively for highest-value flows.

## 6. Pytest + pytest-django (alongside/unifying existing Django tests)
- **Why needed:** Test suite is growing (69+ website tests) and future modules need clearer fixtures/parametrization.
- **Problem solved:** More expressive tests/fixtures, easier targeting/markers, improved readability and CI reporting; can coexist with Django `TestCase`.
- **Compatibility:** Fully compatible with Django/DRF and existing tests.
- **Cost/free-tier limits:** Open source.
- **Complexity:** **Low–Medium** (configuration and gradual migration/conventions).

## 7. Docker (dev/prod parity)
- **Why needed:** Windows/local env differences, PostgreSQL 18 dependency, and prod-config guards (`manage.py check` env requirements) complicate consistent setup.
- **Problem solved:** Reproducible environments for app + Postgres, simpler onboarding/CI, closer dev-prod parity.
- **Compatibility:** Works with current Django/React/Postgres stack; no application rewrite.
- **Cost/free-tier limits:** Docker tooling free for many use cases; hosting costs vary by provider (out of scope here).
- **Complexity:** **Medium** (Dockerfiles/compose, volumes, secrets handling, static/media strategy).

## 8. GitHub Actions (CI)
- **Why needed:** No automated pipeline observed; regressions and policy violations (e.g. accidental fee exposure) should be caught early.
- **Problem solved:** Runs lint/build/tests (`manage.py check` with test env vars, Django tests, frontend build/lint, optional Vitest/Playwright) on PRs/branches.
- **Compatibility:** Native to GitHub; supports Python/Node/Postgres services.
- **Cost/free-tier limits:** Free tier includes limited minutes/storage for private repos (plan-dependent); public repos generally generous. Monitor usage.
- **Complexity:** **Low–Medium** (workflow authoring, caching, secrets for test DB).

## 9. Transactional email service (provider TBD; use mock/test mode initially)
- **Why needed:** Target flows require secure credential delivery, first-login/password changes, and email-change verification (when credentials and policy are finalized).
- **Problem solved:** Reliable outbound email with templates/logging controls; avoids ad-hoc SMTP fragility.
- **Compatibility:** Integrates via Django email backend/API SDK; must not log secrets/tokens.
- **Cost/free-tier limits:** Varies by provider (many offer limited free tiers/monthly quotas). **Do not claim delivery without real credentials and successful tests.**
- **Complexity:** **Medium** (provider setup, domain/auth records, bounce/observability, secure token flows).

## 10. LLM API with RAG (only if justified) + pgvector (optional)
- **Why needed:** Proposed AI chatbot must answer only from approved academy information with abuse/cost controls.
- **Problem solved:** Grounded responses over curated knowledge; pgvector can support semantic retrieval inside PostgreSQL if needed.
- **Compatibility:** Django backend can orchestrate retrieval and provider calls; PostgreSQL extension support required for pgvector (hosting-dependent).
- **Cost/free-tier limits:** LLM usage is **pay-per-use** (provider-dependent), can incur ongoing costs; pgvector is open source but requires compatible managed DB/ops. Requires **monthly cost cap** and rate limits per business rules.
- **Complexity:** **High** (data curation, prompt-injection defenses, evaluation, monitoring, privacy/cost governance). Recommend only after clear justification, approved knowledge base, and safeguards.

## 11. Private object storage (for private learning materials)
- **Why needed:** Private files must be stored outside public media and served only via authorized backend checks.
- **Problem solved:** Scalable, access-controlled storage separation from public gallery/course images; supports signed/mediated access patterns.
- **Compatibility:** Django can integrate via storage backends; local dev can use filesystem with same authorization layer.
- **Cost/free-tier limits:** Provider-dependent (free tiers/egress costs vary). Evaluate against self-hosted/private disk options.
- **Complexity:** **Medium** (configuration, secure URL strategy, backups/retention, migration of existing media patterns).

## 12. Logging and monitoring
- **Why needed:** Production operations, security auditing, and abuse detection require observability without leaking sensitive data.
- **Problem solved:** Structured logs, error tracking, and basic metrics/alerts for availability and suspicious activity.
- **Compatibility:** Django/Python ecosystem supports standard logging; can integrate external services or self-hosted stacks.
- **Cost/free-tier limits:** Ranges from free/self-hosted to paid SaaS tiers with event/retention limits.
- **Complexity:** **Low–Medium** (baseline structured logging) to **Medium** (centralized monitoring/alerting).

---

## Recommendations summary (priority)
- **Adopt soon (low/medium complexity, high value):** `.gitignore`/`.env.example` hygiene (process), OpenAPI docs, GitHub Actions CI, Vitest+RTL for new/critical UI, Pytest conventions, baseline logging.  
- **Adopt when scaling workflows:** TanStack Query, gradual TypeScript, Playwright for key E2E paths, Docker for parity.  
- **Adopt only with explicit justification/readiness:** Transactional email (needs credentials/tests), private object storage (needs access model), LLM/RAG+pgvector (needs approved content, cost caps, security controls).

*End of TECH_STACK_RECOMMENDATIONS.md*