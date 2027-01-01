# Changelog

## 2026-12-30 - Phase 3.0 server entitlement checks

Applied effective-plan checks to attendance, tuition and external result paths, including exports and historical report APIs. New online-test attempts are blocked after an unavailable plan while already-started attempts can finish. Existing unassigned academy behavior is preserved. API type check, focused plan isolation/downgrade/upgrade/rollback verification and `npm.cmd run check` passed. Full isolated scratch API security and proxy-ingress suites also passed after fixing the 100+ learner timed-paper fixture. Production backup restore and authenticated browser review remain outstanding.

## 2026-12-30 - Phase 1.6 staff access

Workspace batches now respect admissions assignments. OTP resend checks the saved batch before reserving a code. Membership and permission scope are read together. Only explicit ALL or authorized legacy access permits an unrestricted academy batch list.

## 2026-12-30 - Phase 1.5 pending family activation

Academy links open Create password using the ID in a URL fragment. The mobile OTP is still required. Pending search now runs on the server with 100 rows per page and excludes disabled memberships and deactivated students. Chrome verified student and parent links at 320 and 1440 px. Pagination and search used a 101-record fixture. Read-only handler checks with a simulated admin on demo data returned 10 students and 13 parents. Live SMS remains deferred.


## 2026-12-30 - Academy lookup recovery

MariaDB stopped after an InnoDB flush error (Windows I/O 1117). Restarted with existing XAMPP settings. Verified encrypted backup of 62 tables, demo page and branding HTTP 200, scoped student reads and route handling of simulated 400/404, 500/503 and connection failure. Transient failures show a retry page. Storage cause unresolved.

## 2026-12-30 - Phase 1.3 password activation (Option B)

Student, Parent and Faculty use Create password with their academy, ID and registered mobile OTP. This owner decision supersedes automatic 24-hour password setup links for these roles, including legacy activation. Verified admissions awaiting a password now use the same flow as pending accounts. Existing parents retain their password. Forgot password is for previously activated accounts. Each action has a 60-second resend cooldown per account. Normal login uses a password. Live 2Factor delivery is deferred.


## 2026-12-30 - Phase 1.2 guardian linking and roll allocation

Academy Admin opens Students > student profile > Link parent. Existing verified accounts can be linked with their parent ID plus registered mobile or email. With one guardian linked, New guardian issues P2- followed by the student enrollment. The new account requires mobile OTP activation and password creation. Siblings reuse the existing identity. Guardian changes lock the student row and are audited. No data migration.


## 2026-12-29 - Phase 1.1 batch and syllabus templates

New batch offers editable academy presets to Academy Admin. Assigned Faculty and authorized Admin corrections can append subject suggestions before saving. Read paths use session scope and exclude existing topics and defaults outside the current institute type. No migration or rewrite of existing lessons.


## 2026-12-29 - Phase 1 and 2 review

Recorded task-level gaps, later owner decisions and local checks in [the acceptance review](PHASE-1-2-REVIEW.md). No application changes.

## 2026-12-29 - Student directory on mobile

Student view tabs now wrap into two columns on narrow screens. The 57px page overflow at 390px was resolved in Chrome.

## 2026-12-29 - Partner enrollment recovery

Resuming enrollment keeps the profile hidden until authenticator setup finishes and recovery codes are acknowledged. Setup key loading can be retried without submitting the invitation again. Setup and password reset links take precedence over session restoration.

## 2026-12-29 - KYC corrections and company mail

Rejected submissions require a replacement file before resubmission. The reason stays visible until submission. A changed academy registration queues an encrypted company notice to an active academy administrator. Unchanged saves queue nothing.

## 2026-12-29 - KYC access and profile corrections

Pending KYC blocks workspace reads. Unchanged profiles with blank GSTIN retain approval. KYC summaries exclude uploads older than the profile. Corrected the TypeScript error in the review flag.

## 2026-12-29 - Phase 2.8 academy assessment access

When no unreserved Test/Exam credits remain, Faculty can still open existing papers and results, but new paper creation is visibly paused and disabled. The server already checks the whole roster against available credit when scheduling; adding credits makes scheduling available again without changing the academy's configured Test/Exam entitlements. Credit-package checkout remains Phase 3.
Web TypeScript check passed after this UI update. No security suite or database command was run.

Company → Academies no longer has a separate Edit details column. Selecting an academy name opens its full-width academy profile editor inside the protected Company workspace; Save returns to the refreshed Academies list, and Back/Cancel returns without saving.

- Added a Company Owner full academy edit form for display name, legal/contact/address details, PAN, GSTIN and Aadhaar last four. The unique academy code is immutable. PAN/GSTIN remain encrypted; audit entries contain masked identifiers only. Editing registered details resets KYC to pending and requires fresh PAN and Aadhaar uploads before the academy can be approved again.
- Replaced manual Test/Exam controls with read-only effective status and the credit balance. Included modules show paused at zero balance and return to active automatically when credits are added; disabled modules stay not enabled. Running-low is shown at or below 10% of the welcome gift. Added All, Running low, No credits, KYC pending and Inactive academy filters.
- Added owner-only profile update endpoint with row locking and audit, and made KYC submission require documents uploaded after the latest profile edit. Company academy summaries provide balances and module entitlements for the table.
- Build/security verification, interactive owner walkthrough and Phase 2 gate review remain open.

## 2026-12-29 - Sign-in and missing page layout

- Reworked the shared academy and owner sign-in page into a responsive two-panel layout while keeping existing authentication and recovery actions. Removed academy-only ID guidance from the owner sign-in screen.
- Simplified the 404 page and removed public links and hints to the owner sign-in route from the academy finder and missing-page screen. The owner route remains available directly.
- `npm.cmd run check` passed, including Prisma validation, API types and the production web build. Interactive desktop and mobile review remains open.
- Centered the Academy finder, shared Academy/Company sign-in and Partner sign-in on mobile as well as desktop. Content taller than the viewport can scroll normally.

## 2026-12-29 - Audit edit details

- Expanded Company Owner audit before/after details across academy, program, fee, staff, paper, result and student edits. Secrets and binary data stay out of the snapshots. Scratch security tests passed, including deliberate hash-chain mismatch detection.

## 2026-12-29 - Audit snapshot coverage and daily retry

- Added safe before/after context to timetable, syllabus, admission discount, installment/refund and paper-series actions. Failed daily integrity checks can be retried without duplicating a successful or active run. Full project check and scratch security suite passed; the first isolated DB test attempt hit `P1001`, then passed on rerun.
- Added deterministic daily integrity recovery tests: failed-chain retry, successful-run deduplication and reclaiming a seven-hour-old interrupted run. Added safe `P2028` categories for acquire timeout and expired transaction. The latest full scratch security run passed end-to-end after earlier intermittent timeout failures.

## 2026-12-29 - Audit hash chain and daily integrity check

- Historical Company and academy audit events were backfilled into per-scope SHA-256 chains. Database triggers now chain new inserts and reject audit row edits/deletes. A daily IST verifier records the result and the Company Audit screen displays failures. Selected privileged edits record before/after snapshots without secrets. Local backup, restored migration rehearsal, build, scratch security suite and schema drift checks passed.

## 2026-12-29 - Company audit search

- Added an owner-only, read-only Audit screen with academy, user, action and date filters plus cursor pagination. The API combines Company and academy events without exposing the log to academy accounts. Hash chaining and integrity monitoring remain Phase 2.6 work.

## 2026-12-28 - Owner KYC review

- New academies upload the registering owner's PAN and Aadhaar cards for Company review. Encrypted documents, a paginated queue, rejection reasons and approval gating are in place. Historical academies keep their previous access.
- Company KYC details now open in a centered dialog with grouped owner identity, status, document downloads, rejection reason and confirmation actions. Academy table rows keep a fixed compact layout.

## 2026-12-28 - Academy registration profile

- Company creation collects the required legal, contact, address and tax details. PAN and optional GSTIN are validated and encrypted; only four owner ID digits are stored. Existing academy records remain intact. KYC documents and approval workflow remain pending.

## 2026-12-28 - Company Brevo delivery events

- Added an owner-generated webhook token, authenticated Company callback, outbox correlation and delivered/deferred/bounced states. Company Mail shows provider events separately from SMTP acceptance. Synthetic callback, migration, build and restore checks passed; live Brevo callback verification remains open.

## 2026-12-28 - Academy Brevo test tracking

- Academy SMTP tests now enter a tenant-scoped encrypted outbox before the explicit send. Academy settings show the latest test status, while Company Mail cannot list, send or retry academy test records. The local build and scratch security suite passed; live provider delivery remains unverified.

## 2026-12-27 - Academy admin setup link resend

- Company Owner can reissue an academy admin setup link while the account remains pending. Each resend invalidates prior tokens, queues a fresh encrypted 48-hour link, enforces cooldown and daily limits, and writes academy and Company audit events.

## 2026-12-27 - Academy administrator setup link

- Removed the initial admin password and setup code from academy creation. Added a hashed, expiring single-use setup token, encrypted email link and registered-mobile OTP confirmation before the admin chooses a password. Production academy creation requires enabled Company Mail.

## 2026-12-27 - Phase 2.4 paused mail worker

- The background worker now skips all queued mail when Company Mail is disabled. Owner initiated live SMTP tests continue through their explicit send path.
- SMTP transports now close on every outcome. Explicit test failure statuses are saved only while that worker still owns the sending claim; accepted sends with a failed status write become `UNKNOWN` for review instead of being sent again.

## 2026-12-27 - Offline Company Owner recovery

- Added a guarded, dry-run-first server operator procedure for loss of the Owner authenticator and every backup code. It requires a recent authenticated encrypted backup, two-person verification case and separate recovery database credentials; apply records a case-linked audit event, revokes sessions and writes a one-time bridge code to a protected file. Disposable database tests passed. No existing Owner account was reset.

## 2026-12-27 - Company Owner backup-code recovery

- Added an Owner-only authenticator recovery flow requiring current password and an unused offline backup code. It revokes other sessions, clears the lost authenticator and old codes, audits the reset, provides a one-time bridge code, and requires new enrollment. No live Owner account was changed.

## 2026-12-27 - Phase 2.3 Academy Admin authenticator reset

- Added Company Owner identity verification and fresh-code reset for Academy Admin accounts. The reset revokes sessions and recovery codes, queues a notice, records encrypted verification evidence and requires new authenticator enrollment before workspace access. Added an additive migration and isolated security assertions.
- Made the disposable security-test database harness run with Mac XAMPP MariaDB. The full scratch suite passed, including reset and re-enrollment checks. Reset requires an actual verified recovery mobile. The Mac volume's table-name case behavior prevents a reliable Prisma drift diff; live provider and browser review remain open.

## 2026-12-27 - Master-plan phase status audit

- Reconciled the current status summary with PDF sections 22 and 23. Phase 1 is mostly implemented locally but its remaining activation/provider and staff-rights gaps keep it open; Phase 2 is underway with KYC, partner and audit work still pending. Recorded the public-ID and privileged-authentication decision conflicts for resolution. No runtime changes.

## 2026-12-26 - Company mail operations

- Added a Company-only Mail page with bounded outbox history, delivery status filters and an audited retry for failed notices. The API omits encrypted message bodies and denies academy users. Sending remains disabled without production Brevo configuration.
- Ambiguous or interrupted SMTP sends now enter Needs review instead of being retried automatically, avoiding an automatic second copy after possible provider acceptance. SMTP temporary and permanent responses have separate states.
- Added Platform Owner Settings for encrypted Brevo SMTP credentials, sender identity, bounded test email and gated enable/pause controls. Company mail delivery now reads the saved configuration instead of requiring provider credentials in code or environment variables. The new global company audit table records configuration and switch actions.
- Company Settings now offers an explicit real Brevo test email from local development. Normal development notices remain previews. The owner sees SMTP acceptance or a safe failure status; automated tests cannot contact Brevo.

## 2026-12-25 - Academy access table

- Split institute type and academy access into separate columns. Replaced the status action with an accessible Active/Inactive switch that retains the existing confirmation dialog and backend status checks.

## 2026-12-25 - Phase 2 mail foundation

- Added an encrypted, retryable Brevo SMTP outbox for company transactional email. Academy creation queues a registration notice. Live SMTP delivery and setup-link templates remain gated by provider and onboarding work.

## 2026-12-15 - Integration decisions

Recorded the approved provider list, settings permissions, phase boundaries and connection verification rules. Documentation only.

## 2026-12-15 • Initial v2.1 audit

- Added root agent instructions and documented product scope, current architecture, design expectations, phase gates and development progress.
- Recorded validation results, UI patch uncertainty, authentication gaps and pilot blockers in DEVELOPMENT-PROGRESS.md.
- No application source, dependencies, schema or business data changes intended. Refreshed the Next.js config timestamp after local build validation.

## 2026-12-15 - Phase 1 validation

- Checked desktop and mobile-width admin previews. Added npm run check for isolated build validation and expanded two-academy read checks across five record types.

## 2026-12-15 - Login redesign

- Centered responsive sign-in with CohortOS defaults, academy branding lookup, password visibility control and development-only demo shortcuts. Existing slug, email and password API retained.

## 2026-12-15 - Academy Super Admin overview

- Replaced the promotional banner with linked totals, student search, recent scores and campus activity. Added quick actions, desktop sidebar collapse and compact mobile rows.

## 2026-12-15 - Tailwind and record forms

- Migrated workspace, settings and login UI to Tailwind utilities. Replaced record drawers with centered dialogs and shared styled controls. Student registration has three steps and academy creation has two.

## 2026-12-15 - Form controls

Styled the open Batch and Environment lists, Quick Actions focus and autofilled inputs with Tailwind.

## 2026-12-15 - Form feedback

- Added Sonner notifications and shared inline validation across login, record creation and settings. Replaced native removal confirmation with a warning and explicit actions.

## 2026-12-15 - Interface motion

Added Tailwind transitions for navigation, controls, form steps, validation, dialogs, dropdowns and backdrops. Respect reduced motion preferences.

## 2026-12-15 - UI conventions

Recorded shared form, notification, dropdown and motion behavior for future work in AGENTS.md and DESIGN-SYSTEM.md.

## 2026-12-15 - Database and API security

- Added migration baseline, encrypted local backup, isolated restore and schema checks, plus disposable integration tests.
- Switched password operations to asynchronous scrypt with compatible hashes. Added stricter request, signing configuration, origin and session claim checks. Login limits now track in-flight requests and failures and return HTTP 429.

## 2026-12-15 - Academy login IDs

- Added public identity registry and transactional per-academy counters, retained legacy enrollment numbers, enabled user ID or email login and removed manual enrollment input. Updated migration recovery checks and regression tests.

## 2026-12-15 - Academy dashboard

Added responsive shared navigation, keyboard search and a light-only academy admin dashboard. Added protected GET /dashboard for academy totals, program distribution and daily attendance. Added animated SVG charts with table views, Motion Mini and local fonts. No database migration required.

## 2026-12-15 - Academy colors

Applied saved primary and secondary colors to navigation, actions, dashboard highlights and chart series. Added contrast-aware text and a secondary selection to the branding preview.

## 2026-12-15 - Foreground colors

Added academy-specific text and icon colors for primary and secondary surfaces with preview, automatic reset and contrast warnings. Migration 202612150002_brand_foregrounds adds nullable columns.

## 2026-12-15 - Step 5 authentication

- Added migration 202612150003_auth for mobile verification, TOTP, extra roles and server-side sessions. Old stateless sessions require sign-in again.
- New students and guardians activate with their registered mobile. Existing accounts keep email and ID login. Added mobile binding, verified mobile login, password recovery and local development OTP.
- Added administrator and owner authenticator enrollment, recovery codes, a profile security dialog, role grants, switching and device logout.

## 2026-12-15 - Account security dialog

Constrained grid tracks and replaced raw session user agents with browser and operating system labels.

## 2026-12-15 - Step 5.1 SMS OTP

Added academy SMS configuration, MSG91 and 2Factor standard routes, live test confirmation and request history. Reused Integration and AuditEvent.

## 2026-12-15 - Staff and enquiries

Added STAFF memberships and academy-scoped SID and ENQ issuance via 202612150004_staff_enquiries. Added staff activation, searchable directories, dated follow-ups, note history and admission from an enquiry. Restricted sidebar margin transitions to desktop.

## 2026-12-15 - Admissions and student profiles

Added migration 202612150005_admission, verified guardian linking, fee schedules, transfer history, paginated student profiles, digital ID download and CSV validation with a separate confirmation step. Added family navigation and faculty field restrictions.

## 2026-12-15 - Student identity cards

Added student portraits during admission and profile editing, labelled student and guardian details, branded front and back previews, separate PNG downloads and a two-page card-size PDF. The QR contains the public student ID only.
Centered the ID number beneath the QR and label on the reverse of student cards.

## 2026-12-15 - ID card contacts and background

Added brand-colored wave lines to both sides and student and guardian mobile numbers to the reverse. The QR still contains only the student ID.

## 2026-12-15 - Academy ID card palette
Added Super Admin controls beside the student card for header, accent and header text, live preview, independent resets and academy-wide save.


## 16 December 2026 - V3 product decisions

See [V3 master](CohortOS-V3-Master.md) and matching PDF and DOCX. Use 2Factor for SMS and MSG91 for WhatsApp outside Basic. Keep attendance lookups local. Optional OpenAI requires company enablement and institute Super Admin key management after Gate 2. Existing phase gates remain. Documentation only. PDF reviewed across 16 pages and Word structure checked. No application or database changes.

16 December 2026 - Ask CohortOS is planned for Basic, Standard and Premium. V3 sections 4 and 13 describe local, on-demand answers without paid AI. OpenAI remains optional. Verify database load before release. Documentation only.


16 December 2026 - V3 section 17 supersedes earlier TOTP requirements for future implementation. Replace authenticator enrollment with password plus SMS for privileged users after verifying owner and academy recovery. Restrict 123456 to explicit loopback demo challenges before 2Factor activation. Invalidate mock challenges on activation. Never fall back to mock OTP. Preserve the current responsive light UI, test charts and deliver documented shared APIs at final handoff. No runtime changes.


## 16 December 2026 - Login and dashboard

Replaced the authenticator prompt with SMS or local demo verification and retained recovery codes. Added first sign-in handoff for new academies, limited SMS settings to 2Factor, bound the dev preview to loopback and improved campus chart touch selection. See INTEGRATIONS.md for rollout prerequisites.

## 16 December 2026 - Component structure and portal shortcuts

Added [Start here](START-HERE.md) and a gated task tracker. Separated auth, workspace, dashboards, admissions, student records, settings and shared UI. Extracted workspace, settings and management controllers from main.ts. Kept endpoint paths and data unchanged. Development login URLs prefill academy and ID only. Checked nine demo password hashes locally without printing credentials. Staff activation remains pending.

npm run check and npm run test:security passed. Chrome verified 10 portal shortcuts with empty password inputs at alternating desktop/mobile widths. OTP and dashboard fixture checks passed at 320, 375, 768, 1024 and 1440 px, including touch and table switching. No live provider tests or physical device audit.

## 16 December 2026 - Password creation and SMS usage

Create password and Forgot password share a browser-generated 20-character password option. Pending accounts verify the registered mobile before activation. Signed-in users can change a password with the current password. Other sessions and browser grants are removed. Verified admins may opt into a 30-day remembered browser after OTP. Trust requires the password, is scoped to the account, role and academy, and can be revoked under Account security. Regular logout preserves that choice. Live SMS remains untested.

npm run check and npm run test:security passed, including reset, revocation and remembered login. Chrome fixtures passed password creation, reset, generated confirmation, mismatch validation, account password change and layout checks at 320, 375, 768, 1024 and 1440 px. See START-HERE.md.

## 16 December 2026 - Phase 1.7A academic setup

Added institute admin catalogues for academic years, programs and subjects, plus searchable subject assignments by batch and year. Batch creation supports selecting an existing program or entering a new one. Added scoped GET and POST /academics, audit writes, tenant composite keys and duplicate checks. Migration 202612160001_academics was rehearsed on an encrypted restore and clean schema before local deployment. All three existing batches retained their matching programs. No demo data was seeded into the working database.

npm run check, db:drift and test:security passed, including date validation, duplicate rejection, foreign record IDs and restricted roles. Chrome fixture checks covered the year dialog, assignment dialog and summary at 320, 375, 768, 1024 and 1440 px plus keyboard selection and program picker. Physical devices and real academy rollout remain unverified. Creation and viewing only. Next is 1.7B faculty.

## 16 December 2026 - Reversible student deactivation

Institute admins may deactivate their own students after selecting a reason and confirming. Only the platform owner can search across inactive records and reactivate them. Remove deactivated students from active lists, active totals, login and family views. Preserve IDs, enrollment, fees and historical events. Revoke institute sessions and reject stale changes. Record both transitions in the audit log. Subscription calculations are deferred to the commercial phase.

Migration 202612160002_student_status applied after encrypted backup and restore rehearsal. npm run check, test:security and db:drift passed. Chrome fixtures verified cancel, confirm and restore at 320, 375, 768, 1024 and 1440 px. No working database student was deactivated.

## 16 December 2026 - Phase 1.7B faculty

Institute admin registration issues FIDs transactionally. Reuse registered-mobile activation, password login and role sessions. Added a searchable directory and a faculty dashboard showing personal assignments and batch access. Teaching assignments reference existing academy curriculum. Active dates use IST. Legacy batch-wide links remain visible and removable. An active assignment grants roster access to that batch. Removing the last eligible link revokes future requests. No teacher records added to the working database for tests.

Rehearsed 202612160003_faculty on an encrypted restore and clean schema, then deployed locally. npm run check, db:drift and test:security passed with duplicate, foreign tenant, permission, OTP activation, year boundary, assignment and reassignment cases. Chrome fixtures covered registration, field validation, linked selects, dashboard and removal at 320, 375, 768, 1024 and 1440 px. Live SMS, physical devices and pilot performance remain unverified.

## 2026-12-16 - 1.7C
Added IST weekly timetables, assignment-based scheduling, teacher and batch clash prevention, single cancellations, series termination and institute holidays. Faculty, student and family views follow access scope. Migration 202612160004_timetable adds rules and exceptions. See START-HERE section 7.

## 2026-12-16 - Timetable navigation
Added a responsive month picker, compact mobile week strip and upcoming sessions across weeks. Each row opens the scheduled date. Permissions unchanged.

## 2026-12-16 - Shared date and time dropdowns
Reused a floating Tailwind calendar across timetable navigation and form dates. Added a branded 24-hour picker with minute selection and explicit confirmation.

## 2026-12-16 - 1.8 Class attendance
Added daily class registers, CSV and XLSX preview, append-only corrections and scoped family summaries. Kept campus activity separate. See START-HERE section 8 for file layout and usage.

## 2026-12-17 · Commercial decisions
Updated V3 sections 6–7, integration boundaries and phase acceptance cases. Restored the missing institute row in the exported example.

## 2026-12-17 · 1.9A
Added scoped installment totals, direct payment confirmation, reference deduplication, concurrency protection and an institute-only Cashfree or Razorpay sandbox selector. Company Cashfree stays separate in Phase 3.

## 2026-12-17 · Installment corrections
Added administrator-only edits and unpaid installment archival with reason and audit history. Added a combined payment history for students, linked parents and institute administrators. Added back arrows to navigation in profiles, admissions, account settings and timetable dialogs.

## 2026-12-17 · Fee register and direct family profiles
Added the institute dashboard fee overview, searchable fee register, filtered CSV export and inline installment actions. Individual admission validates the total against the installment schedule. Student and single-child parent accounts open their profile directly.

## 2026-12-17 · Tuition payment receipts
Replaced inline fee expansion with an eye icon and centered dialog. Added per-payment receipt numbers, historical payment snapshots and PDF preview/download for administrators and scoped families.


## 2026-12-17 ? GST billing scope approved

Planned institute tax documents and corrections for 1.9C and separate company subscription GST billing for 3.2. Documentation only. Existing receipts remain payment acknowledgments. Next is 1.9B one-time checkout and signed webhook replay tests for Cashfree and Razorpay.

## 2026-12-17 - 1.9B sandbox checkout in progress

Added icons for Link parent, Transfer batch and Schedule fees. Added opt-in local one-time sandbox checkout with scoped order status and signed capture checks. Test payments never settle real fees. Recorded full and partial refund review, fee adjustments and recipient-specific tax documents for 1.9C. Refunds and GST are still planned.

## 2026-12-17 - Pending checkout recovery

Added payer-scoped pending checkout recovery after profile reload. Added permission and payer isolation tests. The first test exposed a missing route, which was fixed. Repeated disposable test:security passed, including both gateway fixtures. npm.cmd run check passed. Actual provider SDK, callback delivery, timeout reconciliation and live collection remain unverified. Refund and GST functionality remain planned for 1.9C.

## 2026-12-17 - Cashfree checkout deferred by owner

Cashfree credentials and actual merchant checkout testing are deferred by owner decision until the project is ready. Continue local fixtures and independent development without requiring a merchant account. Keep actual provider checkout, webhook delivery, reconciliation and refund verification as mandatory payment activation checks before real collection. Public Cashfree DevStudio can be used to explore sandbox checkout without a merchant account, according to https://www.cashfree.com/blog/devstudio/ . Playground results do not verify CohortOS merchant credentials or callbacks.

## 2026-12-17 - Direct fee refunds

Implemented Institute Super Admin full/partial direct-payment refund requests, completion with return proof reference, cancellation and immutable history. Pending and completed requests reserve the original receipt amount. Shared installment locks serialize collections, revisions and refunds. Completed refunds reduce net received totals in profile, register, dashboard, export and sandbox balance checks. Original receipt snapshots remain unchanged. Families can view scoped refund histories. Online channels are rejected until a verified adapter is available. A refund restores fees due; an authorized fee reduction is a separate audited revision. No schema reset or seed was used.

## 2026-12-17 - Results publication slice

Started 1.10 with Institute Super Admin result publication from a student profile. Validated marks, checked active student and academy scope, audited publication, and reused scoped family result views. Isolated security tests passed for parent, student, faculty, staff and owner denial, foreign academy denial, invalid score and family visibility. npm.cmd run check passed. This is a small manual publication slice. CSV/OMR preview, correction history, deduplication and communication are still pending. Cashfree merchant testing remains deferred by owner.

## Phase 1.10 results CSV import

Phase 1.10 adds a 500-row results CSV preview and explicit all-or-nothing publish under Results. The supported layout is studentId,score,maximum with public EIDs and whole marks. OMR exports can use the importer after conversion to these columns. Authorization, preview isolation, unknown student rejection, replay prevention and released family visibility passed test:security. npm.cmd run check passed after correcting the page role reference. Mobile browser interaction, vendor-specific OMR formats, result corrections and notifications remain open. No migration needed.

## Phase 1.10 result corrections

Institute Super Admin can correct published marks from the student profile using a required reason. The original marks and new marks are audited in the existing audit table. Family views show the latest marks. Verified build, role and tenant isolation, stale edit rejection and history. The first security run stopped at login before reaching results. The retry passed. Mobile browser interaction and notifications remain open. No migration.

## Assessment release rules and results cleanup

Removed manual result creation from the student profile and API. Retained CSV results for existing offline assessments and adapted correction tests to use imported results. Build and isolated security suite passed. Added Test and Exam release rules, consolidated marksheets and owner settings to the phase plan. Online assessment delivery and owner configuration are still planned.

## Exam development started at owner request

Exams tab exposes owner controls for institute type, module access and one-time gift. Faculty schedules assigned rosters with credit reservations, timed attempts, server deadlines, saved responses and automatic scoring. Test scores appear in Exams after submission. Admin releases closed multi-paper series by group. School groups currently use existing batch records. Absent papers contribute zero to the total. Online performance is shown in Exams. Manual gift issuance supports existing academies until commercial provisioning.

Encrypted backup and local migration 202612170006_papers applied. Prisma engine replacement hit a Windows file lock. Updated client passed isolated migration replay, tenant and role checks, credit exhaustion, repeat submissions, scoring and hidden exam marks. Web build passed. Chrome component harness opened faculty and student dialogs at 320 and 1440 px and selected answers. Some intermediate iframe checks were inconclusive. Full timed expiry and successful series release require further testing. Live camera, notification bell, downloadable marksheets, advanced question bank, regrading and package purchase remain open. Phase gates remain pending.

## Independent Exam and Test access

Company Admin can toggle Exam and Test independently. Migration 202612170007_test_access copies existing combined access into both flags. Disabled types are hidden and blocked for scheduling and attempt requests. The builder offers permitted types. Local encrypted backup, migration, drift, web build and isolated API checks for all four combinations passed. Chrome dialog checks at 320, 375 and 1440 px passed. Prisma generation reported a Windows DLL lock, but updated client queries passed in isolated tests.

## Exam camera and deadline verification

Optional video-only direct WebRTC preview with temporary in-memory signaling. Students enable the camera in an active attempt. The assigned paper author can select View live under Performance. No media is stored. Single API process and direct connectivity required. Build and isolated security tests passed including expiry of saved answers, penalty, one-paper series release, repeated release and camera access denial. Chrome with synthetic camera and mocked signaling received remote frames and stopped the source track. Real devices, authenticated end-to-end signaling, multi-paper release, separate networks, TURN and intermediate mobile sizes remain unverified.

## Exam notifications

Student and parent headers now show schedule, submitted Test result and released Exam series notices from scoped seats. Read state persists by membership. Alerts refresh every 30 seconds while visible. The feed reflects current events and replaces closed schedules. Encrypted backup, upgrade and clean replay, local migration 202612170008_notice_reads, drift, isolated API tests and build passed. Prisma engine replacement encountered a Windows file lock. Chrome component tests verified unread-to-read and series navigation callback at 320, 375, 768 and 1440 px. Inset the badge after a 4px edge overhang in the isolated harness. Full authenticated browser navigation remains unverified.

## 2026-12-17 | Full-page registration, paper authoring and academy access

Faculty opens Exams > Create paper from the submenu, list or command palette. Students > Register student and Platform > Academies > New academy show all sections in one workspace page. These use existing workspace navigation state. Batch creation remains a dialog.

Platform can choose school/institute, independent Test and Exam access and an optional editable 2,000-credit gift at registration. Leaving the offer off allows a later one-time grant. Academies > Access confirms activation changes inline. Deactivation revokes sessions and remembered browsers while preserving data and credits. Admin and Faculty see spendable credits in the header and the separate original gift, reserved seats and available attempts on Exams. Commercial package checkout remains deferred.

## 2026-12-17 | Registration and question editor UX revision

Student registration stacks student details, guardian and fees vertically with responsive fields inside each section. Use centered confirmation dialogs for decisions, including activation/deactivation, question deletion and saved configuration removal. This supersedes the inline academy confirmation. The editor accepts multiline prompts, separate choices with radio or checkbox keys, True/False as single choice, typed and numeric answers with acceptable alternatives. Delete targets an individual question and preserves remaining draft fields. No schema or grading changes.

## Consolidated exam marksheets

Added a downloadable PDF for each student in a released Exam series, with subject marks, absences, total and percentage.

## Faculty question bank

Added private faculty question storage, search, draft insertion and confirmed removal in Create paper.

## Exam workspace

Added a full-page student attempt, a five-minute edit cutoff for scheduled papers, and question-by-question review for faculty and institute administrators.

## Exam catalog

Added paper filters and pagination, status badges, a dedicated paper details view, and a compact performance table.

## Student answer sheets

Students can review their own submitted answers after the Test window closes or the closed Exam series is released. Paper metadata now uses visible dividers across stacked and multi-column layouts.

## Paper answer key layout

Expanded paper details to the workspace width and paginated the answer key in a responsive question grid.

## Exam answer key corrections

Added answer key correction and automatic regrading after the paper window closes. Institute administrators and paper authors with current group access can review recent correction history. Regrading updates submitted scores without changing the credit ledger or release status.

## Exam reconnect

Autosave now sends the latest answers after reconnect and retries transient failures. Added a concurrent attempt and timer finalization fixture to the isolated security suite.

## Student mistake review

Added revision cards for incorrect and unanswered questions in a student's eligible papers.

## Practice recommendations

Students can open a ranked revision list from Mistake review. Up to five eligible recent submissions inform the list. Repeated mistakes and marks missed determine priority, with answers revealed on demand.

## Assessment progress and institute rankings

Student and linked-parent dashboards show their recent assessment scores and lowest-scoring papers. Institute Super Admin can open the tenant-wide ranking and filter by batch while preserving overall rank. Student Mistake Review includes an All papers option.

## Results and dashboard revision

Added a progress trend, linked-child buttons, Test and Exam result tabs, and unread schedule indicators. Test score visibility and in-app result notices now wait for the window to close.

## Tabbed assessment progress

Separated individual Test scores from consolidated Exam series trends. Added scrollable marks history, a full-width responsive chart and selected-series paper marks.

## Assessment candle chart

Added themed score-change candles and refined the scrollable Test and Exam marks lists.

## Question subject and topic tags

Added optional question tags and scoped topic breakdowns in assessment progress.

## Practice by topic

Students can open missed questions for an exact subject and topic directly from their selected assessment progress report.

## Faculty batch visibility

Clarified active and upcoming teaching assignments, and included active batches without papers in the Exams filter.

## Batch management

Added dedicated batch create and edit pages, linked-record filters and confirmed deletion of unused batches. Faculty and Academic setup creation forms use workspace pages.

## Timetable availability

Added an admin-only schedule preview with detailed booking clashes and a final server-side check. Class and holiday creation use workspace pages.

When a slot clashes, the preview offers up to three nearby times that keep the same duration and dates. Applying a suggestion fills both time fields and checks the slot again.

## Timetable editing and family notifications

Institute administrators can edit an upcoming class from its calendar entry or the Upcoming classes list. Edits apply from the selected session onward. The existing notification bell delivers class scheduling and updates to students and their linked parents.

## 2026-12-21 - Faculty form maintenance
Updated the faculty submit handler to the current React SubmitEvent type.

## 2026-12-21 - Batch teaching plans
Added batch-first academic setup, multiple subject and faculty assignments, batch term dates and timetable shortcuts. New batches open their teaching plan.

## 2026-12-21 - Academic planning improvements
Added batch setup indicators, copy curriculum, atomic multi-day scheduling, weekly faculty availability and scoped basic syllabus progress.

## 2026-12-21 - Faculty syllabus ownership
Assigned faculty can manage syllabus topic plans and active-period completion. Institute Super Admin monitors progress and can correct records.

## 2026-12-21 - Registration form console fix
Corrected the shared registration mount effect so React receives no invalid cleanup return.

## 2026-12-21 - Master plan 0.1
Verified client IP at Next ingress, restricted Express proxy trust to the immediate loopback hop, and added spoofing and independent rate bucket regression checks. Existing authentication and examination workflows remain covered by the security suite.

## 2026-12-21 - Master plan 0.2
Added persistent hashed OTP challenges and transactional database-backed rate buckets. Restart-safe expiry, single-use consumption, concurrent attempts, automatic cleanup and revocation verified. Applied reviewed additive migration locally with encrypted backup and schema parity.

## 2026-12-21 - Master plan 0.3
Added production CSP nonces, HSTS, opener and permission headers, and disabled client source maps. Student attempts now use a dedicated camera-permitted document, with the workspace camera disabled. Production header scan and desktop/mobile mocked Chrome checks passed.

## 2026-12-21 - Master plan 0.4
Added pre-listener production safety checks for demo credentials, fixture academies, OTP configuration and test payments. Restricted demo seeding to explicit local development/test environments, and reserved demo academy codes in production. Added actual isolated-process startup and seed regression checks.

## 2026-12-22 - Master plan 0.5
Centralized safe API error responses, request IDs, validation formatting and redacted structured runtime diagnostics. Hardened parser and proxy failures and added request references in the frontend. Set bounded Prisma transaction timeouts following an observed P2028 regression; no database schema change.

## 2026-12-22 - Master plan 0.6
Provisioned least-privilege local MariaDB accounts and startup grant verification. Restricted XAMPP listener to loopback, protected credential files and backup key, separated migration/backup operations and added production secret generation and archive exclusions. Recovered automatically repaired system grant-table permissions and verified persistence across service restart.

## 2026-12-22 - Master plan 0.7
Added the clean-checkout release gate, disposable database security mode and patched dependency versions. Verified npm ci and all release checks with zero reported npm vulnerabilities.

## 2026-12-22 - Phase 1.1 institute types

Added JEE, NEET and JEE + NEET academy selection, additive tenant-scoped subject and template defaults, and Platform Owner-only audited type change. Existing academy types stay unassigned until reviewed. New registration does not offer School. Migration upgrade rehearsal, security suite, production build and local schema drift passed. See DEVELOPMENT-PROGRESS.md for evidence.

## 2026-12-22 - Phase 1.2 roll and parent IDs

Added one-time academy roll prefixes and transactional PREFIX-YY-00001 student rolls with P-<roll> parent IDs for new prefix-configured academies. Old IDs remain login aliases and existing academy prefixes remain unset until owner review. The second-guardian P2 format is prepared for the verified registration flow in 1.3. Migration rehearsal, full security suite, production build and local schema drift passed. See DEVELOPMENT-PROGRESS.md.

## 2026-12-22 — Phase ownership correction (1.1 / 1.2)
- Phase 1.1 organization type/defaults belongs to the Company (Platform Owner) panel. Phase 1.2 through 1.7 are Academy panel workflows.
- Company panel retains a globally unique academy code (`slug`) for locating an academy. Student roll prefixes are no longer entered during company academy registration or edited by the owner.
- Academy Super Admin configures its own one-time student roll prefix under Settings > Student IDs. The backend derives academy identity from the authenticated session, permits only academy ADMIN, enforces global prefix uniqueness, locks the row during first setup, and audits the change.
- Newly typed institutes must configure the prefix before registering students. Issued student rolls use PREFIX-YY-00001; existing public IDs stay unchanged. Parent public IDs follow P-<first child roll> and P2-<first child roll>.
- Verification: `npm.cmd run check` passed (Prisma validation, API TypeScript, Next production build); `npm.cmd run test:security` passed including owner denial, academy scoping, duplicate prefix rejection, admission gate, migration/recovery and concurrency checks.

## 2026-12-22 - Phase 1.2 numeric academy rolls (supersedes prefix entries above)
- Read the updated six-page section 23 panel map in `C:\Users\HIPL-Ajay\Downloads\CohortOS master build plan (1).pdf`; recorded all phase-to-panel ownership in `docs/PHASE-PANEL-MAP.md`. Phase 1.2 has Academy admin/staff, faculty roster, student and parent views, and no Company screen. Company academy code remains Tenant.slug.
- Latest owner decision supersedes PREFIX-YY-00001: new student rolls are six-digit numeric codes, allocated transactionally per academy. The global PublicIdentity.code uniqueness was replaced by existing tenant+code uniqueness; Student.enrollment already has tenant+enrollment uniqueness. Therefore 000001 can exist in different academies while authenticated lookups remain tenant-scoped. Existing IDs and enrollments are preserved.
- New admission page previews the next available roll; save performs final allocation. CSV accepts an optional six-digit rollNumber for old students, rejects duplicate rolls in that academy, and advances only that academy's counter to the maximum imported roll. Old CSV headers remain accepted. Removed prefix setup/API and the prefix database column in reviewed migration 202612220003_academy_numeric_rolls.
- Security tests assert that two academies can both hold 000001, searches and profile reads stay within their own academy, manual roll assignment outside import is refused, duplicate imports are refused, and importing a high roll makes the next automatic roll follow it.
- An encrypted pre-migration backup was created. Migration was rehearsed on a restored copy and a clean scratch database before local XAMPP deployment. Local deployment succeeded; `npm.cmd run db:drift` found no difference; local API health returned 200. Final check and security rerun results are appended below when complete.
- Final verification after the lower-roll import and legacy CSV compatibility changes: `npm.cmd run check` passed (Prisma validation, TypeScript and Next production build); `npm.cmd run test:security` passed on a restored historical snapshot and fresh scratch database, including cross-academy identical rolls, import counter, duplicate rejection, authorization and concurrency. Local `npm.cmd run db:drift` found no difference; API `/health` returned 200.

## 2026-12-22 - Phase 1.3 verified registration slice (academy panels)
- Followed the updated section 23 phase-to-panel map: Academy admin and authorized admissions staff run registration; Student and Parent own their mobile/password setup. No Company-panel registration screen was added.
- Additive migration 202612220004_verified_registration makes User.email nullable, records mobileVerifiedAt, stores short-lived hashed-code RegistrationDraft rows, and adds Membership.canAdmit (default deny). Existing admissions staff are backfilled with canAdmit because the current STAFF role is admissions-only; new staff created through Intake receive it explicitly. API rechecks permission on every verification request. Staff sees only academy-scoped batch choices, not the student directory or admin settings.
- New registration screen omits mandatory email, sends separate 6-digit SMS codes to student and parent, waits 60 seconds before resend, limits each number to five codes per hour, stores only code HMACs, expires codes in five minutes, and permits five verification tries. Two correct codes create both verified, active users, IDs, guardian link, enrollment period and fee schedule in one transaction. Wrong codes create no account. Same mobile can belong to separate users; ID login remains unambiguous.
- Existing verified parent linking checks Parent ID, registered mobile and academy. Completion shows both IDs and directs families to self-service password setup through the current Forgot password OTP flow. The academy cannot set the password. Production blocks the legacy unverified POST /students and CSV-import paths; local demo fixtures remain available. Live SMS setup requires an approved 2Factor adapter/configuration; mock 123456 is limited to permitted local demos.
- Missing before the full 1.3 gate: provider-tested one-time password setup links delivered directly to each mobile, WhatsApp contact switches when eligible, immediate printable-card result view, and an interactive mobile browser walkthrough. The current Forgot password route is a tested functional password setup fallback, not the specified pushed setup link. Phase 1.3 is therefore not marked fully complete.
- Verification: `npm.cmd run check` passed; `npm.cmd run test:security` passed on restored historical and fresh schemas, including wrong/right codes, no partial registration, self-service password setup, student/parent ID login, staff permission denial and tenant isolation. Encrypted 45-table pre-migration backup saved, local migration applied with dedicated migration role, `npm.cmd run db:drift` found no difference, and local API /health returned 200.

### 2026-12-22 - Phase 1.3 follow-up UX
- Registration completion now keeps a persistent result screen with student and parent IDs. Academy admin can open the newly created student profile directly, where the existing front/back ID card preview and downloads are available; admissions staff sees only the result and cannot open the wider directory.
- OTP entry now validates both six-digit fields and focuses the first invalid control, displays a five-minute countdown and resend wait, disables submission after expiry, and labels restarting accurately. Responsive Tailwind layout remains bounded by max-width and flexible actions. `npm.cmd run check` passed after navigation changes.
- No WhatsApp selector was exposed while Basic plan enforcement, MSG91 connection and recipient consent are not implemented; collecting an inert preference or sending to an unverified alternate number would be misleading. One-time pushed setup links and provider-tested live SMS still block the full Phase 1.3 gate.
- Interactive desktop/mobile browser inspection was attempted, but the configured computer-use runtime failed to initialize with `failed to write kernel assets: The system cannot find the path specified`. The owner will check the live UI; do not record interactive verification as passed.

- Fixed the admissions staff roll preview endpoint to use the same canAdmit authorization as registration; without this, an authorized staff member could remain on Loading. Security assertions cover allowed preview and denial after permission revocation. Final sequential npm.cmd run test:security passed, including restored and clean migration rehearsals, verified registration, tenant isolation and staff revocation.

## 2026-12-22 - Phase 1.4 shared academy login
- Per updated master plan (1), section 23, Phase 1.4 belongs to Academy admin, staff, faculty, student and parent. All five continue to use one existing login page and tenant-scoped backend login; no Company-panel screen was added. Earlier development-plan 1.4 database/security label is superseded for panel ownership.
- Added inline academy-code and numeric identifier validation to the shared form. Six-digit student rolls remain accepted alongside verified mobile and public IDs. Added API security regression coverage for all five roles through the same login endpoint and denial when the same identifier is used in another academy. Existing password/MFA, mobile ambiguity, role-switch and session checks remain in the suite.
- npm.cmd run check passed Prisma validation, API types and Next production build. npm.cmd run test:security passed including new five-role cases, original-data restore, migration replay and tenant-isolation suite. Interactive desktop/mobile browser verification remains pending because the computer-use runtime failed to initialize; the owner will check the live UI.
- Phase 1.3 live 2Factor provider test is deferred by owner until credentials are added tomorrow; this is a recorded exception to proceed with 1.4, not a claim that 1.3 is complete.

## 2026-12-22 - Phase 1.5 legacy family activation slice
- Updated section 23 places this task in Academy Admin, Student and Parent only. Added an admin-only, tenant-scoped pending student/parent account inventory (first 100, bounded query) with public IDs and masked mobile suffixes. Staff, faculty and other academies cannot read the list. Existing accounts and IDs are unchanged; no bulk mutation or auto-activation is performed.
- Academy admin can copy a per-account setup URL from Students. The URL contains academy code and public ID only. On opening it, the shared login page opens Create password with those fields prefilled; the recipient still enters the registered mobile, receives an OTP, and sets a password through the existing single-use challenge flow. Automatic delivery of a setup link is pending the approved live 2Factor adapter and template test. Do not represent a copied link as proof of delivery or completed activation.
- npm.cmd run check passed Prisma validation, API types and production web build. npm.cmd run test:security passed restored historical data, clean migration replay, pending inventory scope, admin/staff denial, prior activation flow, tenant isolation and other security checks. Interactive mobile browser inspection remains unverified due the configured computer-use runtime error. Phase 1.5 is partial until delivery and live OTP checks can be completed.

## 2026-12-22 - Phase 1.6 staff permissions slice
- Academy Admin can now choose admission access when creating staff; new staff default to no admission access. Staff listing shows the current permission and has a confirmation dialog to grant or revoke it. PATCH staff/:code/permissions is admin-only, academy-scoped, idempotent and audited. Admissions endpoints and the next-roll preview recheck canAdmit on each request, so revocation takes effect in existing sessions; Staff continue to see only their own enquiries.
- npm.cmd run check passed Prisma validation, API types and Next build. npm.cmd run test:security passed including denied self-edit, cross-academy refusal, immediate admission revocation, audit row, prior tenant isolation and migration/recovery checks.
- Full Phase 1.6 remains open for named counsellor/front-desk/accountant profiles and independent enquiry/finance permissions. The current schema has only canAdmit; do not treat this slice as a complete role matrix. Finance access belongs with the Phase 1.7 fee workflows. Desktop/mobile interaction review remains pending.

## 2026-12-22 - Phase 1.6 staff registration page and checkbox permissions
- Moved staff creation and access editing out of the popup into full workspace pages under Staff > Register staff / Edit access. New staff has independently checked Enquiries and Student registration permissions; both default deny. Existing staff received canEnquire=true in additive migration 202612220005_staff_enquiry_permission so their current enquiry work is preserved. Admin-only permission edits update both flags transactionally and audit each changed grant. Enquiry APIs recheck canEnquire on every request; verified admission and next-roll APIs recheck canAdmit. Staff sidebar and command palette show only assigned tasks.
- Expanded the shared Tailwind Checkbox with controlled, disabled and description states. Applied it to staff access, account security, SMS confirmation, academic filters, batch-plan copy and timetable repeat controls. Assessment answer choices retain their tailored multi-select/radio controls and use brand colors.
- Created encrypted backup before local migration; restored historical upgrade and clean migration replay passed in npm.cmd run test:security. Local migration deployed to XAMPP, db:drift found no difference, existing staff backfill checked (2 of 2 have enquiry access), API branding query and web route returned 200. npm.cmd run check and npm.cmd run test:security passed. A stopped XAMPP mysql service was restarted as a hidden local mysqld process bound to 127.0.0.1; API resumed. Live desktop/mobile walkthrough still needs user review. Finance permissions remain in Phase 1.7.

## 2026-12-23
- Admission verification now resends OTP separately to Student or Parent. Each recipient has an independent cooldown; a resend leaves the other code and the original expiry untouched. The verification UI shows both registered mobile suffixes.
- Fixed admission OTP validation and wrong-code feedback for Student and Parent separately.
- Redesigned the admission completion screen with compact student and parent ID cards, verified status, password setup guidance and a prominent profile action.

- Phase 1.6: Academy Admin can deactivate/reactivate staff; login and existing sessions are revoked while records remain preserved.

- Phase 1.7: Program installment templates now prefill new admission schedules with exact-paise allocation.

- Phase 1.7: Admission API now applies program installment defaults for clients that omit fee rows.

- Phase 1.7: Academy Admin can close or reopen programs for new admissions without deleting enrolled students.

- Phase 1.7: Academy Admin can edit optional program year, exam type, level and dates; tenant-scoped, audited and migration-tested.

- Phase 1.7: Added an optional percent calculator to the admission discount form, retaining rupee-based approval and fee snapshots.

- Phase 1.7: Optional suggested admission payment is included within the program fee and paid only after an audited collection confirmation.

- Phase 1.7: Academy Admin Fees view gained a scoped monthly report of consumed staff-approved discounts by program and counsellor.

- Phase 1.7: Monthly Fees discount report now separates direct Academy Admin discounts from consumed staff approvals, using admission-time snapshots.

- Phase 1.6/1.7: Added an Academy Admin controlled Staff fee collection permission. Authorized Staff can view dues and record verified payments; export, refunds, installment changes and student academic profiles stay restricted. Grants and revocations are audited.

- Phase 1.6: Added academy-specific named Staff roles, custom role editor and starter templates for live rights. Role assignments override legacy flags, update immediately in existing sessions and are audited. Fee viewing and payment collection are separate role rights.

- Staff directory: grouped Manage roles beside Add staff and added distinct Active, Pending activation and Deactivated status badges.

- Phase 2.4: added owner-only Company Mail outbox view and audited failed-mail retry. Mail contents stay encrypted and are never returned by the listing API. Development notices carry a local-preview scope that the production worker will not deliver, even after a database copy. Added a preserving migration, restored-copy rehearsal and security coverage.

- Phase 2.1: added optional encrypted authenticator enrollment for Company Owner and Academy Admin, six-digit TOTP sign-in, one-time recovery codes, replay and lockout protection, and a fresh-code requirement for privileged password changes. Existing accounts retain SMS sign-in until they enroll; no live account was switched by the agent. Scratch security suite passed.

- Phase 2.2 initial version: private Company Owner URL and signed entry cookie (superseded by the stable routes below); separate production `__Host-` session cookie, 30-minute idle expiry, tighter sign-in limits and failed-attempt audit events remain.

- Owner route revision: replaced the random Company URL with `/panel`, scoped academy login to `/<academy-code>`, reserved `/referral` for partner accounts, and removed the signed entry URL requirement. Company Settings now links to authenticator setup; privileged remembered-browser bypass is disabled.

- Added a responsive 404 page with clear navigation for unknown routes and academy codes. The login page remains unchanged.

- Moved shared account security to a full Profile page. Every workspace header now offers My profile and Sign out in an account dropdown; Company Settings links to the same profile controls.

- Expanded the shared Profile page to the workspace width and organized security actions into responsive sections.

- Phase 2.4: tested emailed Academy Admin setup and resend against disposable scratch data. Separated Admin setup challenges from Student/Parent activation, blocked ordinary Admin OTP activation from bypassing the setup link, and retained failed token attempts in rate limits.

- Phase 2.4: added owner-visible onboarding readiness to the pending Admin setup dialog, showing setup-email state and whether academy SMS is unavailable, local demo only or configured without a proven live connection.
- Phase 2.6: recorded the locally observed scheduled integrity run (195 events, passed); unattended overnight operational confirmation remains open.
- Phase 2.7: added separate Company-managed Partner accounts, encrypted payout/KYC data, email-based one-time setup, mandatory authenticator enrollment, `/referral` sign-in and a scoped partner profile. Company Owner actions include edit, activation/deactivation with session revocation, bounded setup-link resend, step-up audited payout-detail reveal and verified authenticator reset. Reused six-box OTP entry for Partner sign-in and Company Owner step-up actions. Migration, partner security suite and `npm.cmd run check` passed locally; live Brevo delivery and authenticated responsive browser review remain unverified. Referral leads and earnings remain Phase 3.
- Referral workspace UI: redesigned `/referral` as a responsive two-panel sign-in and account setup experience, with a compact mobile view, visible password toggle, shared inline field validation, clear error state, six-box authenticator entry and matching recovery-code/profile layouts. `npm.cmd run check` passed.
- Main entry and password recovery: redesigned `/` as the matching academy entry screen with direct Company and Partner links. Added Partner self-service password reset through a short-lived, one-use registered-email link; reset revokes sessions but keeps TOTP mandatory. Unregistered addresses receive the same response. Local requests are preview-only; production requires enabled Company Brevo mail. Clean migration replay, full scratch security suite, local encrypted backup, migration deployment and drift check passed. Brevo inbox delivery remains unverified.

2026-12-30: Added Phase 1.7 first-payment reconciliation regression for INR 50,000 / 2,000 / 48,000 across monthly fee register and family receipts. Isolated API suite passed. Backup restore attempt encountered mysql EOF.

## 2026-12-30 - Enquiry details and admission reuse

Academy enquiries now capture optional guardian contact, class, school, target exam/year, birth date and address. Admission preloads the relevant enquiry fields and stores academic context on confirmed students. Existing records remain valid through nullable columns. The local migration used the dedicated migration account after an encrypted backup.

## 2026-12-30 - Enquiry form page and placeholders

New enquiry now opens as a full workspace page with its section in the URL. Text, mobile and number inputs provide examples; date inputs retain native date selection and the exam select has a choice prompt. Existing follow-up dialog remains available. Web TypeScript passed and the local academy route returned HTTP 200.

- Phase 3.0 recovery gate: verified the latest encrypted backup in an isolated MariaDB, compared the restored ordered dump, applied pending migrations on the restored copy, checked that student enrollments and member IDs stayed unchanged, and passed fresh migration replay/drift/history checks. The live academy DB was not modified. Full isolated API security suite and proxy-ingress checks passed. Authenticated desktop/mobile Plans walkthrough remains open because the browser access host was unavailable.
2026-12-30 Phase 3.0. Owner publication now previews saved features and copy. Publish requires the reviewed content and compares it under the plan lock. API and web TypeScript passed. Controller checks with simulated authentication and storage verified admin denial, stale description rejection without writes and matching publication. Visual desktop and mobile checks remain open.
2026-12-31 Phase 3.1: Added read-only monthly plan quote with IST student-day counting, version rate calculation, safety blockers, and Company/Academy views. Scratch security and production build passed; no invoice or payment is enabled.
2026-12-31 Phase 3.1: Monthly quote now lists affected enrollment records for review and exports the daily count as CSV. Missing dates and overlapping plan assignments keep amounts blocked; no historical records were auto-corrected.
2026-12-31 Phase 3.1: Added Company Owner evidence-based enrollment history correction from blocked quotes, with scoped locking, conflict checks and transactional audit. Academy quote review stays read-only.
2026-12-31 Phase 3.1: Added public published-plan comparison and sample full-month estimate. The public endpoint excludes drafts and internal IDs; no billing activation.

- 2026-12-31: Monthly pricing quote month control now uses the shared themed calendar popover with a 12-month grid, year navigation, current-month shortcut and keyboard/outside-click dismissal. Web TypeScript check passed; browser visual review deferred per user preference.

2026-12-31 Phase 3.1 company leads: Public /plans now accepts a consented contact/demo request (academy, contact, plan interest and estimated students). POST /public/leads validates fields and consent, applies durable IP/contact rate limits, and deduplicates retries by request ID. Company Owner-only /company/leads lists 30 at a time, filters by status, and records follow-up status/date/note with Company audit; Academy Admin cannot read or edit. No student identity, payment or referral attribution is created. New SalesLead table was applied after an encrypted authenticated 66-table backup. Clean scratch migration replay and full isolated security suite passed, including malformed consent, duplicate retry, unauthorized/admin denial, owner update and audit. npm.cmd run check, db:validate and db:drift passed. Local /plans and /health returned 200; unauthenticated lead list returned 401. Browser visual walkthrough and real contact delivery are unverified; public request is stored for owner follow-up in the Company panel.

2026-12-31 Phase 3.1 — Company Offers and /plans share GET /public/estimate. Owner-only audited creation and permanent stop, inclusive IST dates, eligible plans, whole percentages, duration and capacity checks. Full-month previews consume no uses. Redemption at checkout and partial-month policy remain deferred. Encrypted backup, migration deployment, drift, npm check, final web types and scratch security passed. Local plans returned 200 and anonymous company offers 401. Browser visual review deferred.

2027-01-01 Phase 3.1 offer quote continuation: Company and Academy Admin monthly quote panels accept one offer code and show eligible-line discount, net before tax, average seats and student-days. Shared integer-paise rounding covers the V3 550-seat example (INR 5,500 base, INR 1,100 saving, INR 4,400 net). Availability is checked server-side; blocked quotes do not show a discounted amount. Preview makes no redemption. npm.cmd run check passed; scratch security suite rerun follows. Browser visual walkthrough remains pending.

2027-01-01 verification update: Focused compiled quote arithmetic passed the V3 550-average-seat example, eligible-line selection and half-paise rounding. npm.cmd run check and complete npm.cmd run test:security:scratch passed after isolated MariaDB startup retried once. Dev restarted. /plans returned 200; unauthenticated pricing quote returned 401. Browser visual acceptance is still unverified. No offer was redeemed and no invoice was issued.

2027-01-01 Phase 3.1 monthly close snapshot: Company Owner can close only a completed IST month from the pricing quote UI. The API serializes on the academy row, recalculates within a transaction, rejects blockers and duplicate closes, stores daily counts, rate-version lines, discount preview and amount in an immutable per-academy/month snapshot, and writes a Company audit event. Academy Admin can read its own closed basis. No invoice, tax or collection is created. First scratch test exposed empty-body handling for a missing snapshot; API now returns an explicit closed:false result. The full scratch security suite passed after this fix, covering owner/admin boundaries, current-month rejection, one successful zero-seat close, duplicate rejection, snapshot read and audit. npm.cmd run check passed, encrypted authenticated 68-table backup preceded local migration, db:drift found no difference, /plans returned 200 and unauthenticated closed-basis read returned 401. Browser visual review remains pending.

2027-01-01 Phase 3.2 invoice review draft foundation: Company Owner can prepare one reviewed draft per closed academy/month basis from the pricing panel. Draft snapshots academy legal/display name, month and subtotal, and links the immutable closed period. Owner-only preparation is transactionally serialized and audited; Academy Admin can read only its own draft. No invoice number, tax calculation, payment collection or issued document is created in this slice. Clean scratch migration replay and full isolated security suite passed, including closed-period requirement, owner/admin denial, duplicate rejection, immutable basis link, academy isolation and audit. npm.cmd run check passed, encrypted 69-table backup preceded local migration, db:drift is clean, /plans returned 200 and unauthenticated draft read returned 401. Browser visual acceptance remains open.

2027-01-01 Phase 3.2 company billing profile: Added owner-only billing identity form and API for legal name, address, state code, optional GSTIN/SAC and invoice prefix. GSTIN/state consistency is checked; privileged writes are audited with only the GSTIN suffix in audit data. This is review data only: no tax rate, invoice number, issued invoice, payment or provider call. Added owner/admin/anonymous and validation tests. Encrypted authenticated 70-table backup preceded migration; local deploy, clean scratch replay, npm.cmd run check, db:drift and complete test:security:scratch passed. Browser visual acceptance and accountant tax classification remain open.

2027-01-01 Phase 3 review. Aligned invoice creation and read responses, preserved encrypted academy GSTIN in new drafts, aligned prefix limits, cleared issue fields on context changes and grouped plan history by academy in SQL. Added opt-in PHASE_TIMING and scratch issue, duplicate and audit checks.
