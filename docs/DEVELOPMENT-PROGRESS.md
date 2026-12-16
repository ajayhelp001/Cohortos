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
