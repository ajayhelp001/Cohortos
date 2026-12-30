# Phase-to-panel map (2026-12-22)

## 2026-12-30 - Phase 1.3 password activation (Option B)

Student, Parent and Faculty use Create password with their academy, ID and registered mobile OTP. This owner decision supersedes automatic 24-hour password setup links for these roles, including legacy activation. Verified admissions awaiting a password now use the same flow as pending accounts. Existing parents retain their password. Forgot password is for previously activated accounts. Each action has a 60-second resend cooldown per account. Normal login uses a password. Live 2Factor delivery is deferred.


Source: `docs/CohortOS-Master-Build-Plan-2026-12-23.pdf`, sections 22-23. Section 22 overrides earlier phase-placement sections; section 23 controls UI ownership. The owner's later six-digit academy-scoped roll decision overrides the PDF's open prefix/year-format decision. A backend-only task adds no screen.

Latest owner route decision overrides the hidden Company URL in task 2.2: Company uses `/panel`, academy members use `/<unique-academy-code>`, and partner accounts use `/referral`. Privileged logins use password plus authenticator after enrollment; routine family/staff/faculty logins use password.

Phase 1 contains only 1.1-1.7. Phase 2 is company security/KYC/mail; Phase 3 plans/billing/referral; Phase 4 product depth; Phase 5 import/export/devices; Phase 6 hardening; Phase 7 company website. The older `DEVELOPMENT-PLAN.md` numbering, including "1.10 Results", is historical. Existing results/assessment work stays, but does not advance the updated phase gate.

Panel codes: Co = Company owner, Pt = Partner, Ad = Academy admin, St = Academy staff, Fa = Faculty, Su = Student, Pa = Parent.

| Task | Panels |
| --- | --- |
| 0.1-0.7 Security baseline | Backend only, protects all |
| 1.1 Institute type | Co, Ad, Fa |
| 1.2 Roll number and parent ID | Ad, St, Fa, Su, Pa |
| 1.3 Verified registration | Ad, St, Su, Pa |
| 1.4 Login | Ad, St, Fa, Su, Pa |
| 1.5 Activation migration and tests | Ad, Su, Pa |
| 1.6 Staff roles and permissions | Ad, St |
| 1.7 Programs, discount, installments | Ad, St, Su, Pa |
| 2.1 Authenticator login | Co, Pt, Ad |
| 2.2 Stable company URL and security | Co |
| 2.3 Reset authenticator | Co, Pt, Ad |
| 2.4 Mail sending | Co, Pt, Ad |
| 2.5 Academy registration and KYC | Co, Ad |
| 2.6 Audit log | Co |
| 2.7 Partner accounts | Co, Pt |
| 2.8 Manage everything | Co |
| 3.0 Plans, features, add-ons | Co, Ad, St, Fa, Su, Pa |
| 3.1 Pricing | Co, Ad |
| 3.2 Invoices | Co, Ad |
| 3.3 Credit packages and ledger | Co, Ad, Fa |
| 3.4 Buying credits | Co, Ad |
| 3.5 Referral and payouts | Co, Pt |
| 3.6 White label | Co, Ad, St, Fa, Su, Pa |
| 4.1 Test scale fix | Fa, Su |
| 4.2 Late admissions get tests | Su, Pa |
| 4.3 Paper list pagination | Ad, Fa |
| 4.4 Camera | Fa, Su |
| 4.5 Test improvements | Ad, Fa, Su, Pa |
| 4.6 Daily practice | Fa, Su, Pa |
| 4.7 Doubts | Fa, Su |
| 4.8 Installable app | Su, Pa |
| 4.9 Messages | Ad, St, Su, Pa |
| 4.10 Reports | Ad, St, Fa, Su, Pa |
| 4.11 Syllabus-linked classes | Ad, Fa, Su, Pa |
| 4.12 Counsellor and admission desk | Ad, St |
| 4.13 HR module | Ad, St, Fa |
| 4.14 Offline tests with OMR | Ad, Fa, Su, Pa |
| 4.15 Store | Ad, St |
| 4.16 Installment-linked access | Ad, St, Su, Pa |
| 5.1 Import wizard | Co, Ad |
| 5.2 Export | Co, Ad |
| 5.3 Offboarding | Co, Ad |
| 5.4 Biometric framework | Ad, St, Fa, Su, Pa |
| 5.5 Device pilot | Co, Ad |
| 6.1-6.8 Hardening and operations | Co, Ad; rest backend |
| 7.1 Company website | Co, Pt; public visitors use the website |

## Phase 3.0 implementation boundary (2026-12-30)

Phase 3.0 starts with the plan and feature-entitlement foundation. It does not collect subscription money or change an academy's access merely because a plan is being configured. Phase 2 remains on hold and Gate 2 is not declared complete; this work is a non-billing foundation and is not a production rollout approval.

- Define the Basic, Standard and Premium feature catalogue from the V3 plan table. Keep unapproved package boundaries out of the catalogue until the owner decides them. Represent included, eligible, optional, preview-only and blocked distinctly; do not treat a saved provider configuration as connected.
- Add versioned plan/add-on definitions and draft/preview/publish lifecycle under Company Owner control. Every published change must be attributable and auditable; publishing must not rewrite a customer's accepted price or past entitlement history.
- Resolve entitlements on the server from the academy's effective subscription assignment. Enforce them in APIs, queued work and exports as applicable; UI hiding is only a convenience. A downgrade preserves records but prevents new restricted actions and queued sends.
- Until a tenant has an explicit effective plan assignment, retain its current access behavior. Do not default existing academies to Basic or silently disable tests, exams, messaging or other modules. Plan assignment and billing activation require their later task and migration review.
- Keep rates, quotes, subscription invoices, payment collection, credit purchases and partner commission/payouts for Phase 3.1–3.5. Phase 3.0 must not enable a payment provider or make a paid API call.

Acceptance for the 3.0 foundation: Company Owner-only catalog writes; immutable published versions; tenant-scoped effective assignment lookup; explicit feature states; no cross-academy access; no access change for legacy unassigned academies; downgrade preserves historical data and blocks disallowed queued work; UI and API agree on the same entitlement source. Record migration, authorization, downgrade and mobile UI evidence before closing 3.0.

For student-facing fees, tests, results, progress, reports, syllabus, notices, ID-card validity and the PWA, build and test the matching parent view in the same task when listed above.

Phase 1.2 clarification: Company keeps its separate unique academy code (`Tenant.slug`); academy roll numbers are six-digit numeric strings unique within each academy. A roll can repeat in another academy. Every API lookup must include authenticated tenant scope. Academy registration previews the next roll; final allocation is transactional. CSV import can supply existing six-digit rolls and advances that academy's counter. Existing issued public IDs remain valid.
