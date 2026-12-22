# CohortOS — Complete project work status

**Snapshot: 22 December 2026**  
**Current delivery plan:** 21 December ka 30-page master build plan.  
**Current position:** Phase 0 ke 7/7 security tasks locally complete. Next task Phase 1.1 hai; uski implementation abhi start nahi hui.

Yeh report repository ke recorded implementation aur test evidence ka consolidated account hai. Report banate waqt tests dobara run nahi kiye gaye. “Locally verified” ka matlab recorded local checks pass hain; iska matlab production launch ya independent security certification nahi hai. Purane documents ke Phase 1/2/3 numbers aur naye master plan ke phase numbers alag hain. Neeche future work naye plan ke according hai.

## 1. Overall position

Core coaching application ka substantial working foundation available hai: admissions, academics, faculty, timetable, attendance, fees, tests/exams, credits, results aur family progress. Company ka full commercial SaaS flow, live providers aur production operations abhi complete nahi hain. Whole project ko complete ya launch-ready kehna sahi nahi hoga. Accurate overall percentage dene ke liye remaining tasks ki effort estimation abhi available nahi hai.

## 2. Workspaces aur UI — implemented foundation

- Company management: academy registration, activation/deactivation, separate Exam/Test access aur adjustable welcome-credit controls.
- Institute Super Admin: admissions, faculty, academics, timetable, attendance, fee management aur assessment monitoring.
- Faculty: assigned batches/subjects, paper creation, student submissions, timetable aur syllabus planning.
- Student: personal profile, timetable, attendance, fees/receipts, assessments aur progress.
- Parent: linked children ke scoped records, child switching, fees, attendance aur assessment progress.
- Light-only Tailwind UI, academy branding, primary/secondary theme colors aur readable foreground colors.
- Shared styled dropdowns, date/time popovers, form validation, inline messages, Sonner alerts, motion aur responsive navigation.
- Major create/edit workflows full pages par; destructive confirmations dialogs mein. Command palette aur reusable UI components available hain.

Final cross-workspace accessibility, real Android device aur slow-network acceptance abhi pending hai.

## 3. Authentication, identity aur security

| Implemented | Remaining / boundary |
|---|---|
| Academy-scoped permanent public IDs for students, faculty, parents, staff, admins and enquiries | New master onboarding flow ke saath compatibility verify karni hai |
| Mobile activation, password setup/change/recovery, role switching, revocable sessions | Phase 1 mein verified registration aur revised login flow |
| Tenant, role aur record checks; privileged audit records | Final production access matrix and independent review |
| Encrypted integration credentials and protected local secrets | Real production credentials deployment par generate/configure honge |
| Local demo OTP and production mock refusal | Live 2Factor delivery pending |
| Current privileged authentication foundation | Latest master ke TOTP enrollment/recovery transition Phase 2 mein |

### New master Phase 0 — all seven tasks locally complete

| Task | Completed work |
|---|---|
| 0.1 Trusted client IP | Loopback proxy uses actual incoming connection, replaces spoofable forwarding headers; API loopback binding |
| 0.2 Durable OTP/rate limits | Database-backed expiry, failure limits, single-use challenges, restart persistence, atomic consumption and cleanup |
| 0.3 Browser security | Nonce CSP, security headers, production source-map restriction, camera permission limited to exam attempt document |
| 0.4 Production guards | Unsafe demo authentication/payment flags, demo records and unsafe seed configuration block production startup |
| 0.5 Safe errors | Generic unexpected errors, request IDs, sanitized validation and redacted server/proxy diagnostics |
| 0.6 Database/secrets | Separate restricted runtime/migration/backup users, loopback MariaDB, protected secret files, backup/restore verification |
| 0.7 Release checks | Automated audit, schema/type/build checks, production headers, fresh migration replay and isolated security suite |

XAMPP system grant-table issue was checked after restart; MariaDB auto-repaired it. Protected recovery copy retained, dedicated grants reapplied and persistence verified after another restart. Application tables were not reset or repaired.

## 4. Admissions and student management

- Enquiries, follow-ups and conversion foundation.
- Full-page student registration, guardian linking, batch assignment, total fee and installments.
- CSV preview/import with validation; public IDs allocated on confirmed creation.
- Student details, batch transfers and enrollment history.
- Student deactivation with company-controlled reactivation.
- Proper student ID card with photo, address, contacts, front/back PNG and both-sides PDF.
- Super Admin ID-card color override.
- Student personal profile and linked-child family views.

**Pending:** new master one-step verified student/parent mobile registration, optional email migration, revised activation/setup behavior, real institute import acceptance and final multi-child walkthrough.

## 5. Academics, faculty and timetable

- Academic years, programs, subjects and batch create/edit/filter/delete-when-eligible workflows.
- Batch-centric teaching plan: multiple subjects, teacher per subject, academic year and batch start/end dates.
- Subject/teacher totals, student counts, period status and incomplete-plan indicators.
- Copy subjects and optional teachers from another setup into an editable draft.
- Faculty public IDs, batch/subject/year assignments and current/upcoming visibility.
- Weekly timetable, holidays, upcoming classes and multi-weekday scheduling.
- Teacher/batch conflict checks, availability preview and free-time suggestions.
- Super Admin can edit upcoming schedule details; selected-session-forward behavior preserves history.
- Schedule/update notifications for affected students and linked parents.
- Faculty-owned syllabus topic planning and completion; Super Admin monitoring/corrections; stale-write and permission guards.

**Pending:** detailed syllabus-linked class completion (4.11), advanced visual scheduling, rooms/substitutes where approved, and real-device family notification acceptance.

## 6. Attendance

Manual class attendance, roster, CSV/XLSX preview, corrections/history, transfer boundaries and scoped family views exist.

**Pending:** final reconciliation of pending/marked/absent/cancelled/holiday totals across registers and dashboards, multi-child and transfer acceptance, actual biometric device adapters and live-device verification. Stored credentials are not evidence of device connectivity.

## 7. Fees, payments, receipts and refunds

- Student total fee and installment schedule; due, received, remaining and overdue amounts.
- Fee register with filters/export and student-profile access.
- Eligible installment edit/delete, manual payment recording by authorized institute admin, partial payment and history.
- Numbered receipt preview/PDF visible to authorized student/parent/admin.
- Direct payment full/partial refund records, reference/proof, audit and net totals while preserving original history.
- Local signed payment fixtures, pending checkout recovery and webhook replay tests.

**Pending:** actual merchant checkout, externally verified webhooks, reconciliation, gateway refunds and tax-document rules. Company software subscription billing is a separate unfinished commercial module. Gateway choice conflicts between older decisions and the new plan must be resolved at its integration phase. No live collection readiness is claimed.

## 8. Tests, exams, credits and results

- Separate Exam and Test access per academy.
- Adjustable one-time welcome credits; balance and reservation visibility.
- Capacity checked before scheduling; insufficient credits block oversized rosters.
- One final/automatic submission consumes one credit; replay/regrading does not charge again.
- Faculty schedules papers for authorized batches, defines answer keys, marks and negative marking.
- Multiple answer formats, question bank and subject/topic tags.
- Full-page creation and student attempt experience; paper edit cutoff five minutes before start.
- Timer, saved answers, reconnect retry, resume and auto-submit.
- Paper catalog search/filter, colored statuses and performance tables.
- Staff answer review and student answer sheet with correct/wrong/unanswered detail under release rules.
- Test scores/answer sheets after window close; Exam series released by Super Admin.
- Consolidated marksheet PDF, answer-key correction and automatic regrading.
- Submitted/absent visibility and scoped result access.
- Schedule/result notifications, header bell and exam-menu indicators.
- Live camera implementation without stored recording; synthetic camera checks recorded.

**Pending:** production camera signaling and separate-network testing, advanced paper authoring acceptance, late-admission handling and scaling changes from Phase 4, durable handling of unsynced tab-close answers, real paid credit purchase and three commercial packages. Existing credits and tests will be extended, not treated as missing modules.

## 9. Progress and reporting

- Student/parent dashboard Test and Exam tabs, theme-based score-change candles and marks list.
- Linked-child switching, revision priorities, subject/topic breakdown and topic practice.
- Mistake review including All papers.
- Institute-wide ranking restricted to Super Admin; faculty results scoped to authorized papers/students.
- CSV result import/publication and audited corrections for offline results.
- Fee CSV and selected attendance/result/PDF exports.

**Pending:** complete report coverage, consistent dashboard/register totals, offline publication notification acceptance and new approved-export workflow. Tag quality controls matter before weakness reports can be accepted on real institute data.

## 10. Integrations and commercial product

Encrypted provider configuration and local adapters exist. Live 2Factor SMS, eligible MSG91 WhatsApp, SMTP delivery and model-specific biometric connectivity need configuration and verified provider tests. Basic-plan WhatsApp restriction must be retained when commercial entitlements are reconciled.

Full KYC, partner onboarding, monthly subscription invoices, AutoPay, commissions, approved payouts, paid credit packages, custom-domain provisioning, public sales website and app/API handoff are not complete. Optional AI is not a completed production feature.

## 11. Remaining work — latest master phase order

| Phase | Next deliverables | Current status |
|---|---|---|
| 0 Security | Seven baseline tasks | Locally complete; hosting checks remain deployment gates |
| 1 Registration/login/type | JEE/NEET/JEE+NEET defaults; verified one-step student/parent onboarding; revised login and activation; regression tests | Next; existing foundation available |
| 2 Company security/KYC/mail | TOTP and recovery, hidden company route/session rules, mail outbox, academy KYC, audit chain, partner accounts and management | Major additions pending |
| 3 Billing/credits/referral | Configurable per-student rate, student counting/invoices, packages/ledger, verified purchases, partner commissions/payouts | Existing exam-credit foundation; commercial work pending |
| 4 Product depth | Exam scaling, late admissions, catalog improvements, camera, advanced tests, daily practice, doubts, family PWA, messaging, reports, syllabus-linked classes | Several foundations built; listed depth and acceptance pending |
| 5 Import/export/offboarding | Guided migration imports, approved scoped exports, final export and offboarding | Student import exists; full workflow pending |
| 6 Production operations | Managed private database, offsite backups, monitoring, setup/help, reminders, independent review, 300-student load rehearsal, operations guide | Local foundations exist; production validation pending |
| 7 Public website | Company website and lead/referral sales funnel | Last phase, pending |

### Immediate next task: 1.1

Add InstituteType JEE/NEET/JEE_NEET, ask type first in academy registration, show School as Coming soon, provision relevant subject/batch/test/syllabus templates on activation, filter irrelevant options, and restrict audited type changes to company management. Preserve existing records with additive migration and compatibility tests.

## 12. Verification evidence and limits

- Recorded 22 December clean source run: npm ci and npm run release:check passed; npm audit reported zero vulnerabilities at that time.
- Release checks cover schema/types, production web build/headers, migration replay and isolated security regression.
- Tests include tenant/role isolation, registration, authentication replay/restart, fees/refunds, grading and credit preservation.
- Recorded assessment rehearsal: 40 concurrent starts/saves/resumes, 20 duplicate submissions and 20 timed expiries. Latest master target of 300 learners is pending.
- Selected mocked browser workflows passed at mobile/desktop widths; this does not replace physical device or live-provider tests.
- Encrypted backup restore, migration parity and local database grant restrictions verified in the recorded work.
- npm dependency overrides have upstream exact-version warnings; release gate passed with installed patched versions. Clean nested source build had a workspace-root warning.
- Production deployment, independent review, measured recovery objectives, live payment/SMS/camera networks and real institute pilot remain open.
- Working tree contains uncommitted changes. This report does not represent a commit, deployment or fresh runtime test.

## 13. Source documents

- [Current master build plan](CohortOS-Master-Build-Plan-2026-12-21.pdf)
- [Master review and unresolved business decisions](MASTER-PLAN-REVIEW-2026-12-21.md)
- [Detailed dated implementation/test evidence](DEVELOPMENT-PROGRESS.md)
- [Change history](CHANGELOG.md)
- [Earlier module status snapshot — historical phase numbering](COHORTOS-PROJECT-STATUS.md)
- [Portal guide](START-HERE.md)

Use this dated report for a consolidated overview and DEVELOPMENT-PROGRESS.md for exact historical evidence. Future work should append its task ID, changes, checks and remaining limitations there.
