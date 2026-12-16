# CohortOS — Intelligent Coaching Operating System

**[Start here - portal logins, file map and component examples](docs/START-HERE.md)** | [Phase tracker](docs/DEVELOPMENT-PLAN.md)


> **Existing Windows workspace** Use [Database recovery and migrations](docs/DATABASE-RECOVERY.md) and [current progress](docs/DEVELOPMENT-PROGRESS.md). XAMPP MariaDB runs on 3306. Skip legacy Docker setup, db push and seed instructions below for this installation.

**v0.1 development foundation / unverified runtime.** This is an original source-code starter, not a finished ERP or a production deployment. It implements a database-backed vertical slice of the earlier 33-section master specification. The npm registry was unavailable in the creation environment, so package installation, Prisma schema validation/generation, compilation with real dependencies, migrations, browser checks and the smoke suite must be run locally. No lockfile was generated. Do not use real student data or live API secrets until those checks and production security work are complete.

## Included source functionality

- Next.js/React/TypeScript application, responsive dashboard, sidebar, drawers, restrained CSS transitions, Tailwind tooling and shared tenant theme.
- NestJS API with Prisma/MySQL model, sample accounts for two independent tenants, signed HTTP-only session cookie and server-side membership/role checks.
- Platform owner: create academy and its initial administrator, list academies.
- Academy super admin: register student and a new guardian in one transaction, create batches, list students/batches/results/attendance/resources, change display name, tagline, two colors and optional HTTPS logo URL, preview and persist changes. Branding loads for all four roles on login/refresh; browser title updates. Tenant slug selects academy on login. No custom domain mapping yet.
- Faculty: read assigned-batch students, resources, results and attendance.
- Student: read own results, attendance and assigned resources. Parent: read verified-by-admin-linked child's records. Seeded records are fictional; no real biometric devices are connected.
- Admin-only integration configuration: save/delete a provider label, API key, secret and environment, encrypted using AES-256-GCM; return metadata only. **No provider is connected**: this is not an adapter implementation, credential validation or sync engine. Never store production secrets in this development version.
- Audit entries for implemented administrative mutations; bounded list queries and simple client filters. Read/access-control smoke test supplied (not run).

## Requirements

Node.js 22+, npm, Docker Desktop (or local MySQL 8.4). On Windows, PowerShell or Git Bash works. Default ports: frontend 3000, API 4000, MySQL host 3307. Use `localhost` consistently in the browser for local cookie/origin checks.

## Setup (Windows PowerShell)

From the extracted project directory:

```powershell
npm install
Copy-Item apps/api/.env.example apps/api/.env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Open `apps/api/.env` and set `JWT_SECRET` and `INTEGRATION_KEY` to the two different generated values. Set `DEMO_PASSWORD` to a private local password of at least 12 characters. Do not commit this file. If using MySQL directly rather than Docker, create a database and user and update `DATABASE_URL`.

```powershell
docker compose up -d
# Wait for MySQL to become healthy (docker compose ps)
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```

Open http://localhost:3000 . `db:push` is for this local prototype only. Before production, adopt reviewed Prisma migrations and database release procedures. Seed is idempotent for demo fixtures; changing the environment password does not reset already-seeded passwords.

## Demo accounts

Use the password you set in `.env` before seeding. Academy slug `demo`:

| Workspace | Email |
|---|---|
| Academy Super Admin | admin@demo.test |
| Faculty | faculty@demo.test |
| Student | student@demo.test |
| Parent | parent@demo.test |
| Platform Owner (slug `platform`) | owner@cohortos.test |

Second tenant: slug `apex`, `admin@apex.test`, `faculty@apex.test`, `student@apex.test`, `parent@apex.test`.

### Validate locally

```powershell
npm run build
# With dev servers running, in another PowerShell:
$env:DEMO_PASSWORD = 'your-local-seed-password'
node tests/smoke.mjs
```

Use Super Admin Settings to change branding, then sign out and sign in as student or parent to verify inheritance. Verify another tenant retains independent branding. Create a new batch and register a student/guardian, then test their logins. Use dummy integration values only.

## Scope still to implement

| Area | Current state / next step |
|---|---|
| Multi-tenancy | Basic membership scopes and composite tenant references; full adversarial isolation review, tenant-aware queues/cache/storage, domain verification, entitlements, branches and billing pending. |
| Authentication | Password and cookie JWT, local in-memory throttling; OTP, MFA, session revocation, password reset, verified guardian activation, invitations, credential lifecycle and distributed throttling pending. |
| Branding | Name, logo URL, tagline and colors; secure logo upload, contrast validation, favicon, PWA manifest, document templates, font presets, custom domains and revision history pending. |
| Integrations | Generic encrypted settings only. Implement and test specific ADMS/device adapters, OMR imports, Razorpay/Cashfree webhooks, WhatsApp, SMS, email, AI, object storage, secret rotation and connection health. |
| Academics | Basic batch + read views. Timetables, syllabus, DPP workflow, uploads, assignments, doubts, test creation, question banks and online exams pending. |
| Attendance and results | Read demo records only. Event ingestion, device mapping, correction, scoring, ranking, publishing, reporting and analytics pending. |
| Finance | Fees, invoices, installments, reconciliation, refunds and payments pending. |
| Automation | Redis/BullMQ workers, scheduled reports, notification delivery, event outbox, workflow builder, retry policies pending. |
| User experience | Responsive core UI; full screen set, accessibility review, dark mode, Hindi localization, PWA and mobile usability testing pending. |
| Production | Dependency audit and lockfile, CI/CD, HTTPS, observability, backups, privacy/consent assessment, security review, load testing, failover and operational controls pending. |

## Architecture

`apps/web`: Next.js user interfaces, reverse proxy path `/backend/*` for same-origin API. `apps/api`: NestJS controllers and shared authorization functions, Prisma schema and local seed. A modular service split and worker package should be introduced as additional vertical slices are implemented. This early API is intentionally compact; do not mistake it for the final modular-monolith architecture.

The local API binds to loopback. Set `APP_ORIGIN` to the actual approved web origin; the application rejects mutating requests from a different origin. Secure cookies activate in production mode, which requires HTTPS. A production deployment requires further hardening. The demo rate limiter is process-local and reverse-proxy clients may share a bucket. Uploaded/external media policy, consent, secure invitation flows, accessibility contrast checks and comprehensive authorization tests are required before launch.
