# Phase plan

Use the 19-page v2 PDF with v2.1 amendments. Estimates are planning ranges. Review gates against evidence. Start each slice with a short user story, screen states, permissions, data changes, edge cases and click budget. Include migration, validated API, audit, UI, tests, documentation and staging demo as applicable.

## Work tracker • 16 December 2026

[Portal links and code map](START-HERE.md) · [Implementation evidence](DEVELOPMENT-PROGRESS.md) · [Business rules](CohortOS-V3-Master.md)

**Current phase 1. Next feature 1.9.** Existing screens and isolated tests count as local evidence only. Resolve open foundation issues before live onboarding. The numbered tasks below subdivide the three approved phases. The release gates below remain mandatory.

### Phase 1 • Pilot work queue

| Task | Area | Current state | Completion check |
| --- | --- | --- | --- |
| 1.1 | Login | Local UI available | Test invalid credentials, activation, recovery and accessible keyboard flow on supported devices. |
| 1.2 | Management and dashboard | Role views and charts available | Compare totals to filtered source records for both academies. Include empty and error states. |
| 1.3 | Shared UI | Components separated | Check all role layouts, validation, reduced motion, theme contrast and dialog overflow. |
| 1.4 | Database and security | Partial | Complete verified host routing, membership and file checks, automated backup schedule, restore timing and CI. Git intentionally absent in this workspace. |
| 1.5 | IDs and login | Local flow tested | Confirm SMS delivery, owner access, migration and first sign-in expiry/reissue before production. |
| 1.6 | Admissions and student records | Core flows tested | Review remaining pilot cases for imports, guardians, staff access, transfers and ID cards. |
| 1.7A | Academic setup | Local creation and linking tested | Create academic year, programs, subjects and batch relationships. Reject duplicates and foreign academy references. |
| 1.7B | Faculty | Local registration, assignment and access tested | Issue FID, assign faculty by subject and batch, restrict rosters, verify reassignment and revocation. |
| 1.7C | Weekly timetable | Verified locally | Handle recurring periods, holidays and overlapping teacher or batch slots. Verify faculty, child and parent views. |
| 1.8 | Attendance | Verified locally | Add class roster, manual and file entry, corrections and history. Check pending marks, transfer dates and parent totals. |
| 1.9 | Tuition and Razorpay | Next, fee scheduling available | Implement dues, partial payments, receipts, refunds and sandbox webhook replay. Keep SaaS billing separate. |
| 1.10 | Results and communication | Published views available | Preview CSV/OMR, approve, publish once, correct with history and verify recipient deduplication. |
| 1.11 | Integrations | Partial | Replace legacy generic choices, preserve history, validate channel settings and enforce provider permissions. |
| 1.12 | Reports, PWA and pilot | Pending | Test scoped exports, mobile performance, load, recovery and 30-day use. Record Gate 1 evidence. |

### Phase 2 • After Gate 1

| Task | Deliverable | Completion check |
| --- | --- | --- |
| 2.1 | Device attendance and automation | Validate supported models at two academies, deduplicate punches, exclude biometric templates. |
| 2.2 | Brevo mail, alerts and messaging | Verify templates, consent, retries and delivery failures. |
| 2.3 | Faculty tools | Visual scheduling, assignments, DPP sharing and doubts within the faculty time target. |
| 2.4 | JEE assessment | Reviewed question bank, timed attempts, reconnect, autosave, scoring and regrading under concurrent load. |
| 2.5 | Learning | Mistake review, practice recommendations and scoped progress reports. Evaluate local Ask CohortOS only after register and load checks. |
| 2.6 | Academy operations | CRM, finance extensions, branch controls, custom domains and printable branding. Review Gate 2. |

### Phase 3 • After Gate 2

| Task | Deliverable | Completion check |
| --- | --- | --- |
| 3.1 | Company website and owner portal | Version three editable plans, offers and leads. Show matching public and admin quotes. |
| 3.2 | Subscription and provisioning | Test per-student invoices, AutoPay, retries, discounts, onboarding and Basic WhatsApp restrictions. |
| 3.3 | Partner referrals | Reconcile attribution, approved commission, payout and refund reversals. |
| 3.4 | White label and support | Provision premium mini websites, verified branding and time-limited audited support. |
| 3.5 | Optional extensions | Prioritize analytics, custom roles, automation, marketplace and optional OpenAI by pilot demand. Confirm institute consent and spending limits. |
| 3.6 | Release and mobile handoff | Supply versioned OpenAPI, sample requests, session flows, permission matrix and web/mobile data parity tests. Native integration is separate. |

For every task, record the affected screen, endpoint, role, data changes, test evidence and remaining gaps in the progress log. A role menu change also requires server permission tests.

## Phase 1 • Pilot MVP (14–16 weeks estimated)

Follow [approved integration decisions](INTEGRATIONS.md). Use Razorpay for payments, 2Factor for SMS and MSG91 for eligible WhatsApp plans. Verify each adapter before rollout. Use file imports for attendance and OMR results.

1. Establish source control provenance, CI and repeatable validation. Separate dev and build output during validation. Capture a restorable baseline and compare schema on a copy. Expand two-tenant and role tests before changing access controls.
2. Introduce verified subdomains, centralized tenant context, fixed role grants and backend flags. Test host/session mismatch, unauthorized roles and foreign record references. Establish design tokens, basic branding, file abstraction, monitoring and encrypted backups.
3. Stage UUID migration and transactional public IDs. Test simultaneous creation, rollback, independent counters, rename and non-reuse. Implement verified links, activation, password migration, recovery, privileged SMS verification and revocable sessions. Test ambiguous mobiles, replay rejection and production mock exclusion.
4. Build people, imports, enquiries, academics, admission and weekly timetable. Then attendance imports, faculty completion and resources. Follow with fees, receipts, results, notifications, family PWA, reports and settings. Use development fixtures until provider testing is available.
5. Rehearse data migration, security, load, support and recovery. Run pilot and record feedback. Review weekly demos and fortnightly priorities.

**Gate 1** (PDF pp. 3–6). Require 30 days of real academy use, documented feedback, zero critical bugs, automated isolation across screens/APIs/exports, complete registration, 500-student preview with invalid rows separated, verified Razorpay sandbox webhook with no duplicate receipt, one parent notification per publication, family home under three seconds on mid-range Android over 3G/4G, daily encrypted off-site backup and demonstrated restore. Target RPO 24 hours and RTO four hours. Mocks cannot satisfy live or sandbox gates.

## Phase 2 • Automation and learning (12–14 weeks)

After Gate 1, add model-specific live biometric adapters, Brevo SMTP, alerts, visual scheduling, assignments, doubts, question bank, online exams, learning tools, CRM, finance extensions, richer messaging, custom domains, document branding and branch UI. ADMS is one possible device protocol.

**Gate 2** (PDF pp. 6–7). Demonstrate unattended biometric attendance in two academies, a timed online exam for 100+ students without server timer problems and measured daily faculty completion and DPP sharing within the 5–10 minute target.

## Phase 3 • Commercial platform (12–16 weeks)

After Gate 2, prioritize subscription operations, audited support, marketplace, automation builder, optional human-reviewed AI with spend limits, advanced analytics, custom roles and selective live updates by pilot demand. Keep the PDF's later backlog outside these phases.


## 16 December 2026 - V3 product decisions

See [V3 master](CohortOS-V3-Master.md) and matching PDF and DOCX. Use 2Factor for SMS and MSG91 for WhatsApp outside Basic. Keep attendance lookups local. Optional OpenAI requires company enablement and institute Super Admin key management after Gate 2. Existing phase gates remain. Documentation only. PDF reviewed across 16 pages and Word structure checked. No application or database changes.


16 December 2026 - V3 section 17 supersedes earlier TOTP requirements for future implementation. Replace authenticator enrollment with password plus SMS for privileged users after verifying owner and academy recovery. Restrict 123456 to explicit loopback demo challenges before 2Factor activation. Invalidate mock challenges on activation. Never fall back to mock OTP. Preserve the current responsive light UI, test charts and deliver documented shared APIs at final handoff. No runtime changes.
