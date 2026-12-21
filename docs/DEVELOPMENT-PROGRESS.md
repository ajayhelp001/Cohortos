# Audit baseline • 2026-12-15

**Integration planning update** — [Provider choices and setup rules](INTEGRATIONS.md) approved on 15 December 2026. Category-based settings and real adapters remain pending. Existing credentials and runtime behavior are unchanged.

**Phase 1 foundation only. Gate 1 remains open.** Compared README, source, Prisma schema, local tests, v2 PDF and V2.1-DECISIONS.md. The README predates the installed dependencies, lockfile and successful validation.

## Evidence by area

| Area | Observed | Remaining |
| --- | --- | --- |
| Platform and tenancy | Owner list/create code, slug login, server membership checks, tenant composite keys and bounded reads | Verified domains, consistent context, staff permissions, entitlements and broader isolation evidence |
| Identity | Email/password, salted scrypt, cookie JWT. One role per tenant/user pair | Public ID or verified mobile login, multi-role grants, OTP activation, TOTP, recovery, revocation |
| Admission | Transaction creates student, new guardian, link and batch association. Tenant/enrollment uniqueness | Manual enrollment, CUID keys, no counters or history. No existing guardian reuse, verification workflow, child picker, fee schedule or ID card |
| Academics | Batch creation and scoped lists of students, results, resources and punches | Timetables, imports, publication, summaries, teacher workflows and full academic model |
| Branding | CohortOS fallback, display name, tagline, HTTPS logo and two colors, admin settings | Separate editable academy/app identity, favicon, welcome text, verified host selection |
| Integrations | Encrypted configuration and metadata only | Mock adapters, tested real adapters, fees, verified webhooks, messaging and reports |
| Operations | Audit event writes, npm scripts, local smoke suite | Migration history, CI, backup/restore evidence, monitoring, worker and storage abstraction |

## Security priorities before pilot

- **High** — Administrative registration accepts both passwords. GuardianLink has no verification state and the parent scope accepts a matching link alone. Require independent activation and verified links before family access. The composite key allows many-to-many links but the creation flow always creates a guardian.
- **High** — Owner and admin have no second factor. Logout clears a cookie without server revocation. Require TOTP, recovery codes and session invalidation. Keep demo accounts and shortcuts out of production.
- **High** — Current smoke checks compare selected reads and role denials. Add negative coverage for foreign IDs across writes, linked children, assigned batches, resources, exports and future jobs. No cross-tenant disclosure was demonstrated by these checks.
- **Operational** — Process-local IP throttling may group proxied clients. Synchronous scrypt blocks the Node event loop. Validate origin configuration at startup, plan asynchronous password upgrades and test under load.

## Premium UI patch assessment

Partial alignment by source inspection. No patch artifact or Git history establishes the latest revision. page.tsx and globals.css show Lucide, tenant colors, mobile sidebar toggle, search, action drawers, table empty handling and reduced motion. Login defaults to demo and offers role shortcuts. Inter is declared as a CSS preference. No shared shadcn library, complete font loading, desktop collapse, command palette, skeleton system or dedicated permission-denied experience found. Visual quality, accessibility and mobile behavior need browser review.

## Validation record

- Git status failed because D:\cohortos has no Git metadata. Prior changes and patch provenance cannot be established. No repository initialized.
- npm.cmd run db:validate passed. No live drift check, migration, push, reset or seed.
- npm.cmd run build passed API TypeScript and Next.js 15.5.29 production build, including type checks and four generated static pages.
- tests/smoke.mjs passed against localhost:3000/backend/ using local demo credentials. Covered six logins, unauthenticated denial, session roles, restricted branding/integration writes, academy creation denial, wrong academy login and disjoint student IDs. No successful business writes tested.
- The active Next dev server briefly returned HTTP 500 and missing assets after build. Refreshing the config timestamp restored HTTP 200 for / and its referenced static assets. Avoid concurrent builds against the same .next directory.
- No browser interaction, production deployment, provider testing, concurrency tests, restore drill or pilot verification. Start with DEVELOPMENT-PLAN.md step 1 after review.
- Repeat smoke run stopped on the sixth login (HTTP 400). This matches the per-IP limit in apps/api/src/main.ts of 12 attempts per 10 minutes, including successful attempts. One complete suite consumes seven attempts. The response body was not captured. Space runs by a full window or use an isolated test instance.

## 2026-12-15 - Phase 1 validation

Chrome desktop 1366x800 and narrow 390x800 previews showed demo login and authenticated admin overview without horizontal page overflow. Narrow viewport only, no physical Android test. Login preselects demo branding and the overview banner occupies substantial mobile space.

npm.cmd run check passed Prisma validation, API no-emit type checking and a temporary Next production build. This checks the current web sources without web .env files. Keep npm run build for release outputs when dev is stopped. The live root and linked static assets returned 200 during and after validation.

Expanded tests/smoke.mjs passed on local fixtures. Compared demo admin, student, parent and faculty reads against apex admin data for students, batches, attendance, results and resources. Limited to returned rows and seeded roles. Same-tenant unrelated users and write isolation still need dedicated tests. Git metadata remains absent. Backup and restore rehearsal pending before migrations.

## 2026-12-15 - Login preview

Chrome at 1366 and 390 pixels showed the new CohortOS form without horizontal overflow. Demo academy branding loaded and admin sign-in reached the dashboard. npm run check passed before a final password toggle state correction, then Chrome verified rapid toggling and sign-in. See docs/previews. Academy code still means slug. Mobile activation and ID login remain pending.

## 2026-12-15 - Academy dashboard

npm run check passed before final mobile table CSS. Chrome verified admin overview at 1366 and 390 pixels, mobile menu, directory fit and no-match search, sidebar toggle, quick menu and opening/closing both forms without submissions. Search filters up to 200 loaded students and previews five. No backend or schema changes. Local screenshots excluded from Git because they contain demo records.

## 2026-12-15 - Form usability

npm run check passed. Chrome verified centered forms, required field blocking, batch selection, student step navigation and retained values, batch popup, academy steps and scroll locking. At 320x360 only the field area needed scrolling and the footer stayed within the viewport. Tests stopped before saving. Physical mobile keyboards were not tested.

## 2026-12-15 - Input checks

Build passed before final dropdown positioning adjustment. Chrome verified the revised mobile-width popup, required selection, FormData value, keyboard environment selection and search focus. Forced autofill pseudo-state showed a white inset. No real saved credentials tested or records submitted.

## 2026-12-15 - Validation checks

npm run check passed. Verified sign-in toast, blank login, batch, student, batch selection, email, password and API key errors in Chrome. First invalid field receives focus. No successful business write or deletion tested.

## 2026-12-15 - Motion checks

npm run check passed. After refreshing cached development config, Chrome recorded popup and dropdown enter/exit animations, backdrop fades, mobile sidebar transitions and page reveal. Reduced-motion emulation suppressed transitions and both dialogs closed. No records submitted.

## 2026-12-15 - Phase 1 review

Shared UI patterns are established. Login and academy overview were redesigned. Admission, guardian, attendance and results workflows remain partial. Gate 1 is open. Prioritize recoverable schema baseline, tenant enforcement and identity before expanding admissions.

## 2026-12-15 - Local database and security foundation

All 12 live InnoDB tables matched the Prisma schema. Captured and authenticated an encrypted local backup. Restored on disposable loopback MariaDB, compared the ordered dumps byte for byte, replayed the initial migration on an empty schema and verified baseline registration on the restored copy. Live tables and migration history unchanged.

npm run db:drift, npm run check, local read smoke and npm run test:security passed. Tests covered origin configuration, password compatibility, throttling, signed sessions through normal login, two-tenant and unrelated-user access, cross-tenant admission rejection, role denials, unexpected input, metadata-only credential responses, duplicate batches, successful batch and student creation and audit events. Business writes ran only on disposable fixtures.

Pending work includes source control and CI, approved live migration registration, scheduled off-site backups, host verification, centralized authorization, session revocation, multi-role identity, OTP and TOTP. See DATABASE-RECOVERY.md.

## 2026-12-15 - Step 4 migration adoption and Step 5 public IDs

Applied baseline metadata and additive identity migration on local XAMPP after a verified pre-migration rehearsal. All ten original memberships now have login IDs. Existing Student.enrollment values and CUID relationships were preserved. The fixed academy slug supplies the uppercase prefix. New admissions allocate student and guardian IDs atomically. New academy administrators get AIDs. Seed fixtures support FIDs. SID and ENQ are reserved types awaiting their respective workflows.

Verified schema drift, migration status, restore before and after migration, isolated concurrent registration, rollback, cross-academy denial, existing roles and new ID login, build and desktop/mobile registration preview. Windows locked the Prisma engine DLL during generation. The generated JS and types updated and engine hashes matched. The first post-change restore check stopped during Prisma validation and a full repeat passed.

Sign in with academy demo and DEMO-AID-0001 using the existing demo password. Email fallback remains for compatibility. The platform owner still uses email. Remaining Step 5 work includes verified mobile activation, recovery, TOTP, session revocation, multi-role grants and staff/enquiry provisioning. Git metadata, CI and scheduled off-site backups remain pending.

## 2026-12-15 - Academy dashboard and shared navigation

Completed the light dashboard and shared workspace navigation. Attendance uses IST and supports 7, 30 and 90 days. Student and batch totals reflect current records. Individual module redesigns and remaining Step 5 authentication tasks are still open.

Passed npm run check, npm run test:security and login smoke tests. Verified academy isolation and role restrictions. Checked Chrome layouts from 320 to 1540 px, filters, table views, search, sidebar and registration dialogs. Saved desktop, tablet and mobile previews under docs/previews. Physical devices and frame rates were not tested.

Academy colors now flow through shared theme variables. Publish branding updates the current workspace. Draft colors remain scoped to the preview. No migration required.

Foreground colors deployed to XAMPP after encrypted backup. Restore rehearsal, fresh migrations and isolated branding update, invalid input, session, public branding and academy isolation checks passed. Windows locked the Prisma engine during generation. Generated types and runtime updated and DLL hashes matched.

## 2026-12-15 - Step 5 activation and authentication

Encrypted backup and additive XAMPP migration applied. Prisma engine rename was locked, generated types and JS updated and engine hashes matched. Build passed. Chrome checked mobile activation and recovery forms, validation, student login, account security, verification form and logout, plus desktop admin MFA challenge. No live administrator enrollment. Mock OTP is visible only in the local development/test flow. No live SMS delivery. India numbers accept 10 digits or +91. Primary roles remain tied to membership. Additional grants are scoped to faculty and parent. Staff and enquiry provisioning, production delivery, shared challenge storage and broader Phase 1 gates remain open.

Final npm run test:security passed including recovery rehearsal, clean migration replay, activation, verified login, ambiguous mobile rejection, password reset, mock exclusion, expiry and attempt limits, TOTP enrollment, single-use recovery, role checks, cross-user device protection and revocation.

Chrome checked Account security with five simulated sessions and long device strings at 320, 390 and 1399 pixels. No horizontal overflow or buttons extending past the right edge.

Step 5.1 SMS added for activation, recovery and mobile verification. Passed offline provider contract tests, permissions, encrypted credential isolation, mock restrictions and database recovery. Chrome checked provider fields and layout at 1399, 390 and 320 pixels with fixture API responses. No live credentials configured or paid messages sent. Live validation and delivery receipts remain open.

## 2026-12-15 - Step 5 provisioning and Step 6 intake

Super Admin creates staff in Staff. Share the SID and academy code for registered mobile activation. Staff use the management shell with their own enquiries only. Super Admin can access all academy enquiries and admit once through the registration dialog. Name and mobile prefill from the enquiry. Program is shown for reference and batch selection is explicit. Enquiries retain their ENQ code and link to the student EID.

Encrypted backup, upgrade rehearsal, clean migration, XAMPP deploy, build and isolated security suite passed. Windows locked Prisma engine replacement but generated types and runtime updated and DLL digests matched. Isolated tests cover SID activation, ENQ login rejection, staff scope, cross-tenant denial, follow-ups, duplicate conversion and audit count. Chrome used fixture API data at 1280 and 320 pixels. No real accounts or enquiries added. Existing guardian linking, fee schedules, ID cards, imports and student profiles remain in Step 6. Production OTP delivery still needs live validation.

## 2026-12-15 - Step 6 admissions and student management

Added four-step registration, date of birth and address, verified PID and email linking, additional guardians, optional fee installments, batch transfers, enrollment history, searchable role-scoped profiles and digital ID cards. Existing batch history starts with an unknown start date. Families can select their linked records. CSV import previews up to 500 rows with validation and explicit confirmation.

Encrypted backup, migration rehearsal, XAMPP deploy, npm run check and npm run test:security passed. The Prisma DLL rename was blocked by Windows. Generated types and runtime updated, engine hashes matched. Isolated API checks included 500 preview rows with one invalid record, a small commit, parent and sibling scopes, multiple guardians, faculty field restrictions, duplicate fee dates, tenant separation and transfer history. Chrome with simulated API responses checked CSV preview and confirmation, ID download, profile and 320px registration. The 360px invalid-row preview passed. Live records were not used for test admissions. Full 500-row commit performance, production messaging and payments remain unverified.

Student cards. Encrypted backup and restore rehearsal passed before migration 202612150006_student_photo on XAMPP. Windows blocked replacement of the in-use Prisma engine. Generated client updated, DLL hashes matched and npm run check and test:security passed. Isolated API checks covered photo sanitization, restrictions, invalid data, update and removal. Chrome fixture checks covered desktop and 320px photo editing, admission upload, front and back PNG dimensions and PDF page count. No real student media supplied. Physical print alignment has not been tested.
Visually checked the centered reverse ID in Chrome. Fixture PNG and two-page PDF download tests passed.

Card contacts and branded line artwork verified with Chrome fixtures, both PNGs, two-page PDF and 320px editor. npm run check and isolated security tests passed, including contact field restrictions. Missing numbers display as Not provided.

Card colors migration 202612150007_card_colors applied after encrypted backup and restore rehearsal. Windows blocked Prisma engine replacement, hashes matched and client types and runtime updated. Security suite passed including admin-only writes, isolation, branding independence and reset. Chrome fixtures verified both PNG header pixels, two-page PDF export and mobile reset.


## 16 December 2026 - V3 product decisions

See [V3 master](CohortOS-V3-Master.md) and matching PDF and DOCX. Use 2Factor for SMS and MSG91 for WhatsApp outside Basic. Keep attendance lookups local. Optional OpenAI requires company enablement and institute Super Admin key management after Gate 2. Existing phase gates remain. Documentation only. PDF reviewed across 16 pages and Word structure checked. No application or database changes.

16 December 2026 - Ask CohortOS is planned for Basic, Standard and Premium. V3 sections 4 and 13 describe local, on-demand answers without paid AI. OpenAI remains optional. Verify database load before release. Documentation only.


16 December 2026 - V3 section 17 supersedes earlier TOTP requirements for future implementation. Replace authenticator enrollment with password plus SMS for privileged users after verifying owner and academy recovery. Restrict 123456 to explicit loopback demo challenges before 2Factor activation. Invalidate mock challenges on activation. Never fall back to mock OTP. Preserve the current responsive light UI, test charts and deliver documented shared APIs at final handoff. No runtime changes.


## 16 December 2026 - V3 section 17 development

Admin and platform login now use password plus a verification challenge. Authenticator enrollment retired, legacy fields retained. Existing privileged sessions require fresh sign-in. Added one-use academy setup code, recovery, explicit loopback demo mode, tenant-specific 2Factor cutover and chart tap support. Local demo API returned the expected ticket with no authenticator URI. Production build and isolated restore/security suite passed. Chrome fixture tests checked OTP inline validation, recovery switching, chart/table interaction and horizontal overflow at 320, 375, 768, 1024 and 1440 px. No live SMS, physical handset, full workspace audit or native app integration tested. Review onboarding, provider delivery and recovery before rollout. Final API handoff remains scheduled for the end of development.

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

## 2026-12-16 - 1.7C verified locally
Applied incremental migration 202612160004_timetable after encrypted backup and recovery checks. npm.cmd run check, test:security and db:drift passed. Isolated MariaDB tests covered teacher and batch collisions, concurrent submissions, cancellations, holidays, tenant and family access and audit events. Chrome with mocked responses checked four roles at 320, 375, 768, 1024 and 1440 px with no horizontal overflow. Checked time validation, scheduling, cancellation, restore, holiday toggling, week navigation and child switching. No physical device or live pilot. Reschedule by ending and replacing a series. Next 1.8 attendance.

## 2026-12-16 - 1.7C calendar follow-up
Isolated security suite passed including future sessions across weeks, holiday skipping and tenant isolation. Mocked Chrome checks passed at 320, 375, 768, 1024 and 1440 px including month navigation and faculty upcoming selection. In-app schedule only. No external notifications or physical device test.

## 2026-12-16 - Picker checks
npm.cmd run check passed. Mocked Chrome timetable checks at 320 and 1440 px verified stable content position and popup bounds, Escape on mobile, date changes, Today and outside dismissal on desktop, time selection and inline validation. Layout checks passed at 320, 375, 768, 1024 and 1440 px. Other forms share Input but were not individually exercised. No physical device checks.

## 2026-12-16 - 1.8 Class attendance
Encrypted backup, restored upgrade and clean migration replay passed on retry after regenerating Prisma. Applied 202612160005_class_marks on local XAMPP. db:drift, npm.cmd run check and test:security passed. Disposable database checks covered enrollment start and end boundaries, stale writes, correction history, revoked faculty access, family visibility and tenant isolation. Chrome with mocked endpoints covered manual save, duplicate CSV rows, CSV and XLSX preview, pending exclusion and four roles at 320, 375, 768, 1024 and 1440 px. Local unauthenticated route returned 401. No physical device or production pilot. No absence messages sent. Device automation remains Phase 2.

## 2026-12-17 · Referral and collection rules approved
Documentation only. Recorded owner-approved monthly payouts and separate tuition and subscription collection. Checked the three-institute example across Markdown, DOCX and PDF and inspected rendered PDF pages 6–7. Word layout not rendered. Phase 1.9A is next. Partner implementation remains behind Gate 2.

## 2026-12-17 · 1.9A locally verified
Encrypted snapshot of 30 tables and isolated upgrade and clean replay passed. Deployed incremental migration 202612170001_tuition to local XAMPP. Prisma drift, npm.cmd run check and isolated test:security passed. Tested duplicate references, concurrent overpayment, partial collections, tenant and role denial, masked family history and single sandbox selection. Chrome fixtures checked direct confirmation, Cashfree form submission and Razorpay field selection with layout at 320, 375, 768 and 1440 px. No physical device, provider calls, online collections, refund processing or payouts tested. The latest provider decision in V3 Markdown supersedes the earlier exports. Next 1.9B requires separate signed webhook and replay tests for both gateways.

## 2026-12-17 � Installment revisions
Encrypted 31-table backup and db:verify passed before migration 202612170002_installment_revisions. db:drift and npm.cmd run check passed. Fixed a test fixture name collision. One concurrent test run failed at login with HTTP 500. A standalone test:security rerun passed including stale edits, duplicate dates, paid deletion and amount bounds, archived payment denial, date reuse and permission checks. Mocked Chrome checks covered edit, delete, payment history, reference privacy and directory navigation at widths from 320 to 1440 px. Physical devices and live payments were not tested.

## 2026-12-17 � 1.9A fee register follow-up
npm.cmd run check and isolated test:security passed, including active schedule totals, partial payments, unpaid overdue balance, date and status filters, duplicate protection, excluded archives and tenant and role checks. One restore rehearsal failed at restored deploy. A fresh standalone run passed upgrade and clean replay. The unauthenticated export route returned 401. Chrome fixtures verified the dashboard, CSV content and filter retention, actions, mobile registration total mismatch and allocation, and direct versus multiple-child profile routing at widths spanning 320 to 1440 px. The first CSV browser wait timed out. Repeated downloads passed. No physical device or live payment testing. See START-HERE section 10. Online checkout remains 1.9B.

## 2026-12-17 · Manual payment receipt slice
Encrypted backup, db:verify, migration 202612170003_tuition_receipts, db:drift, npm.cmd run check and isolated test:security passed. Verified student, guardian and admin receipt consistency, multiple payments, duplicate rollback and snapshots after edits. Mocked Chrome checks covered the popup and preview at 320, 375, 768 and 1440 px and downloads across all three roles. Fixed nested Escape and scroll lock handling after the first build. Retested dialogs and rendered the downloaded PDF, verifying its receipt code, amount and balance. Historical names reflect the migration date. No physical device or live payment tests. Online checkout and refunds remain pending.


## 2026-12-17 ? GST billing scope approved

Planned institute tax documents and corrections for 1.9C and separate company subscription GST billing for 3.2. Documentation only. Existing receipts remain payment acknowledgments. Next is 1.9B one-time checkout and signed webhook replay tests for Cashfree and Razorpay.

## 2026-12-17 - 1.9B sandbox checkout in progress

Encrypted 32-table backup, isolated upgrade, clean replay, npm.cmd run test:security and npm.cmd run check passed. Applied 202612170004_sandbox_orders to local cohortos and verified no drift. Prisma generation reported a locked Windows engine rename. The existing and staged engine hashes matched and the updated client passed isolated API tests. Cashfree and Razorpay orders used intercepted responses. Signed fixtures tested family access, forbidden roles, wrong amounts, currencies, signatures, unknown orders, simultaneous retries and unchanged fees. A Chrome component harness checked icon presence, Link parent click and test checkout error feedback with no horizontal overflow at 320, 375, 768 and 1440 px. No physical device, provider SDK, real sandbox credentials or live payment tests. External verification and reconciliation remain open.

## 2026-12-17 - Pending checkout recovery

Added payer-scoped pending checkout recovery after profile reload. Added permission and payer isolation tests. The first test exposed a missing route, which was fixed. Repeated disposable test:security passed, including both gateway fixtures. npm.cmd run check passed. Actual provider SDK, callback delivery, timeout reconciliation and live collection remain unverified. Refund and GST functionality remain planned for 1.9C.

## 2026-12-17 - Cashfree checkout deferred by owner

Cashfree credentials and actual merchant checkout testing are deferred by owner decision until the project is ready. Continue local fixtures and independent development without requiring a merchant account. Keep actual provider checkout, webhook delivery, reconciliation and refund verification as mandatory payment activation checks before real collection. Public Cashfree DevStudio can be used to explore sandbox checkout without a merchant account, according to https://www.cashfree.com/blog/devstudio/ . Playground results do not verify CohortOS merchant credentials or callbacks.

## 2026-12-17 - 1.9C direct payment refunds

Implemented Institute Super Admin full/partial direct-payment refund requests, completion with return proof reference, cancellation and immutable history. Pending and completed requests reserve the original receipt amount. Shared installment locks serialize collections, revisions and refunds. Completed refunds reduce net received totals in profile, register, dashboard, export and sandbox balance checks. Original receipt snapshots remain unchanged. Families can view scoped refund histories. Online channels are rejected until a verified adapter is available. A refund restores fees due; an authorized fee reduction is a separate audited revision. No schema reset or seed was used.

Evidence. npm.cmd run check and isolated test:security passed including cross-tenant denial, family denial, amount reservation, duplicate completion, cancellation finality, scoped family history and net report totals. Upgrade and clean migration replay passed. Encrypted 33-table backup preceded migration 202612170005_tuition_refunds on local XAMPP. Prisma drift found no differences. Prisma generate encountered a locked engine DLL, but existing and staged engine hashes match and generated client passed all API tests. First web build identified unsupported Field props, corrected before the successful build. Interactive mobile refund dialogs were not tested this slice. GST documents and provider refunds remain pending.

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

Encrypted backup, isolated upgrade and clean replay, migration 202612170009_academy_active and local drift check passed. npm run test:security passed including signup gift, duplicate rejection, owner-only status, disabled login and session revocation. Windows locked the Prisma engine during generation. On-disk and staged engine SHA-256 matched. Chrome component harness with mocked responses passed at 320, 375, 768, 1024 and 1440 px for all three pages, overflow, gift opt-in/out payload, submenu callback and adding a question. Full signed-in browser flows and physical devices remain unverified.

Final npm.cmd run check passed including schema validation, API types and isolated production web build.

## 2026-12-17 | Registration and question editor UX revision

Student registration stacks student details, guardian and fees vertically with responsive fields inside each section. Use centered confirmation dialogs for decisions, including activation/deactivation, question deletion and saved configuration removal. This supersedes the inline academy confirmation. The editor accepts multiline prompts, separate choices with radio or checkbox keys, True/False as single choice, typed and numeric answers with acceptable alternatives. Delete targets an individual question and preserves remaining draft fields. No schema or grading changes.

npm.cmd run check passed. Headless Chrome component checks with mocked data at 320/375/768/1024/1440 px covered registration order, guardian switch, adding an installment, popup centering/cancel/confirm, deleting a question while retaining another, missing answer key and all five formats. Two tablet widths were rechecked separately using the compiled bundle after host memory pressure. Authenticated end-to-end scheduling and physical devices were not tested in this slice.

## Consolidated exam marksheets

Students, linked parents and institute administrators can download a student's consolidated PDF from a released Exam series. The PDF uses the existing scoped results, lists subject marks and maximums, and includes the series total and percentage. Absent papers count as zero. PDF generation runs in the browser and paginates long series.
Production build and isolated security suite passed. The two-paper fixture confirms timer auto-submission, release blocked while one paper is open, atomic release of both papers, repeat release and visibility for authorized roles. A headless Chrome test generated and parsed a two-page PDF with 25 papers. Signed-in download clicks were not tested in the browser.
The formal A4 marksheet layout groups student and exam details, separates the maximum, obtained and status columns, and prints the consolidated result on the final page. Browser checks generated valid one-page and two-page PDFs from the same generator. The dummy PDF is available in docs/sample-consolidated-marksheet.pdf.

## Faculty question bank

Faculty can save an editor question, search their personal bank, copy a saved question into a draft and remove saved entries through a confirmation dialog. A copy includes the answer key and marking rules and can be edited independently. Search shows up to 50 recent matches. The bank is scoped to the authenticated faculty membership.

Production build, isolated security suite, migration replay and Chrome component copy/save checks passed. Local migration 202612180001_question_bank was deployed after an encrypted backup and drift check passed. The component test used mocked API responses.

## Exam workspace and submission review

Students open attempts as a full workspace page with a timer, question navigation and a confirmation before final submission. Faculty can update the title, timing and questions of their scheduled paper before the five-minute cutoff. Group, paper type and exam series remain fixed. The API shares its grading rules with the question-by-question submission review, scoped to institute administrators and faculty assigned to the student.

Production build and isolated security tests passed, including allowed edits, rejected edits inside the cutoff, unchanged seats, and blocked review for students, parents, other tenants and faculty whose assignment was removed. Headless Chrome with mocked responses verified full-page attempt and confirmation, prefilled editing and answer review. No database migration was needed.

## Exam catalog and performance layout

Exams opens a searchable, paginated list. Faculty and administrators can filter by group, status and paper type. Students see search, status and type for their scoped papers. Paper details contain a paginated performance table and spaced answer key. Series results have their own view. The production build and mock Chrome checks passed for pagination, filters, back navigation and details at mobile and desktop widths. No API behavior changed.

## Student answer sheets and paper detail dividers

Students can view only their own submitted answer sheet after Test close. Exam answer sheets also require series release. The page shows the submitted response, correct answer, outcome and awarded marks per question. Build and isolated security suite passed. Mock Chrome checks passed for student access, answer states, and one-, two-, and four-column metadata at 320, 768, and 1280 px.

## Full-width paper answer key

Paper details use the available workspace width. The answer key shows 10 questions per page with a range selector, one column on mobile and two on desktop. Chrome checked previous, next, range jump, continuous numbering and page overflow with 100 mock questions at 320 and 1280 px.

## Answer key correction and regrading

The institute administrator and the currently assigned paper author can correct an answer key after window close and attempt finalization. A revision check prevents concurrent overwrites. Each transaction saves key history, recalculates submitted scores, and leaves credits and result release unchanged. Published results and newly generated marksheets reflect the new scores.

Production build, isolated security suite, and mocked Chrome dialogs at 320 and 1280 px passed. Isolated tests covered invalid and stale keys, role and tenant scope, concurrent corrections, score changes for the student and parent, audit history, and unchanged credit balance. The local migration was deployed after encrypted backup and drift passed. Prisma generation encountered an in-use Windows engine file, whose existing binary matched the staged binary. API type checks and isolated tests used the updated client.

## Exam reconnect and concurrent attempts

Student autosave now debounces edits and keeps at most one save request in flight. Pending edits stay in the open tab and are retried after reconnect or a transient request failure. Back to exams waits for a save and leaves the attempt visible when answers remain pending. The server deadline still applies to every request.

The disposable MariaDB suite passed with 40 concurrent starts, saves and resumes, 20 manually submitted attempts with duplicate requests, and 20 timer finalizations. Late replays preserved the recorded answers, all 40 seats were scored, and exactly 40 credits were consumed. Mocked Chrome verified coalescing, offline status, reconnect retry after a failed request and final submission. These fixtures do not establish production capacity. Pending answers do not persist after closing the tab.

## Student mistake review

Students can open Mistake review from Exams and select an eligible paper. The view uses the existing authorized submission endpoint, filters out correct responses, and supports wrong/unanswered filters, question search, pagination and per-question answer reveal. Unreleased exams, open Tests and absent students are excluded from the paper picker. Regrading revisions refresh the selected paper on the next workspace poll. No migration was required.

Mocked Chrome verified role entry via the student exam catalog, eligible paper requests, correct-response exclusion, status filtering, answer reveal, paper switching and back navigation at 320 and 1280 px.

## Practice recommendations

Recommendations reuse the authorized submission review endpoint and rank up to eight questions from the five most recent eligible submitted papers. The UI groups repeated questions with matching prompts, options, and keys, explains mark loss, and shows partial-load warnings when applicable. Mock Chrome checks at 320 and 1280 px verified ranking, eligibility, answer reveal, and navigation. No database changes were needed.

## Assessment progress, institute rankings and all-paper review

Student and Parent dashboards show up to 12 recent eligible online assessments, selectable scores, and the three lowest-scoring recent papers. Parents can switch between linked students. Institute Super Admin sees all active students with a campus-wide rank calculated from total earned marks over total possible marks for submitted eligible papers. Equal exact ratios tie, and zero eligible submissions are unranked. Group filters preserve the institute rank. Students and parents receive no ranking data, and faculty rank requests are denied. Assessments can differ by batch and difficulty, so this is a cumulative score comparison. Subject and topic analysis requires question tags.

Mistake Review can combine all eligible submitted papers, loading sheets in groups of five and keeping answers keyed by paper and question. The isolated tests verified permissions, tenant boundaries, unreleased result visibility, regraded progress and ties across different batches. Mock Chrome verified child switching, All papers, independent answer reveal and rank preservation at 320, 768 and 1280 px. No schema changes were needed.

## Assessment results, dashboard chart and schedule indicator

Student and Parent dashboards chart recent assessment percentages with selectable points. The Revision priorities section highlights only papers below full marks, and parents with two to four children can switch using visible child buttons. Larger families use a dropdown.

The Results workspace now separates Tests and Exams. Students and parents receive only their own or linked students' closed Test results and released Exams. Faculty can see their authored papers and currently scoped students; institute administrators can see all scoped batches. Closed-paper performance shows submitted, absent and finalizing students. Imported marks remain in the Exam section.

For students and parents, Test marks and in-app result notifications appear only after the Test window closes. Results use the same backend gate as progress, answer sheets and the Exams list. Unread schedules show an indicator in the Exams sidebar. Opening Exams marks schedule notices read while leaving result notices unread.

Production build and isolated security suite passed. Tests confirmed Test scores and notices are hidden until close, Exam results wait for release, and faculty cannot list or review another author's result. Mock Chrome verified child switching, trend chart, sidebar notice clearing, separate tabs, and performance rows at 320, 768, and 1280 px. No schema changes were needed.

## Separate Test and Exam progress

The dashboard now has Test and Exam tabs. Tests chart individual scored attempts after close. Exams chart released series totals grouped by batch and series, with a subject paper breakdown for the selected series. Absent assigned subjects count as zero for series progress, matching the consolidated marksheet. Rankings keep their existing submitted-paper scoring basis.

The chart labels percentages and dates and shows up to 12 points at a time. The full marks list scrolls alongside the chart at desktop widths and stacks beneath it on mobile. Selecting an older mark shifts the chart to that range. Linked-child switching preserves the active Test or Exam tab. Chrome component checks passed at 320, 768, and 1280 px with 30 Test results and mixed Exam series data. No migration is required.

Production build and isolated security suite passed. API assertions cover separate Test and Exam payloads, unopened series exclusion, consolidated marks with an absent paper, regraded marks, and unchanged rankings.

## Assessment score-change candles and marks list

Test and Exam trends use one candle-style mark per result. Its body spans the previous and current percentage, with a short line for the first result or no change. The previous score is retained at the start of each visible range. Chart marks use the academy primary and secondary theme variables and do not imply intrapaper highs or lows. The selected summary states the change in percentage points.

The marks list keeps scores and percentages in a separate aligned column, highlights the selected result with the academy theme, and retains independent scrolling. Mock Chrome checks with 30 Test results passed at 320, 768, and 1280 px. They covered rising and falling candle colors, older result selection, single-result views, tab changes, and parent child selection.

The candle chart now shows score percentages directly beside the plotted marks and earned/maximum marks where there is space. Dense charts prioritize selected labels and retain complete marks in the side list. The selection highlight is limited to the candle. Mock Chrome checks for labels, theme colors and responsive navigation passed at 320, 768 and 1280 px.

## Question subject and topic tags

Faculty can add optional subject and topic labels when authoring or editing questions. The tags survive Question Bank copies and appear in answer keys, submission review, mistake review and practice recommendations. Student and linked-parent progress shows a breakdown for the selected Test or released Exam series using only tagged questions in submitted papers. The report groups labels case-insensitively and shows correct, incorrect and unanswered counts plus net marks. Absent papers and untagged questions do not imply topic mastery. No database migration was needed because the tags live in the question JSON.

## Topic practice from progress

Students can use Practice topic beside a topic needing revision. The shortcut matches both subject and topic case-insensitively and stays within the selected Test or released series. It loads only the student's eligible submitted papers through the existing authorized review endpoint. Correct responses are excluded and answer reveal shows the correct and previous answers. This is review practice and does not change grades or consume credits. Parent progress remains a reporting view.

Mock Chrome passed at 320, 768 and 1280 px for Test and Exam entry, exact topic matching, scoped requests, answer reveal, back navigation and hidden parent actions. No API or database changes were needed.

## Faculty batch visibility

Faculty lists distinguish currently accessible batches from batches with upcoming subject assignments. Assignment rows show effective dates and status. The academic-year picker places current years first and warns when access will start later.

The Faculty Exams response includes current assigned batches independently of the paper list. The catalog and builder receive these batches during their regular refresh. The filter includes assigned batches with no papers and shows a batch-specific empty state. Future assignments do not grant early access. No assignments or academic dates in the local database changed.

## Batch management and creation pages

New batch opens a workspace page from the sidebar, Batches header, dashboard, Academic setup and command menu. The institute administrator can edit names and programs and filter the directory by program and linked records. Empty-batch deletion requires confirmation. The API checks tenant ownership and linked data, including papers without a foreign key. Updates and deletions are audited. Faculty creation, subject assignment and Academic setup creation forms also use workspace pages.

Mocked browser checks at 320 and 1280 px covered batch creation, prefilled edit, filtering and delete confirmation plus faculty and year creation pages. No schema changes were required.

Aligned the New and Edit batch fields and made the program-entry switch a compact action. Chrome verified desktop alignment and that toggling between program entry modes preserves the batch name at 320 and 1280 px.

## Timetable availability preview

Schedule class and Add holiday open as workspace pages. The scheduling page checks availability before save and shows each conflicting booking with the first overlapping date, IST time, teacher, subject, batch and reason. Changing a schedule field invalidates the preview. The admin-only preview is read-only and uses the same conflict rules as saving. Save repeats the checks inside the calendar lock. Cancellation and restore remain confirmation dialogs.

Mock Chrome checks passed at 320 and 1280 px for the page flow, conflict details, invalidation, and saving a free slot. No database migration was needed.

Prisma validation, API type checks and the isolated web production build passed. Controller checks with a stubbed database passed for role and tenant scoping, adjacent slots and stopped series. The full security suite reached its first demo login, which returned HTTP 500 before it could run the timetable scenarios.

## Timetable free-time suggestions

When a class overlaps an existing booking, the preview finds up to three nearby times between 07:00 and 21:00 IST. It keeps the date range, weekday, duration and teaching assignment. Times must be free for both the teacher and batch across the entire repeat range. Applying a suggestion immediately rechecks availability, and saving still checks under the calendar lock.

The full isolated MariaDB security suite passed on rerun, including role and tenant scope, adjacent slots, recurrence, stopped series, suggested times and concurrent saves. npm.cmd run check passed. Mock Chrome checks at 320 and 1280 px verified applying a time, automatic rechecking, resetting the preview after changes and saving the applied time. No database migration was needed.

## Upcoming timetable editing and family notices

Institute Super Admins can edit teaching assignment, dates, times and weekly recurrence from a workspace page. An edit replaces the planned part of the series from the selected session onward. Earlier sessions and attendance stay attached to the original record. Availability excludes the replaced dates and is rechecked under the calendar lock when saving. A stale edit or a change to an already started session is rejected.

Scheduling and editing write durable batch notifications in the same database transaction. The existing family bell shows them during its normal refresh cycle, with read status, IST times and links to the affected date and child. The current batch and guardian scope control access. When a class moves to a different batch, the previous batch receives a move-out notice. This uses in-app delivery.

The additive timetable notices migration was rehearsed against an encrypted copy and a clean database, then applied to local XAMPP MariaDB. Schema drift check passed. Mock Chrome checks at 320 and 1280 px verified the edit page, prefilled fields, moving the start earlier with the time picker, checking availability, saving, and the notification read and navigation flow.

The complete isolated MariaDB security suite and production build passed. Timetable tests covered early rescheduling, earlier session retention, tenant and faculty restrictions, an already started class, duplicate edit rejection, and read status for student and parent accounts.

## 2026-12-21 - Faculty form maintenance
Replaced deprecated React FormEvent with SubmitEvent in FacultyDialog. Web type check, isolated build validation and mocked create-page checks at 320 and 1280 px passed. Restarted local development services; web and API health returned HTTP 200. The originally reported console message was not supplied, so its cause remains unconfirmed.

## 2026-12-21 - Batch-centric academic setup

Academic setup now opens with batch teaching plans. Creating a batch opens its teaching plan. The institute administrator selects the academic year, custom batch start/end dates, multiple subjects and a teacher per subject in one form. Existing curriculum and teacher assignments remain linked, and additional teachers can be added. The directory shows each subject, assigned teachers and their scheduled weekly times. The Schedule class button prefills the existing timetable form. Faculty assignment removal continues through the existing Faculty workflow.

An additive BatchTerm migration stores dates per academy, year and batch. Legacy batches use academic-year bounds until a term is configured. Batch plan writes are scoped and transactional under the calendar lock, preserve existing subjects and teaching assignments, and reject dates excluding existing scheduled sessions. Timetable preview and save enforce the batch dates. Existing role access continues to use academic-year and membership rules. Applied the reviewed migration to local XAMPP after an encrypted snapshot and restored upgrade rehearsal. Schema drift passed. Mock Chrome tests at 320 and 1280 px verified five-subject selection, teacher selection, date prefills, save payload, schedule navigation and layout.

Full isolated security suite passed on rerun, including five subject mappings, distinct faculty assignments, duplicate submission, foreign scope and class date bounds. Production build and final separate API/web type checks passed. Local web and API returned HTTP 200.

## 2026-12-21 - Academic planning usability

Added current active-student counts, subject/teacher totals, batch period status and incomplete-plan indicators. Copy setup imports subjects and optionally assigned teachers into an editable draft. Saving uses tenant-scoped validation, calendar locking and idempotent bulk records; dates and existing schedule history are preserved. Scheduling several weekdays uses a single transaction and checks all selected days for conflicts. Free-time suggestions must work across every selected day. The read-only weekly timetable and faculty availability view use the already scoped calendar response. Cancelled classes retain their reserved slots.

Added Phase 1 basic syllabus tracking with named topics, completion counts and percentages. Institute Super Admin can add/rename topics, remove unused topics with confirmation and mark completion. Assigned faculty can update completion during the active batch period. Other roles and other academies are denied. Version checks prevent stale changes, and completion/reopening and admin edits are audited. Advanced visual scheduling, temporary substitute teacher workflow and detailed learning automation remain in Phase 2 after Gate 1. Applied the additive syllabus migration after an encrypted local backup and successful restored upgrade rehearsal. Local Prisma drift check and mocked Chrome checks at 320 and 1280 px passed for copy, multi-day scheduling, weekly availability and syllabus completion.

Production build, full isolated MariaDB security suite and migration replay passed on rerun. Tests covered copied multiple faculty, cross-tenant denial, atomic rollback of a multi-day clash, duplicate booking rejection, syllabus topic creation/rename/removal, stale progress version, assigned faculty completion, revocation and student/parent denial. Local web and API returned HTTP 200.

## 2026-12-21 - Faculty-owned syllabus planning
Owner clarified that faculty should plan the syllabus. Assigned faculty can add, rename and remove unused topics in their own batch/subject before or during the batch period, and mark completion during the active period. Institute Super Admin monitors progress and retains correction access. Calendar locking, assignment checks, stale-write guards, history and tenant permissions remain enforced. No migration required.

Super Admin syllabus defaults to monitoring, with a separate Manage corrections action. Production build, final web type check, isolated API security suite and mocked Chrome workflow checks at 320 and 1280 px passed, including upcoming faculty planning, active completion, expired term denial, revocation and admin monitor/correction UI. Local web and API returned HTTP 200.

## 2026-12-21 - Registration console fix
Reproduced a React effect-cleanup warning in the shared student/academy RecordForm development bundle. The mount effect implicitly returned window.scrollTo(). Changed it to a block-bodied effect with no return and updated the submit event to SubmitEvent. Both mock registration payloads and the success flow passed with no captured console errors. No schema or registration permission changes.

Verified both registration success paths through component unmount, including academy setup-code acknowledgement, with zero captured React console errors at 320 and 1280 px. Full isolated security suite and production build passed. Local web and API returned HTTP 200.

## 2026-12-21 - Master plan task 0.1: Verified client IP

Phase 0.1 completed for the local and direct Next ingress topology. The web dev/start entry point now sets the forwarded IP from the incoming TCP socket and removes browser-supplied forwarding headers. The API remains bound to loopback and Express trusts only its immediate loopback proxy. Existing login, password and OTP request rate buckets use the resolved address. This replaces numeric trust of any proxy with a restricted one-hop policy. A future external TLS proxy/CDN must have an explicit trusted ingress configuration and forwarding-header verification before production deployment.

Verified the actual Next rewrite through an isolated backend fixture, including replacement of spoofed forwarding headers. The isolated API integration test verified independent rate buckets for two reported IPs and rejection when a fake earlier address is prepended to an exhausted client IP. Full `npm run check` passed, isolated API build passed, and `npm run test:security` passed on retry after a transient disposable MariaDB EOF. The security suite includes existing exam credit preservation, grading, tenant isolation, 40 concurrent test starts and admissions. No schema changes. Phase 0.2 (durable challenges and rate limits) is next.

## 2026-12-21 - Master plan task 0.2: Durable authentication and rate limits

Added AuthChallenge and RateBucket tables in migration 202612210003_durable_auth. Database transactions reserve rate-limit budgets atomically across processes, release successful password reservations, and persist expiry and failure counts through restarts. OTP tickets, codes, credential-state fingerprints and rate keys use purpose-separated HMAC-SHA256 with the existing server secret. Only binding/mobile delivery context is retained where needed. Five attempts, five-minute ticket expiry and single-use consumption are enforced by the database. Password changes and academy deactivation revoke relevant challenges transactionally, and SMS settings changes revoke the academy's outstanding challenges. Startup and one-minute cleanup remove expired challenges and rate buckets. Existing local mock-provider and recovery behavior is preserved. Pre-upgrade in-memory tickets must be requested again once.

Full `npm run check`, separate API build and `npm run test:security` passed. Isolated tests restarted the API twice, verified a still-valid code, persisted failed OTP attempts and rate exhaustion, removed expired rows, and proved that two concurrent correct requests produce only one successful session. The API security suite also verified 40 concurrent exam starts, saves and resumes, credit preservation, admission, password, fees, refunds and tenant permissions. Encrypted pre-migration backup (42 tables) restored successfully and both restored/fresh schema checks passed. Applied the additive migration on local XAMPP, verified zero schema drift, and created a post-migration authenticated backup (44 tables). Local API, proxied health and web page returned HTTP 200. Next task 0.3, browser security headers.

## 2026-12-21 - Master plan task 0.3: Browser security headers

Introduced request-specific CSP nonces using Next middleware and request-time rendering so browser bootstrap scripts receive the matching nonce. Production scripts and connections are same-origin, with no unsafe inline script or eval allowance. Development permits eval for the Next tooling only. Existing inline visual styles (theme variables, Motion and Sonner) and HTTPS logos, data/blob image previews and media retain their required CSP allowances. Production HSTS, same-origin opener isolation, anti-framing, MIME sniffing protection, referrer policy, microphone/display capture/geolocation restrictions and disabled client source maps are configured. The `/exam/attempt/[id]` document grants camera permission only for that document. Normal workspace pages deny it; the student route checks session role and scoped paper seat, resumes only an existing attempt and preserves the server deadline and saved answers. Returning to Exams performs a full document navigation. Provider-specific external checkout scripts remain deferred under the self-only CSP; the sandbox UI loads the SDK before creating an order, avoiding a pending order if a script is blocked. No schema change.

The isolated production build and header regression passed, including fresh nonces, forged request CSP replacement, nonce coverage of inline bootstrap scripts, no-store, HSTS and the default-deny camera policy with a single attempt route exception. Mocked Chrome checks at 1280px verified login hydration, dynamic dashboard chart and theme, and at 360px verified an active student paper, fake camera stream, answer autosave, no horizontal overflow and return to the camera-disabled exam catalog. No captured runtime or CSP errors in those workflows. Local web and proxied API health returned HTTP 200. Official Next CSP nonce guidance consulted (https://nextjs.org/docs/14/app/building-your-application/configuring/content-security-policy).

`npm run check` and the complete `npm run test:security` passed. Two earlier isolated security runs encountered HTTP 500 responses in manual fee collection and exam-series release respectively; both cases and all remaining checks passed on the final run. Root cause of the intermittent responses was not established. Added restricted diagnostic-category reporting to the disposable security harness for recurrence, without outputting SQL or credentials. Final security run verified migrations, authentication, isolation, payment fixtures, grading, credit preservation and 40 concurrent starts/saves/resumes plus 20 duplicate submissions and 20 timed expiries. No local database mutation was required by phase 0.3. Next task 0.4, production guards.

## 2026-12-21 - Master plan task 0.4: Production startup and seed guards

API startup now checks production-only safety conditions before creating Nest services or opening the listener. Enabled LOCAL_DEMO_OTP or TUITION_SANDBOX, either reserved academy slug (including inactive academies), the seeded platform-owner identity, and persisted development OTP configurations block startup with fixed safe messages. Stored SMS configuration is decrypted and verified server-side without logging credentials; an unreadable configuration fails closed. Production academy creation reserves demo and apex to avoid a later startup failure. Seed checks execute before Prisma initialization and require explicit development/test mode, loopback MySQL and a local HTTP origin. The local runtime remains unchanged, with no schema migration, credential edits, or modifications to existing demo records.

Focused disposable production-process tests passed with mock flags, inactive demo/apex tenants independently, a seeded platform owner, encrypted development OTP with misleading metadata, production seed attempts, nonlocal seed configuration, and a successful clean production boot. Production authenticated academy creation rejects reserved codes. After local fixture seeding, actual production startup refusal is checked again. No provider network calls were used.

Complete `npm run test:security` and `npm run check` passed, including original exam, credits, fee, tenant, password and admission tests, 40 concurrent exam attempts, duplicate submissions, restore/migration replay and the production CSP header scan. Local web and API health verified. Existing local data and configuration remain intact. Phase 0.5 (safe errors and logs) is next.
