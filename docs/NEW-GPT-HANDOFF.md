# CohortOS conversation and development handoff

Prepared 17 December 2026 for Ajay. This is a consolidated account of the conversation, decisions and local work. It is not a verbatim chat export. Read the source code and cited project documents to verify implementation. The original attachments are outside this repository and may need to be supplied to the next assistant separately.

## Start here

Continue the existing project in D:\cohortos. Read AGENTS.md and check git status before editing. Preserve all current changes and existing data. Many changes are uncommitted and several feature directories and migrations are untracked. Git currently exists despite an earlier request to remove it. Never initialize, replace history, reset or delete it to resolve a problem.

Read README.md, docs/START-HERE.md, docs/PROJECT-REQUIREMENTS.md, docs/DESIGN-SYSTEM.md, docs/INTEGRATIONS.md, docs/CohortOS-V3-Master.md, docs/V2.1-DECISIONS.md, docs/DEVELOPMENT-PLAN.md and docs/DEVELOPMENT-PROGRESS.md. The original phase PDF is docs/CohortOS-v2-build-plan.pdf.pdf. Latest user decisions override older documents. Markdown includes recent changes that older DOCX/PDF exports may lack.

## Product and commercial model

CohortOS is a multi-tenant SaaS for IIT-JEE, NEET, coaching institutes and schools. Everything runs on the company infrastructure. Customers receive institute-specific portals, branding and optional custom domains. Default branding is CohortOS, Teach better. Manage smarter., primary #635BDF.

Four workspace categories are Super Admin, Faculty, Student and Parent. Platform Owner and restricted company staff use the management workspace. Distinguish Company Admin from Institute Super Admin in every permission check.

Three institute plans are owner-editable. Website prices and features must follow saved plans. Per-student monthly price is owner-configurable, with offers, first-month discounts, onboarding details and purchase emails. Premium can include a short website set up by company support.

Company receives the full institute subscription payment. Referral/sales partner earnings are separate liabilities, never a checkout split. Owner sets each partner's percentage and banking details. Website leads carry referral codes. Conversion associates the institute with its referrer. Monthly earnings use eligible collected subscription revenue after discounts, excluding GST, setup fees and student tuition. Example, three converted institutes pay 3000 + 3000 + 4000 = 10000. A 10% partner earns 1000. Unpaid amounts earn zero. Refunds reverse the associated original commission percentage. Company approves monthly payouts and retains ledger references. Partner implementation belongs to Phase 3.

## Stack, local setup and secrets

Windows PowerShell and npm workspaces. Next.js/React/TypeScript web on localhost:3000, NestJS/Prisma API on 127.0.0.1:4000. XAMPP MariaDB database cohortos on 3306. No Docker or WSL installation. Defer Redis until justified.

Run npm.cmd run dev from the root with XAMPP running. Use localhost for web origin. Never expose or copy .env credentials into chat or documents. Demo account passwords are the existing DEMO_PASSWORD in apps/api/.env. Editing that variable alone does not change existing user passwords. No destructive reset or production seed.

Local role links and IDs are documented in docs/START-HERE.md.
- Owner uses http://localhost:3000/?academy=platform&portal=owner and owner@cohortos.test.
- Institute admin uses http://localhost:3000/?academy=demo&portal=admin and DEMO-AID-0001.
- Faculty uses http://localhost:3000/?academy=demo&portal=faculty and DEMO-FID-0001.
- Student uses http://localhost:3000/?academy=demo&portal=student and DEMO-EID-0001.
- Parent uses http://localhost:3000/?academy=demo&portal=parent and DEMO-PID-0001.
- Staff uses http://localhost:3000/?academy=demo&portal=staff and DEMO-SID-0001, with activation as documented.
- A second tenant apex has equivalent APEX-prefixed fixtures.

123456 is permitted only when the explicit local demo OTP notice is shown. Real SMS uses a fresh code. Never enable mock OTP or mocked payment success in production.

## Identity and security requirements

Use transactional unique public IDs per academy and type, such as ABC-EID-0001, FID, PID, SID, AID and ENQ. Keep UUIDs internal. Never recycle public IDs. Guardians may have multiple children. Do not merge identities by shared phone number.

Activation verifies a registered mobile once and creates a password. Routine login uses public ID or an unambiguous verified mobile and password. Recovery, mobile changes and sensitive administrator login may use SMS. The user removed Google/authenticator TOTP as the intended login method. Preserve account recovery during transitions.

Enforce tenant, role and record checks on backend reads, writes, exports and files. Never trust a client-supplied tenant ID. Audit privileged changes and financial corrections. Encrypt and mask provider secrets.

Student deletion is a deactivation workflow with a confirmation. Company management sees disabled students by institute and alone can restore them. Preserve history instead of destroying financial records.

## UI decisions

Light mode only. Tailwind utilities, reusable components and props, restrained charts, Lucide icons and smooth reduced-motion-aware animation. globals.css is limited to Tailwind directives. Use brand primary/secondary colors dynamically with readable foreground colors throughout cards, buttons, active navigation, avatars and charts.

Centered responsive dialogs, persistent actions, background scroll lock. Long forms use short steps. Shared ValidatedForm, Input, Hint, Notice, Sonner, SelectField and useDialogMotion. Avoid native validation bubbles and confirm dialogs. Keep autofill backgrounds consistent. Date/time pickers must be styled overlays without moving content below them. Verify desktop and mobile.

Student ID cards have photo, address, student and father/guardian contacts, front/back PNG and combined PDF. Use restrained abstract lines. Company-only card color overrides take precedence over institute defaults. Student details must be readable. Back buttons include arrows. Fee actions use view and receipt icons with preview/download.

## Providers and deferred testing

Latest approved payments supersede older Razorpay-only text.
- Company billing uses Cashfree.
- Each institute chooses Cashfree or Razorpay.
- Student tuition is installment-based one-time payment, with no tuition AutoPay.
- Company subscription billing can use AutoPay in Phase 3.
- Institute buys its own 2Factor SMS credentials and MSG91 WhatsApp credentials. Basic plan excludes WhatsApp.
- Brevo SMTP is the selected mail direction.
- Owner controls infrastructure and local/R2 storage. Avoid generic unused provider cards.
- Biometric work requires specific supported vendor/model protocols. Never store raw templates.
- OpenAI is optional by institute and owner-enabled. Institute Super Admin enters its key. Prefer permission-scoped database queries for questions about a student's own attendance or fees. No external paid APIs during development.

Owner will provide Cashfree credentials after the project is ready. Actual checkout, callback, settlement and provider refund testing is intentionally deferred. Continue independent development. Public DevStudio can demonstrate checkout without a merchant account, but does not verify this app's merchant integration. Existing local intercepted payment fixtures are test evidence only.

## Phase progression and historical correction

The original order has Phase 1 foundation, admissions, academics, attendance, fees, offline results/imports and pilot. Phase 2.4 owns online exams. Phase 3.2 owns company subscriptions and packages.

The user initially insisted on phase order. After detailed assessment requirements, the user explicitly requested starting the exam module now. An initial online module has therefore been implemented early. Phase gates are still open. Do not claim an entire phase complete from local builds.

Earlier work mistakenly focused on manual result publication from student profiles. The user clarified that online marks must come from student attempts and automatic scoring. Manual Publish result and its API were removed. CSV import/correction remains for externally conducted assessments.

## Fees and results work already present

Phase 1.9A has fee scheduling at admission, installment changes, partial payments, reports, filters, CSV export, dashboard totals and scoped family payment history. Confirmed direct payments require Institute Super Admin. Received numbered receipts have historical snapshots and preview/PDF download. Families share the same authorized receipt.

Phase 1.9B has opt-in local sandbox order creation, Cashfree and Razorpay signed webhook checking, replay/amount/currency checks and payer-scoped pending checkout recovery. Sandbox captures never settle real tuition. Actual merchant integration and reconciliation remain open.

Phase 1.9C has direct-payment refund request, completion with return reference, cancellation and audit/history. Pending requests reserve the refundable amount. Completion reduces net received and restores due fees. Fee waiver is a separate audited schedule correction. Original receipt persists. Online refunds require provider integration.

GST invoice generation is still pending. Approved scope is conditional institute tax settings, receipts and applicable tax documents/credit notes, plus separate company subscription tax billing in 3.2. Verify current legal requirements before implementing. Do not label receipts as GST invoices. User was confused about institute GST and students receiving invoices. Tax classification needs confirmation before live billing.

Phase 1.10 has CSV preview and atomic publish for up to 500 rows using studentId,score,maximum. IDs are public EIDs. Unknown/foreign students, duplicate rows and already-published results block publication. Corrections require a reason and preserve old/new marks in audit history. Online exams currently show results under Exams, while older imported marks remain in Results.

## Approved online exam behavior

Faculty creates papers for assigned groups and supplies answer keys at authoring time. Paper type is Test or Exam.
- Scored Test results become visible to students and linked parents after the Test window closes. In-app result notices follow the same rule.
- Exam papers belong to a multi-subject series. Institute Super Admin releases the combined series for the roster after readiness checks.
- Students and linked parents see released papers, totals, percentage and longitudinal performance.
- Faculty sees assigned student performance. Institute Super Admin can inspect all institute papers and results.
- School grouping must eventually use academic year, class and section. Coaching uses batch.
- Company Admin can edit organization type and independently enable Exam access.
- Schedule, date/time changes and result release need in-app notifications and a header bell/dropdown.
- Single choice uses radio buttons, multiple choice checkboxes, numerical and typed answers use appropriate inputs.
- Question bank, rich paper creation, passage/image support, review palette, regrading and robust reconnect remain required.
- Objective questions auto-score with configurable negative marking. Long descriptive answers need a distinct evaluation policy and should not be promised exact automatic scoring.
- Autosave, server-controlled deadlines and idempotent auto-submit are required.

Reference is Think Exam for capabilities and workflow. Maintain CohortOS styling.

## Live camera decision

Only authorized live camera viewing is requested. Faculty selects a student to view live during the attempt. No camera recordings, screen recording or screen sharing. No video files should accumulate on company storage. WebRTC with possible TURN relay bandwidth is the planned approach. Do not promise zero infrastructure cost. Live camera is not yet implemented.

## Credit rules

One student submission or timer auto-submission consumes one credit. Retries and regrading must not charge again.

Default new-institute gift is 2000 credits once after first qualifying plan payment/first installment. Company Admin can vary that quantity for the institute. Three paid credit packs will be owner-configured and visible to Institute Super Admin in Phase 3.2. Automatic renewal has not been agreed.

Whole-roster capacity is required. A 200-student group with only 100 available credits must be blocked entirely at scheduling. Reserve credits atomically for the roster so concurrent exams cannot reuse them. Convert reservation to consumption at submission. Faculty and Institute Super Admin see free balance and capacity. Faculty asks Super Admin to purchase more. Return unused reservations after close/cancellation.

## Current online implementation and explicit limitations

New files include apps/api/src/results/papers.controller.ts and apps/web/app/results/{exams,paper-builder,attempt-dialog}.tsx. Exams is in role navigation and page composition.

Schema adds Tenant.examsEnabled, school, examCredits and examGift plus Paper and PaperSeat. Migration 202612170006_papers was applied locally after encrypted backup. No seed/reset was used.

Owner can toggle school/institute and access and issue one manual welcome gift. This manual gift supports current academies pending real first-purchase provisioning. Scheduling uses assigned active batch students, reserves the whole roster, and enforces remaining capacity.

Paper questions currently support Single, Multiple, Text and Number. Text is case-insensitive accepted-answer matching. Numerical matching is exact. Multiple choice is all-or-nothing. Marks and penalties are integer values. Question UI uses text fields and pipe-separated options. It is an initial builder, not the complete rich assessment UI.

Student attempts use a modal, queued answer saves, resume, server deadline and a five-second expiration worker. Submission grades and deducts once. Test scores are visible in Exams. Exam scores remain hidden from families until admin series release.

Series groups by tenant, existing batch and series string. Current school mode changes labels but does not implement proper class/section entities. Combined marksheets are rendered on screen. Absent papers count zero, which was an implementation assumption needing product review. Downloadable marksheet is pending.

No question bank, regrading, live camera, notification bell, paper editing/cancellation, subject schema, series roster lock, credit package purchase or robust offline queue yet. Deadline worker performance and resume/reconnect need further verification. The full module must not be claimed complete.

## Verification already recorded

npm.cmd run check passed with Prisma validation, API types and isolated Next production build. Use scripts/check-web-build.mjs to avoid overwriting a running .next.

npm.cmd run test:security uses a disposable MariaDB harness with backups and replay. Existing tests cover tenant/role denial, reservation exhaustion, test grading, answer key hiding, duplicate submission and pending Exam release denial. Full timeout expiry, successful combined release, different-network camera and all mobile states remain unverified.

Chrome component harness opened faculty and student dialogs at 320 and 1440 px and selected an answer. Some 375/768 checks were inconclusive. These are component fixtures, not a full authenticated end-to-end exam.

Prisma generate repeatedly reports EPERM replacing query_engine-windows.dll.node while running processes hold it. The generated client types updated and API tests passed with the existing engine. Earlier staged/existing engine hashes matched. Handle the lock without killing unrelated processes.

## File map

- apps/web/app/page.tsx composes views.
- workspace/navigation.ts controls role menus, workspace-frame.tsx controls layout/header.
- shared contains fields, feedback, theme, request client, tables, dialogs and motion.
- auth handles login, activation, recovery and sessions.
- students contains profile, admissions details, ID card and status dialogs.
- academics, faculty, timetable and attendance contain their own workflows.
- tuition contains ledger UI, receipt/PDF, refund, revisions and sandbox checkout.
- results contains CSV import, correction UI, paper builder, exam lists and attempts.
- apps/api/src/access.ts handles session authorization.
- admissions.ts handles student scope and profiles, facultyBatches scopes teacher rosters.
- tuition contains register, controller, refund, checkout and sandbox adapters.
- results/results.controller.ts handles existing offline marks import/correction.
- results/papers.controller.ts handles new online exams.
- apps/api/prisma/schema.prisma and prisma/migrations hold data changes.
- tests/security.mjs and sandbox test helpers are disposable fixture tests.
- scripts/backup.mjs and verify-restore.mjs cover encrypted backup and recovery.

## Next work for the receiving assistant

Review the initial exam code before extending it. Reconcile the latest requirements with the prototype. Finish server timeout and release tests, access revocation behavior, reservation release/cancellation, safe answer updates and complete classroom/batch membership rules. Then complete notification delivery, proper paper authoring, consolidated result download and authorized live camera. Continue Phase 3 packages only at its approved point.

Start by reporting current scope in simple Hinglish. Avoid claiming completion based only on compilation. User prefers autonomous work, modular readable files, restrained premium UI and no unnecessary dummy data. Preserve real data and current UI. Record concrete test evidence and limitations.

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
