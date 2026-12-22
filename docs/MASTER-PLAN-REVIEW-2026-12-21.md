# CohortOS master build plan review — 21 December 2026

Source: [Master build plan (30 pages)](CohortOS-Master-Build-Plan-2026-12-21.pdf). Reviewed alongside the existing schema, security implementation and development progress. The new plan governs future task order. Earlier documents remain available for historical evidence and compatible product decisions. This review records status and open decisions; no implementation or migration is part of the review.

## Current implementation

| Area | Status from repository and recorded checks |
|---|---|
| Login, shared responsive UI, branding, role workspaces and public IDs | Existing working foundation; authentication changes required by phases 0–2 |
| Enquiries, admissions, student/guardian records, ID cards | Implemented locally; verified mobiles, email-optional identity and onboarding need phase 1 |
| Academic years, programs, batches, subject/faculty assignments, timetable | Implemented, including multi-subject teaching plans, batch dates and conflict checks |
| Faculty syllabus | Basic planning and progress implemented; detailed timetable-linked completion in 4.11 |
| Attendance and fee management | Existing foundation, manual collection, receipts and refunds; production integrations pending |
| Tests, exams, credits and results | Core workflows implemented locally; advanced assessment formats, large-scale performance, durable camera signaling and commercial credit purchase pending |
| Company administration | Basic academy management exists; KYC, partner, subscription billing, credit purchases and payouts need phases 2–3 |
| Registration console errors | Both registration success paths recorded as verified at 320 and 1280 px on 21 December, with isolated security suite and build passing |
| Security | Existing tenant/role checks, cookie sessions, audit and restore rehearsal; production security gate remains open |

## New phase order

| Phase | Scope | Review status |
|---|---|---|
| 0 | Security baseline | 0.1–0.7 complete locally |
| 1 | JEE/NEET configuration and student/guardian onboarding | Partial existing foundation |
| 2 | Privileged authentication, academy onboarding, KYC and partners | Partial existing foundation |
| 3 | Subscription billing, credit packages, payment and commission ledger | Major work pending |
| 4 | JEE/NEET exam and learning depth, syllabus-linked timetable | Partial existing foundation |
| 5 | Imports, approved export and offboarding | Partial existing student CSV capability |
| 6 | Production deployment, recovery, monitoring and independent review | Pending production validation |
| 7 | Public company website and lead/referral funnel | Last phase |

## Phase 0 — next development sequence

- 0.1 Complete locally: real client IP through the trusted loopback proxy, spoofed forwarding header rejection and separate rate-limit buckets. Production proxy configuration remains a deployment gate.
- 0.2 Complete locally: durable OTP challenges and rate buckets with keyed hashes, expiration, atomic attempts, restart-safe limits and scheduled cleanup. Additive migration 202612210003_durable_auth applied and verified.
- 0.3 Complete locally: production nonce CSP, security headers, dedicated camera-permitted attempt document, and disabled production source maps. Production TLS and provider-specific checkout policy need their deployment/integration gates.
- 0.4 Complete locally: actual production startup rejects mock OTP/payment flags, demo academies and seeded owner, and unsafe saved OTP modes. Explicit local-only seed guards and reserved academy slugs verified using disposable production-process tests.
- 0.5 Complete locally: generic unexpected errors, request IDs, sanitized validation, structured API diagnostics and proxy error redaction. Forced failure, frontend error reference and full regression checks passed.
- 0.6 Complete locally: restricted runtime, migration and backup accounts; root/excess-grant refusal; protected credentials; loopback-only XAMPP and local-only phpMyAdmin. Fresh production-key generation verified, with actual production credentials and private hosting applied at deployment.
- 0.7 Complete locally. `npm run release:check` passed after `npm ci` in a clean source copy, with zero reported npm vulnerabilities, production header checks, fresh migration replay and the full isolated API security suite.

## Implementation decisions to reconcile before their phases

- Phase 1: JEE, NEET and JEE_NEET are the supported onboarding types. Schools are deferred. Student/guardian email is optional, verified mobile mandatory, and password setup links are one-time and expiring. Existing identities must survive migration. Shared mobile alone must never merge accounts.
- Phase 2: The new plan reintroduces TOTP for company, partner and privileged institute accounts. This changes the earlier SMS-only privileged-login decision. Preserve owner recovery and test enrollment/cutover before enabling. Resolve pre-activation KYC with narrowly scoped onboarding access while normal academy workspace access requires ACTIVE status.
- Phase 3: One configurable software rate per student per month, daily active-student counts, first-month discount and separate exam credit packages. Confirm how earlier Basic/Standard/Premium entitlements and Basic WhatsApp exclusion map to the new rate model. Welcome credits are one-time and configurable, default 2,000. One completed or automatic submission consumes one credit, and capacity must be reserved before scheduling.
- Phase 3: Confirm package pricing, commission eligibility for credit purchases, commission duration, discounted-month basis, invoice grace period, company gateway and AutoPay behavior. The earlier confirmed company gateway was Cashfree; this plan proposes Razorpay pending confirmation. Institute fee payment and company subscription payment remain distinct. Commission is a separate payout ledger after verified collection, subject to confirmed business rules.
- Phase 2/3: Confirm GST/accountant treatment and document retention prior to collecting KYC or issuing live tax invoices. Do not expose identity documents or payout account details in logs or unrestricted responses.
- Phase 1/4: Confirm SMS-first versus WhatsApp OTP rollout. Existing provider decisions are 2Factor SMS and MSG91 WhatsApp with plan-based access. No paid calls during development.
- Phase 4: New target of 300 concurrent exam candidates requires measured load testing; camera remains live-only with no recorded footage. Syllabus planning remains faculty-owned, with admin monitoring/corrections; syllabus-linked class completion is task 4.11.
- Phase 6: Validate offsite encrypted backups and actual restore objectives, production monitoring and independent security review before real institute data.

## Delivery gates

For each task, enforce backend tenant, role and record permissions, verified identity and safe payment state transitions. Use additive Prisma migrations with data-preserving upgrade rehearsal. Run `npm run check` and `npm run test:security`, record task IDs and evidence in the progress and changelog files, and verify responsive UI for affected workflows. Preserve existing XAMPP MariaDB data and the local Windows development environment. No production readiness claim until the relevant gates pass.
