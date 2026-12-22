# CohortOS — Intelligent Coaching Operating System

**[Start here - portal logins, file map and component examples](docs/START-HERE.md)** | [Phase tracker](docs/DEVELOPMENT-PLAN.md)


> **Existing Windows workspace** Use [Database recovery and migrations](docs/DATABASE-RECOVERY.md) and [current progress](docs/DEVELOPMENT-PROGRESS.md). XAMPP MariaDB runs on localhost port 3306. The dedicated database accounts are provisioned. Use `npm run db:deploy` for reviewed migrations and `npm run dev` to start the app.

The original v0.1 starter has evolved through subsequent development phases. See the [current master plan review](docs/MASTER-PLAN-REVIEW-2026-12-21.md) and [development progress](docs/DEVELOPMENT-PROGRESS.md) for verified functionality and remaining release gates. This installation remains a local development environment. Production deployment and real student data require the remaining security and operational gates.

## Original starter functionality (historical)

- Next.js/React/TypeScript application, responsive dashboard, sidebar, drawers, restrained CSS transitions, Tailwind tooling and shared tenant theme.
- NestJS API with Prisma/MySQL model, sample accounts for two independent tenants, signed HTTP-only session cookie and server-side membership/role checks.
- Platform owner: create academy and its initial administrator, list academies.
- Academy super admin: register student and a new guardian in one transaction, create batches, list students/batches/results/attendance/resources, change display name, tagline, two colors and optional HTTPS logo URL, preview and persist changes. Branding loads for all four roles on login/refresh; browser title updates. Tenant slug selects academy on login. No custom domain mapping yet.
- Faculty: read assigned-batch students, resources, results and attendance.
- Student: read own results, attendance and assigned resources. Parent: read verified-by-admin-linked child's records. Seeded records are fictional; no real biometric devices are connected.
- Admin-only integration configuration: save/delete a provider label, API key, secret and environment, encrypted using AES-256-GCM; return metadata only. **No provider is connected**: this is not an adapter implementation, credential validation or sync engine. Never store production secrets in this development version.
- Audit entries for implemented administrative mutations; bounded list queries and simple client filters. Read/access-control smoke test supplied (not run).

## Requirements

Node.js 22+, npm, and XAMPP MariaDB on Windows. Default ports are frontend 3000, API 4000 and local MariaDB 3306. Use `localhost` consistently in the browser for local cookie/origin checks.

## Setup (Windows PowerShell)

For the existing installation, start XAMPP MySQL and run from the project directory:

```powershell
npm install
npm run db:generate
npm run db:deploy
npm run dev
```

Open http://localhost:3000. For a new local installation, use `npm run setup:env`, create an empty schema through the authorized local database administrator, and follow the [database provisioning instructions](docs/DATABASE-RECOVERY.md). Keep environment credentials private. Seed only an explicitly authorized disposable demo database.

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

## Original prototype scope (historical)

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

The local API and MariaDB bind to loopback. Set `APP_ORIGIN` to the approved web origin. The application uses a restricted database account, checks its grants at startup, and persists OTP challenges and rate limits in MariaDB. Secure cookies activate in production mode, which requires HTTPS. Production deployment and independent security validation remain release gates.
