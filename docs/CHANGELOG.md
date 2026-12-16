# Changelog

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
