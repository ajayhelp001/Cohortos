# Phase review | 2026-12-30

## 2026-12-30 - Phase 1.6 staff access

Passed npm.cmd run check:types, npm.cmd run test:security (isolated API, migrations and restored copy), and git diff --check. Second reset fixture waits for the real cooldown. Live SMS deferred.

Workspace batches now respect admissions assignments. OTP resend checks the saved batch before reserving a code. Membership and permission scope are read together. Only explicit ALL or authorized legacy access permits an unrestricted academy batch list.

- Enquiries ? manage own notes, read all without editing, read own without seeing other creators.
- Admissions ? no grants, one grant, removal in the same session and denied resend on an existing draft.
- Fees ? view, collect, discount request, report, edit plan and export requests remain separate rights. Cross-academy role changes are denied.
- Inactive rights stay with their modules (student records, academic setup, attendance, assessments, HR, messaging, administration, refunds and store).

## 2026-12-30 - Phase 1.5 pending family activation

Academy links open Create password using the ID in a URL fragment. The mobile OTP is still required. Pending search now runs on the server with 100 rows per page and excludes disabled memberships and deactivated students. Chrome verified student and parent links at 320 and 1440 px. Pagination and search used a 101-record fixture. Read-only handler checks with a simulated admin on demo data returned 10 students and 13 parents. Live SMS remains deferred.


## 2026-12-30 - Academy lookup recovery

MariaDB stopped after an InnoDB flush error (Windows I/O 1117). Restarted with existing XAMPP settings. Verified encrypted backup of 62 tables, demo page and branding HTTP 200, scoped student reads and route handling of simulated 400/404, 500/503 and connection failure. Transient failures show a retry page. Storage cause unresolved.

## 2026-12-30 - Phase 1.3 password activation (Option B)

Student, Parent and Faculty use Create password with their academy, ID and registered mobile OTP. This owner decision supersedes automatic 24-hour password setup links for these roles, including legacy activation. Verified admissions awaiting a password now use the same flow as pending accounts. Existing parents retain their password. Forgot password is for previously activated accounts. Each action has a 60-second resend cooldown per account. Normal login uses a password. Live 2Factor delivery is deferred.

Passed npm.cmd run check and node scripts/verify-restore.mjs --scratch-only --test-api including three-role activation, cooldown, replay, password and session revocation. Chrome fixture checks passed at 320, 390 and 1440 px for activation and reset. Combined npm.cmd run test:security did not finish cleanly. Restore checks succeeded but the first run hit P2028 during staff permissions and the retry hit P1017 during fresh deployment. Both checks subsequently passed on scratch.


## 2026-12-30 - Phase 1.2 guardian linking and roll allocation

Academy Admin opens Students > student profile > Link parent. Existing verified accounts can be linked with their parent ID plus registered mobile or email. With one guardian linked, New guardian issues P2- followed by the student enrollment. The new account requires mobile OTP activation and password creation. Siblings reuse the existing identity. Guardian changes lock the student row and are audited. No data migration.

Passed npm.cmd run check and final npm.cmd run test:security. Two earlier fresh deploys lost their scratch connection (P1017). A scratch run started with the previous 17-event expectation. The full rerun checked 20 including three post-import admissions, plus restore and migration status. OTP was local. Chrome component fixtures checked parent method switching and submit payloads at 320, 390 and 1440 px with no horizontal overflow.


## 2026-12-29 - Phase 1.1 batch and syllabus templates

New batch offers editable academy presets to Academy Admin. Assigned Faculty and authorized Admin corrections can append subject suggestions before saving. Read paths use session scope and exclude existing topics and defaults outside the current institute type. No migration or rewrite of existing lessons.

Passed npm.cmd run check and npm.cmd run test:security including new role, academy boundary, template and saved topic assertions. Isolated controller fixtures covered type changes and retained custom content. Chrome component tests with fixture responses at 320, 390 and 1440 px verified touch selection, editable name, retained draft and zero horizontal overflow. These did not exercise an authenticated browser against live data.


[Current Phase 1 and 2 checklist](PHASE-1-2-REVIEW.md) supersedes earlier status rows. Both gates remain open. Check and security suites passed, database drift was clean and npm audit reported zero known vulnerabilities. Live provider and full interactive acceptance remain outstanding.

## Historical snapshot | 2026-12-27

This snapshot follows the final task placement in `CohortOS-Master-Build-Plan-2026-12-23.pdf`, section 22, and panel ownership in section 23. Status means local implementation evidence; it is not production or pilot approval.

| Phase/task | Status from current code and recorded evidence |
| --- | --- |
| Phase 0 | Reported locally complete in the master plan. Current `npm run check` passed on 2026-12-27; independent production review and operations evidence remain separate release work. |
| 1.1 Institute type | Implemented and locally tested. |
| 1.2 Roll and Parent ID | Implemented using six-digit rolls per the later master-plan decision. This conflicts with the current development instruction requiring public student IDs such as `ABC-EID-0001`; reconcile before marking fully closed. |
| 1.3 Verified registration | Partial. Dual mobile verification and transactional registration are implemented and security-tested. Provider-delivered one-time password setup, live SMS verification and interactive mobile review remain open. |
| 1.4 Academy login | Implemented and locally tested for shared role-scoped login. Interactive desktop/mobile walkthrough remains open. |
| 1.5 Legacy activation | Partial. Scoped pending-account inventory and copied setup links exist; provider-delivered setup links and live OTP acceptance remain unverified. |
| 1.6 Staff roles | Core named roles, active rights and batch scopes are implemented and tested. Future `fees.access_override` and `store.*` rights remain deliberately unavailable until their APIs exist; full role-rights acceptance remains open. |
| 1.7 Programs and fees | Program fees, discounts, installment defaults, receipts and reports are implemented with local migration/security evidence. |
| Phase 1 gate | Not formally closed. Core flows have local test evidence; provider-delivered setup/activation acceptance remains unverified. |
| 2.1 Authenticator | TOTP enrollment/recovery codes and sign-in are implemented for Company Owner and Academy Admin; partner flow is not. This follows the PDF but conflicts with V3 section 17's password plus verified SMS transition decision. |
| 2.2 Company entry | Complete under the later owner decision: stable `/panel` replaces the PDF's hidden URL. Company session isolation and stricter session handling remain. |
| 2.3 Authenticator reset | Academy Admin reset and Company Owner backup-code self-recovery are scratch security-tested. A guarded offline Owner procedure for loss of every code is implemented and scratch-tested. Live operational drill, interactive review, Partner reset and provider delivery remain open. |
| 2.4 Mail | Partial. Encrypted outbox, owner settings, local previews, retry safety, production gating and a secured Company delivery-event receiver exist. Real Brevo callback/header correlation, remaining templates and routine academy mail remain unverified/open. |
| 2.5 Academy KYC | Owner PAN and Aadhaar uploads, encrypted storage, Company review queue, rejection reason and approval gate are implemented. Existing academies retain ACTIVE KYC status; new academies enter DOCS_PENDING. Local security and build checks are recorded below; live operator walkthrough remains. |
| 2.6 Company audit | Core implementation locally verified. Company Owner search, per-scope SHA-256 chain, historical backfill, append-only database triggers, daily IST verification and owner alert are implemented. Structured before/after snapshots now cover academy/KYC, program and batch plans, staff access, timetable/syllabus, admission discount, installments/refunds, results/papers and mail settings, with secret and binary content excluded. Local scheduled audit run checked 195 events and passed on 2026-12-29; first unattended overnight run remains an operational follow-up. |
| 2.7 Partner accounts | Implemented and locally security-tested: Company Owner provisioning, encrypted PAN/bank/mobile storage, setup email, required partner TOTP enrollment, `/referral` sign-in, scoped partner identity, owner edit/deactivate, audited payout reveal and verified authenticator reset. Referral leads, commission and payouts remain Phase 3. Live email delivery and authenticated responsive browser walkthrough remain unverified. |
| 2.8 Company management | Implementation covers current Phase 2 scope: Company Owner can edit full registered academy details, institute type, KYC and active status; see credit-driven Test/Exam status and filter academies by low/empty credits, KYC and access; manage partner accounts; and inspect the owner audit trail. Academy names open a full-width profile edit page; saving refreshes and returns to Academies. With no unreserved credits, Faculty paper creation is paused while existing papers/results remain available; it resumes automatically after credits are added. Academy codes remain stable. Profile edits reset KYC and require fresh documents; sensitive values remain encrypted and audit-masked. Credit purchase is Phase 3. Build/security verification and interactive owner walkthrough remain open; do not close the phase gate yet. |
| Phase 2 gate | Local API, build, restore and selected browser flows passed on 2026-12-29. Live provider delivery remains unverified. |

Existing assessment, tuition and learning features were developed under earlier numbering. Per PDF section 22, their presence does not move Phase 3/4 tasks into Phase 1 or close a later phase gate. This audit used the current source and recorded local evidence; the full security suite was not rerun for this status review.

## 2026-12-29 - Phase 2.8 local review

Headless Chrome with isolated API fixtures covered Company and Academy demo login/MFA, Academies and Students navigation, and Partner invitation, password creation, authenticator setup after reload, recovery acknowledgment and profile. At 320, 390, 768 and 1440px the checked pages had no horizontal document overflow after fixing the Students tabs. Interactions used desktop controls. Physical devices, live delivery and visual fidelity were not verified. npm.cmd run check passed. The temporary browser harness originally inherited an unrelated full-suite audit count expectation. The browser-only rerun excluded that assertion. The original security suite remains unchanged.

Full npm.cmd run test:security passed. The recovered backup matched the ordered dump, retained enrollment and member IDs and passed migration status. API scenarios ran on separate fresh fixtures covering owner recovery, academy invitation/resend, OTP, KYC correction/approval, partner setup, TOTP, isolation and password reset. npm.cmd run db:drift found no difference. npm.cmd run check passed after changing partner enrollment resume and retry. The UI retry and recovery-code screen still need an authenticated browser walkthrough.

Phase 2.4/2.5 follow-up passed npm.cmd run check and npm.cmd run test:security:scratch. Covered one local notice for a changed registration followed by an unchanged save, rejection of unchanged resubmission and identical replacement, and review after a different upload. Human review determines whether the correction is valid. Live email delivery and browser walkthrough remain open.

After KYC fixes, npm.cmd run check and npm.cmd run test:security:scratch passed. Added pending/approved workspace access, foreign admin profile denial and blank GSTIN no-op coverage. npm audit reported zero known vulnerabilities. Restored-data and interactive review remain open.

## 2026-12-29 - Phase 2.6 Company audit search slice

- Company Owner now has a read-only Audit screen with academy code, user ID, action and IST date filters. The API combines Company and academy event streams, pages results in batches of 50, resolves actor names and sends `Cache-Control: no-store`. Academy users are denied by the backend.
- Scratch security checks covered non-owner denial, academy isolation, action search, invalid dates and pagination across 60 fixtures. `npm.cmd run check` and `npm.cmd run test:security:scratch` passed.
- Superseded by the audit chain slice below for hash chain and scheduling status.

## 2026-12-29 - Phase 2.6 audit chain and integrity

- Migration `202612290001_audit_chain` backfills historical academy and Company audit rows in scope order, assigns a unique ordinal and SHA-256 predecessor hash, and installs transactional insert plus update/delete rejection triggers. An encrypted local backup was taken first. The restored copy replay preserved existing enrollments and login IDs; fresh scratch replay and schema drift checks passed.
- The local migration account initially lacked routine/trigger grants, leaving only four additive schema statements applied. After granting the required migration privileges, the remaining reviewed statements were applied and the migration was marked applied. No existing table was reset. The local chain verifier passed on 194 historical rows and again after an application-account insert (195 rows).
- API schedules one integrity run per IST day after 02:00 using a unique run ID across instances. Company Audit displays the latest result or failure alert. Structured before/after snapshots were added to selected privileged edits without storing SMTP keys. Earlier audit rows cannot gain edit snapshots retroactively.
- `npm.cmd run check`, `npm.cmd run test:security:scratch`, `npm.cmd run db:verify` and `npm.cmd run db:drift` passed. Tests cover owner-only read access, pagination, hash generation, verifier traversal and append-only rejection. The first unattended overnight run and structured snapshots for other edit flows are still open; do not mark the whole 2.6 gate closed yet.

## 2026-12-29 - Phase 2.6 edit snapshots continuation

- Added structured before/after audit data for program installment templates, status and details; batch edits/deletion; academy branding and integration metadata; installment corrections; admission discount decisions; result corrections; staff roles, permissions, batch scopes and status; paper settings, edits and answer-key corrections; student transfers, card updates and activation status. Credential contents, photo bytes and full paper questions are excluded. Paper edits store a question-content SHA-256 fingerprint.
- The scratch security suite passed after the changes, including secret exclusion, before/after reads, integrity run and deliberate head-mismatch detection. An earlier disposable MariaDB attempt ended before tests with `P1001`; a subsequent test-only assertion also required excluding the new `BigInt` ordinal from JSON serialization. Both were resolved and the final full scratch run passed. The first unattended overnight integrity run still needs operational observation.

## 2026-12-29 - Phase 2.6 snapshot coverage and verification

- Added audit before/after details for timetable schedule/reschedule/holiday and lesson changes, syllabus topic add/rename/remove/progress, installment and refund actions, admission discount requests and paper-series release. Snapshots contain the fields needed to explain the change; credentials, full paper text and uploaded files are excluded.
- A failed daily integrity run can be claimed and retried once per day. A `RUNNING` job older than six hours is marked interrupted and reclaimed; successful or still-active checks are not duplicated across API instances. The owner can still start a separate manual check.
- `npm.cmd run check` passed (Prisma validation, API type-check and optimized Next.js production build). `npm.cmd run test:security:scratch` passed on rerun, including Company Owner-only audit access, academy scope, pagination, chained insert, update/delete rejection, integrity pass and deliberate chain-head tamper detection. The first run ended at an isolated MariaDB `P1001`; it passed on the next clean scratch run. Local migration replay and schema-history verification passed. No overnight scheduled run has yet been observed.
- Added deterministic scheduled-run tests: corrupt the chain head, observe a failed daily run, restore it, confirm same-day retry passes, confirm a duplicate success is skipped, and reclaim a simulated seven-hour-old interrupted run. Added safe diagnostic categories for Prisma transaction-acquire timeout versus expired transaction without logging the underlying message. Latest full scratch suite passed, including all academy isolation, exam, fee/refund, owner recovery, audit and migration-history checks. Earlier runs intermittently hit `P2028`; the latest run did not. The first unattended overnight run still needs observation before closing Phase 2.6.
- Read-only local database check observed `nightly-2026-12-29` as `PASSED` with 195 events. This was a scheduled local run, not evidence of an unattended overnight production operation; keep that operational observation open.

## 2026-12-29 - Phase 2.7 partner accounts implementation

- Added a standalone Company-owned PartnerAccount identity with a unique referral partner code, one-time 48-hour setup link, activation password creation and mandatory authenticator enrollment. Partner access is isolated from academy membership; only `/referral` login resolves the partner code or email, and every active partner session rechecks account status.
- Added Company Owner-only partner list/create/edit/access controls, setup-link resend throttling, encrypted PAN/mobile/payout/bank/IFSC/UPI values with masked list output, step-up Company Owner TOTP for audited payout detail reveal, and verified Company Owner TOTP plus session revocation for authenticator reset. Reset returns the account to a fresh password-and-authenticator setup link.
- Added the responsive `/referral` account setup/sign-in page. Its current data is limited to the partner's own ID and masked account details; referral lead and commission data remain Phase 3. Setup emails are queued through Company Brevo and remain local previews in development.
- Additive migration `202612290002_partner_accounts` passed clean replay, was deployed locally after an encrypted backup, and `db:drift` found no difference. Partner security tests passed for owner-only provisioning, encrypted fields, one-time setup, mandatory TOTP, tenant/role isolation, step-up audited payout reveal, session revocation and verified reset. `npm.cmd run check` passed after the six-box OTP UI was applied to Partner sign-in and Company Owner step-up forms. Live Brevo delivery and authenticated responsive browser walkthrough remain unverified; referral lead, commission and payout workflows are Phase 3.
- The main `/` academy finder now shares the restrained two-panel sign-in layout and links to the separate Company and Partner entry pages. Partner login offers self-service password reset by a single-use, 30-minute link sent to the registered email; reset revokes active sessions, preserves mandatory TOTP and sends a change notice. Unknown email requests return the same response. Local reset requests are explicitly preview-only; production requires enabled Company Brevo mail. Migration `202612290003_partner_password_reset` passed clean scratch replay and full scratch security checks, then was applied locally after an encrypted 62-table backup; `db:drift` is clean. Live inbox delivery remains unverified.

## 2026-12-28 - Phase 2.5 academy registration profile

- Company creation now requires legal name, owner, contact, address, PAN, owner ID last four and optional GSTIN. The API validates formats, GSTIN checksum and GSTIN/PAN match. PAN and GSTIN are AES-GCM encrypted at rest; only four owner ID digits are collected. Existing academies retain their records and can have an absent profile during migration.
- Migration `202612280002_academy_profile` was rehearsed against an encrypted restored copy with historical enrollment and login IDs, then applied to local XAMPP after backup. `npm.cmd run db:verify`, `npm.cmd run check`, `npm.cmd run test:security:scratch` and `npm.cmd run db:drift` passed. The security suite checks encrypted profile storage on creation.
- Registration profile alone does not grant new academy access. The subsequent KYC migration retains `ACTIVE` for historical academies and sets newly created academies to `DOCS_PENDING`.

## 2026-12-28 - Phase 2.5 owner KYC

- New academies require the registering owner's PAN and Aadhaar documents. Academy Admin can upload PDF, PNG or JPG up to 5 MB each, replace documents before review, and submit both together. MIME and file signatures are checked; the files are AES-GCM encrypted in a separate KYC table and never returned in workspace lists.
- The Company Owner sees a paginated review queue, can download the documents through authenticated no-cache routes, compare registered PAN and owner ID last four, approve, or reject with a reason in a confirmation dialog. Review changes and document uploads are audited. An approval or rejection email is queued using the existing Company mail outbox; local preview is not delivery proof.
- KYC states are `DOCS_PENDING`, `UNDER_REVIEW`, `REJECTED`, and `ACTIVE`. New academy users can set up the administrator account and use only KYC/session setup routes before approval. Normal academy operations remain gated. Rejected KYC can be corrected and resubmitted. Existing academy access is preserved by the migration default.
- Encrypted backup and restored-data migration rehearsal passed. Migration `202612280003_academy_kyc` was applied to local XAMPP; `npm.cmd run db:verify`, final `npm.cmd run check`, final `npm.cmd run test:security:scratch`, and `npm.cmd run db:drift` passed. The security suite covers encrypted file storage, signature mismatch, authenticated download, other-academy denial, pending access gate, queue role, rejection, resubmission, duplicate approval and approval release. Live document review and mobile browser interaction remain for operator acceptance.

## 2026-12-28 - Phase 2.4 Company Brevo delivery events

- Added an owner-generated, one-time webhook token in Company Settings. The API stores only its hash. A Company-only transactional webhook receiver authenticates the custom header and correlates Brevo events with the live outbox ID and exact recipient through `X-Mailin-custom`. Academy test and local preview rows cannot be updated by this receiver.
- Company Mail now distinguishes SMTP acceptance from Brevo-reported delivered, deferred and failed delivery. Duplicate and older events do not overwrite newer outcomes, and a failed delivery is not eligible for manual retry. SMTP completion cannot overwrite a webhook event that arrived first. A local URL is explicitly marked unsuitable for Brevo callbacks.
- Reviewed additive migration `202612280001_brevo_delivery_events` passed clean scratch replay and historical restore rehearsal. `npm.cmd run test:security:scratch` passed token denial/rotation, recipient and tenant isolation, duplicate/reordered callback and bounce cases. `npm.cmd run check` and final API type check passed. An encrypted 54-table backup preceded local migration deployment; deployment applied this migration plus two previously pending reviewed migrations. Local drift check reported no difference.
- Live Brevo callback delivery, custom-header echo and provider account configuration are still unverified. The webhook token has not been generated for the real Company account, and no real email was sent by these checks.
- A later webhook event-order review added a guard against a delayed lower-priority request event replacing a delivered event. One scratch rerun stopped at the disposable production-guard process's 20-second Windows startup timeout before webhook assertions. The test-only startup allowance was raised to 45 seconds; the subsequent complete scratch security suite passed.

## 2026-12-28 - Phase 2.4 academy mail test outbox

- An Academy Super Admin's explicit Brevo test now creates an encrypted, tenant-scoped `ACADEMY_SMTP_TEST` outbox record before sending. Its status, safe failure reason and recipient appear in academy email settings after refresh. The per-academy hourly limit is serialized on the saved integration row.
- The Company worker, Company Mail listing and Company retry endpoint exclude academy tests. A failed academy test cannot be retried through the Company endpoint. No routine academy delivery was enabled; SMTP acceptance still requires inbox/provider confirmation.
- `npm.cmd run check`, the final API type check and `npm.cmd run test:security:scratch` passed. The scratch suite includes Company/Academy outbox separation and retry denial. No real provider message was sent during automated verification. Interactive desktop/mobile and live Brevo delivery review remain open.

## 2026-12-28 - Windows scratch verification repair

- After merging Phase 2 changes, regenerated the local Prisma client from the updated schema. The stale client had caused API type errors for new reset and setup fields.
- The isolated MariaDB runner showed intermittent initialization failure and a P1017 connection drop during clean migration replay. It now reports masked Prisma/MariaDB diagnostics and retries one fresh scratch directory only for those transient startup cases. Real migration failures are still surfaced.
- `npm.cmd run check:types` passed. The final `npm.cmd run test:security:scratch` passed clean migration replay, academy administrator reset, Owner recovery-code reset, offline Owner recovery, session revocation, required fresh enrollment and the remainder of the disposable security suite. No existing academy database or live Owner account was changed. Live provider delivery and interactive operational review remain open.

## 2026-12-28 - Phase 2.4 mail status wording

- The Company outbox worker now claims only its explicit Company notice templates. A tenant ID on a Company onboarding notice does not turn it into academy-sent mail. Academy Brevo settings still support only an administrator-initiated test; routine academy sending remains disabled until separate templates, sender routing, and delivery evidence exist. Concurrent credential replacement no longer creates a misleading academy test-success audit event.
- `npm.cmd run check` passed database validation, API types, the Next.js production build and ingress checks. `npm.cmd run test:security:scratch` passed clean migration replay and the disposable security suite, including tenant and mail settings checks. No live Brevo delivery was attempted by these checks.

- The Company Mail outbox now labels `SENT` as “SMTP accepted” in both its filter and status badge. This matches the recorded transport evidence and avoids implying inbox delivery before Brevo delivery or bounce reconciliation exists. `npm.cmd run check` passed. Live Brevo account validation and provider delivery review still gate Phase 2.4.

## 2026-12-28 - Phase 2.4 academy Brevo settings and manual test

- Academy Super Admin now has an Academy email section in Settings > Integrations. It saves a separate Brevo SMTP login, encrypted key and verified sender details under the authenticated academy tenant. GET returns masked status, never the key; saving does not enable routine delivery. The old generic SMTP tile is hidden from the new form; historical generic integration data remains stored.
- A Super Admin can manually send a rate-limited real test to a chosen recipient. The endpoint uses only that academy's saved credentials, records test requests and SMTP acceptance in the academy audit log, returns sanitized provider failures and blocks external SMTP in automated tests. SMTP acceptance is not inbox delivery.
- `npm.cmd run check` and `npm.cmd run test:security:scratch` passed. Tests cover Company denial, academy-scoped reads, encrypted key preservation, strict input rejection and test-mode SMTP denial. Academy routine mail delivery, provider bounce reconciliation and live inbox confirmation remain open; no real SMTP send was attempted in this slice.
- Follow-up: a successful manual SMTP test now persists its accepted time and recipient inside the academy's encrypted Brevo configuration. Saving changed credentials clears this state. The academy screen shows the accepted time after refresh and explicitly asks for inbox confirmation. `npm.cmd run check` and `npm.cmd run test:security:scratch` passed again. Routine sending still requires a separate delivery workflow; an SMTP response alone is not final delivery proof.

## 2026-12-27 - Phase 2.3 Academy Admin authenticator reset

- Added a Company Owner only administrator inventory and reset dialog. The Owner records the identity verification method, verifier and encrypted notes, confirms the reset and enters a fresh authenticator code. The reset transaction revokes the administrator's sessions, challenges, authenticator and recovery codes, records a company audit event and queues an encrypted email notice. The administrator must enroll a new authenticator before using the workspace. The existing Google Authenticator compatible TOTP setup is reused.
- Added additive migration `202612270001_authenticator_reset_verification` and applied it to the isolated local `cohortos_transfer` database after an encrypted backup. The existing `cohortos` database was not changed. The test suite now includes owner and academy permission checks, replay denial, session revocation, audit/mail evidence and required re-enrollment assertions.
- `npm run check` passed Prisma validation, API type checking and isolated Next build. The Mac scratch runner was made portable to XAMPP MariaDB in a disposable data directory. `npm run test:security:scratch` passed clean migrations and the full isolated API suite, including Owner fresh-code and permission checks, administrator session revocation, verification/audit/mail records and required re-enrollment. Reset now requires an actual verified mobile number, not only a verification timestamp.
- On a case-insensitive Mac volume the scratch MariaDB lowers table names; its Prisma case-sensitive table-name diff is skipped, while migration replay/status and API tests run. The local `db:drift` command similarly reports false table renames. This does not prove zero schema drift on Mac. Live Brevo/2Factor delivery, interactive desktop/mobile review, Partner reset and the V3 section 17 privileged SMS transition remain open. Owner recovery work is recorded below. Do not mark Phase 2.3 or its gate complete.

## 2026-12-27 - Phase 2.3 Company Owner backup-code recovery

- Added a Company Owner only recovery action to Account security. It requires the current password and an unused offline recovery code, then clears the old authenticator and saved codes, revokes every other session and outstanding challenge, records a Company audit event, and limits the surviving session to enrollment. A single-use bridge code is shown once so the Owner can resume enrollment after an interrupted browser session. Confirming a new authenticator replaces that bridge code with a fresh set of 10 recovery codes.
- `npm run check` passed and `npm run test:security:scratch` passed the full disposable-database suite. Assertions cover role denial, wrong password/code, revocation of another Owner session, the forced-setup gate, one-time bridge-code sign-in, audit evidence and fresh enrollment. This path covers recovery when the Owner still has an offline code; the separate no-code procedure is recorded below. No live Owner account was reset. Interactive review and the V3 SMS transition remain open.

## 2026-12-27 - Phase 2.3 offline Owner recovery procedure

- Added `scripts/recover-owner-offline.mjs` and an operator runbook in `DATABASE-RECOVERY.md` for the case where both the Owner authenticator and all offline codes are lost. Dry run is read-only. Apply requires a recent authenticated encrypted backup, the original integration key, a protected verification case with two distinct reviewers and a separate recovery database principal. It atomically clears the lost authenticator, revokes all sessions/challenges, stores a single-use bridge-code hash and creates a case-linked Company audit event. The bridge code goes to a protected local file, never terminal output; case evidence is encrypted locally.
- `npm run test:security:scratch` passed on a disposable MariaDB instance. Tests cover dry run, altered-backup refusal, audited apply, case replay refusal, old-session revocation, bridge-code sign-in and new enrollment. The test uses a synthetic authenticated snapshot; a real production restore and operator drill remain open. The script was not applied to any existing Owner account.

## 2026-12-27 - Phase 2.4 paused mail worker

- The background SMTP worker previously selected a queued live `SMTP_TEST` while company delivery was disabled. Pausing mail now makes the worker return without claiming or sending any queued message. Owner-initiated live tests continue through the explicit test endpoint and remain separate from routine delivery.
- Source change only; the existing disposable mail/security checks cover the surrounding outbox flow. Live SMTP and provider acceptance remain unverified.
- Explicit SMTP test failures now update only a still-owned `SENDING` claim and distinguish retryable 4xx from permanent 5xx and uncertain outcomes. The explicit test transport and normal batch transport close in `finally`, including database update failures. An accepted test whose status write fails is moved to `UNKNOWN` when possible so it is not resent automatically.

## 2026-12-27 - Phase 2.4 academy admin setup email

- Academy creation no longer accepts or returns an administrator password or a setup code. It records the administrator's registered mobile, creates the account in pending state and queues an encrypted setup email containing a random 48-hour single-use token. Only the token hash is stored in `AcademyAdminSetup`.
- Opening the link asks the API to send a verification OTP to the recorded mobile. Confirming that code with a new password atomically consumes the link and activates the account. The administrator then signs in with that password and completes the existing privileged authenticator enrollment. Production academy creation is blocked until Company Mail is enabled. Live Brevo/2Factor delivery remains unverified.
- `npm run check` passed Prisma validation, API type checking and Next build. An encrypted backup preceded deployment of `202612270002_academy_admin_setup_link` to the isolated `cohortos_transfer` database. The existing `cohortos` database was not changed. The security suite was not rerun for this feature slice.

## 2026-12-27 - Phase 2.4 setup link resend

- Added Company Owner resend for a pending academy administrator. A resend invalidates all earlier setup tokens, queues a new encrypted email with a fresh 48-hour token, and records academy and Company audit events. Resends are limited to three in 24 hours with a five-minute cooldown; a row lock serializes simultaneous requests for one administrator.
- Live SMTP delivery and interactive browser review remain open. The change has not yet been exercised by the automated security suite.

## 2026-12-27 - Phase 2.4 setup flow security validation

- Separated Academy Admin setup challenges from routine Student/Parent activation. Pending administrators cannot use the ordinary activation OTP endpoint to bypass the emailed one-time setup link. Failed setup-token attempts retain their rate-limit count.
- Updated the isolated security suite to decrypt local-preview setup mail, verify pending-login denial, resend cooldown, old-link invalidation, wrong and consumed token denial, OTP confirmation and successful administrator sign-in. The test-only local OTP fixtures include the scratch academies `third` and `fourth`; production still forbids mock OTP.
- `npm run check` passed before the ordinary-activation bypass fix; the isolated security suite compiled the final API and passed with the added denial assertion. Scratch migration replay/status passed; the case-sensitive table-name drift check is skipped on this Mac volume. Live Brevo and 2Factor adapter acceptance, first-admin SMS provisioning, and interactive browser review remain open; do not mark the phase gate complete.

## 2026-12-27 - Phase 2.4 first-admin onboarding readiness

- Company Owner can see the pending administrator's setup-mail status and whether the academy has local demo OTP, saved but unverified 2Factor settings, or no available SMS setup path. The resend dialog warns when a local email is only a preview, delivery failed or is uncertain, or SMS verification cannot proceed. The API exposes status metadata only, never the setup token or encrypted mail payload.
- This is a read-only operational check; it does not provision a shared company SMS key or claim that saved academy credentials are connected. A new live academy still needs its own provider account and a verified first-admin OTP path. `npm run check` and `npm run test:security:scratch` passed, including owner-only access, preview status, migration replay and existing isolation flows. The Mac table-name drift comparison remains skipped on its case-insensitive volume.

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

## 2026-12-22 - Master plan task 0.5: Safe errors and logs

Added a shared Nest exception filter and server-generated request IDs on all API responses, including origin rejection, malformed and oversized bodies, unsupported encoding and unmatched routes. Unexpected errors return a generic message and matching X-Request-ID. Known application validation/conflict messages and explicitly approved provider setup messages remain usable. Shared Zod formatting suppresses unrecognized field names and rejected enum/literal values. Logs record only a fixed event, server-generated reference, HTTP method, registered route template, status, and safe diagnostic category (including Prisma error code). No exception messages, stacks, SQL, query strings, request bodies, cookies or authorization headers are serialized into these events. Framework/Prisma raw runtime logs are suppressed; background processing logs fixed categories. Next runtime proxy errors are also summarized and the browser shows a reference for server errors. Build-time developer diagnostics and protected audit records are separate. No database schema changes or real provider calls.

The previous interrupted regression run passed forced-error, redaction and request-ID tests but hit Prisma P2028 on a repeated account-confirmation request. Adjusted the shared Prisma client's bounded transaction acquisition and execution limits to 5 and 15 seconds respectively (previous defaults were 2 and 5 seconds). Existing row locks, atomic rollback, per-operation timeout overrides, OTP deadlines and attempt limits remain enforced. This mitigates transaction expiry under slow local I/O; the exact earlier timeout circumstance was not established. Reference: https://www.prisma.io/docs/orm/v6/prisma-client/queries/transactions .

Final `npm run test:security`, `npm run check` and separate API build passed on 22 December. The final suite covered forced 500 redaction, malformed and oversized bodies, validation, Prisma diagnostic codes, proxy failure logs, production refusal, OTP restart/replay, tenant isolation, fee/refund flows and 40 concurrent exam starts/saves/resumes, 20 duplicate submissions and 20 timed expiries. A first retest stopped during an isolated production guard assertion without its specific cause; added fixed-case test diagnostics and safe test-file locations. The complete subsequent run passed with no recurrence of that failure or P2028. Mocked frontend request checks confirmed generic server errors display the matching reference and vetted provider errors remain actionable. Local XAMPP database required no migration or seed, and API, proxied health and web page returned HTTP 200 after starting the development services. Phase 0.6 is next.

## 2026-12-22 - Master plan task 0.6: Database and secrets security

Provisioned separate password-protected loopback-only MariaDB runtime (DML), migration (schema-scoped DDL/DML) and backup (read-only) principals. Updated the protected local API environment to the runtime account; migration and backup credentials stay in the protected private role file. The API startup verifies the configured and actual principal, exact database schema and schema-scoped DML-only grants, rejecting root, passwordless and excessive accounts before listening. Local migration deploy reported no pending migrations, and drift reported no difference. Encrypted backups were verified before and after provisioning and service restart. Existing local JWT/integration keys retained to preserve authentication and ciphertext. Production environment generation creates distinct fresh keys at deployment time with mock flags disabled. Protected Windows ACLs verified for application environment, role credentials and original backup key bytes. Source archive exclusions verified for secrets and raw dumps.

With owner approval, updated XAMPP my.ini to bind 127.0.0.1 and gracefully restarted the Windows MySQL service through elevation. The first restart exposed a corrupt pre-existing mysql.db system grant table and missing new grant rows. MariaDB automatically repaired it (CHECK TABLE OK) and created an original recovery artifact, which was copied and verified in protected storage. Reapplied only the three new dedicated schema grants. A second graceful restart confirmed all persisted, with CHECK TABLE OK and the listener exclusively on 127.0.0.1:3306. No manual repair or application-table repair/reset was needed. XAMPP phpMyAdmin requires local access and Apache has no active public HTTP listener. Local app and proxied health returned 200 under the restricted runtime account. The complete isolated security suite passed using a real DML-only database principal, including root and excessive-grant startup refusal, DDL and system-table access denial, existing exam concurrency, fees and tenant isolation.

Final production web header scan and `npm run check` passed, as did the separate API build. Re-ran idempotent local environment and role setup, reviewed deployment (no pending migrations), drift check (no difference), and `npm run db:verify` against the final post-restart read-only-account backup. Restore and ordered dump comparison, enrollment preservation and fresh migration replay passed. A disposable environment-generation test verified protected fresh development and production files, independent fresh keys, disabled production mock flags and overwrite refusal. No real production credentials were generated in this local installation. Source archive listing excluded private files and raw dumps while retaining migration SQL. Phase 0.7 automated release checks is next.

## 2026-12-22 - Master plan task 0.7: Automated release checks

Run `npm run release:check` before releasing. It runs npm audit, verifies or generates the Prisma client, validates the schema and types, builds and verifies the production web app, then replays all migrations and runs the full security suite with a disposable loopback MariaDB instance. On this Windows setup it requires Node.js, npm, registry access and the XAMPP MariaDB binaries. The scratch mode needs no existing environment file, database backup or running development database. The separate `npm run test:security` command still rehearses recovery from the latest encrypted backup.

Updated Zod to 4.6.7 and pinned patched PostCSS 8.5.35, deepmerge-ts 8.0.3 and Effect 3.22.1 using npm overrides. Next.js and Prisma stayed on their existing major versions. npm audit reported zero vulnerabilities after the updates. npm ls reported upstream exact-version differences for the overrides. A clean source copy with no local .env or backups passed npm ci and the complete release gate, including Prisma generation, header checks, migration parity, authorization, financial regressions and 40 concurrent exam attempts. The nested clean copy emitted a Next.js workspace-root warning but completed the build. Local Phase 0 is complete. Next task is Phase 1.1 institute type and onboarding defaults.

## 2026-12-22 - Master plan task 1.1: Institute type and onboarding defaults

Added nullable Tenant.instituteType (JEE, NEET, JEE_NEET) and tenant-scoped InstituteDefault templates in additive migration 202612220001_institute_type. Existing academy type cannot be inferred safely from the old school flag, so legacy rows remain unassigned until Platform Owner chooses a type. New registration offers JEE, NEET or JEE + NEET. New academies seed relevant subjects and batch (11th, 12th, Dropper), test (+4/-1 per subject) and syllabus topic templates in the creation transaction. Reactivation fills missing defaults idempotently. Platform Owner-only type change locks the academy row, audits the old/new type and adds defaults without deleting existing records. Paper scheduling blocks canonical subjects from the opposite exam. Existing custom subjects remain available.

Before local deployment, npm run test:security restored the authenticated backup to isolated MariaDB, applied the migration, compared academy identity/status and student enrollments to the original snapshot, verified existing types stayed unassigned, and replayed fresh migrations. Full security suite passed including default counts, owner-only edit, invalid type refusal and audit, plus existing tenant/role, fee and 40-concurrent-attempt regressions. npm run check passed (schema, API types, production web build and headers). Created encrypted 44-table pre-migration backup. Applied migration to local XAMPP with the dedicated migration account; npm run db:drift reported no difference. Two old academies remain with unassigned type. API restarted. No Phase 1.2 changes.

## 2026-12-22 - Master plan task 1.2: Roll number and Parent ID foundation

The owner confirmed PREFIX-YY-00001 for new student rolls and P2-<first child roll> for a second guardian. Added nullable, globally unique Tenant.rollPrefix in additive migration 202612220002_roll_number_prefix. New academy registration requires a 1-6 character uppercase alphanumeric prefix. An existing academy can receive a prefix only once through a Platform Owner-only endpoint, with an audit row; duplicate or repeated assignment is refused. Old academies are left unassigned rather than guessed.

The existing per-academy EID IdentityCounter remains the transactional source of the running number. When a prefix is configured, new admissions issue PREFIX-YY-00001 using the admission year in IST; the new parent gets P-<first child roll> in the same transaction. The identity helper supports P2-<first child roll> for the later second-guardian workflow. Student.enrollment and PublicIdentity.code share the new roll, so current login and record screens continue to use one identity. Existing EID/PID rows and student enrollment values remain unchanged and accepted as login aliases. Student directory search now includes linked parent IDs and student/parent mobiles; fee register search includes the same fields.

npm run check passed schema validation, API types, production web build and header checks. npm run test:security passed after authenticated-backup restore, original academy/enrollment comparison, old-prefix-null verification and fresh migration replay. Security checks covered the new roll/parent format, owner-only immutable prefix, legacy IDs, tenant isolation and 40 concurrent exam attempts. A pre-migration encrypted backup of 45 tables was saved. Applied the reviewed migration to local XAMPP, and npm run db:drift reported no difference. The two existing academies still have null prefixes. The API restarted. Phase 1.3 will implement verified dual-mobile registration and the actual second-guardian admission path; this task only prepares the P2 allocator. Existing academies continue to issue legacy IDs until the owner explicitly configures a prefix.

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

## 2026-12-22 - Phase 1.7 program fee and discount approval slice
- Academy Admin can set a standard program fee with exact paise conversion, tenant scope and audit. Existing student schedules stay unchanged. Admission shows program fee, discount, net fee and installments. Student and Parent can see saved fee snapshots on the profile.
- Staff with admission access requests a discount for a batch, student mobile, amount and reason. Academy Admin approves or rejects it in the Fee register. Approval is tenant-bound, time-limited and single use. Registration rechecks approval and price in its transaction. Admin direct discounts require a reason. Decisions and applied discounts are audited.
- Migrations 202612220006 and 202612220007 passed historical upgrade and clean replay, then were applied locally after encrypted backups. db:drift found no difference. npm.cmd run check and npm.cmd run test:security passed, including cross-tenant denial, approved discounted registration, fee snapshots and single-use consumption. API and web returned HTTP 200.
- Phase 1.7 remains open for full staff finance permissions and fee package/discount policy UX. Desktop/mobile interaction review is pending.

## 2026-12-22 - Discount review alert and student directory views
- Academy Admin header now shows a pending-discount bell with a count. It checks tenant-scoped requests every 15 seconds while the page is visible, announces new requests, and opens a centered review dialog once per request per browser session. Closing the dialog leaves the request pending in the bell and Fees register. Approve/reject runs through the existing admin-only audited API; concurrent decisions are rejected server-side.
- Redesigned the Fees discount card with clear fee, discount, net amount, requester and reason. Decisions happen in the shared review dialog. Admin discount listing prioritizes pending rows so old decisions cannot crowd out active requests.
- Students now has All students and Pending verification tabs. The pending view has its own name/ID/role filter above the list. Existing student search and CSV import remain in All students.
- npm.cmd run check and npm.cmd run test:security passed after the UI and API changes. Desktop/mobile interactive review remains pending.

## 2026-12-23 - Adjustable discount and resumable staff admission
- Academy Admin may replace a requested discount with a smaller or larger amount before approval. The API validates exact paise, keeps the amount below the program fee, uses an atomic pending-to-approved transition and audits both requested and approved amounts. Staff registration uses the approved amount, not the original request amount.
- Staff discount requests now carry an encrypted server-side admission draft, bound to the academy, requesting staff identity, batch and student mobile. Staff can resume saved registrations from Students after refresh or a later sign-in. Other staff, Academy Admin and other academies cannot retrieve the full draft. Pending/approved/rejected requests remain visible until consumed, and the resume form reflects the current approval amount. The student photo and installment fields are restored. The form saves further edits while open and before explicit sign-out.
- Added migration 202612220008_discount_draft_and_adjustment (nullable encrypted draft column). Historical upgrade and fresh replay passed, followed by encrypted local backup, migration deploy and no-drift check. npm.cmd run check and npm.cmd run test:security passed, including encryption-at-rest, draft access denial, mismatched mobile denial, changed approval amount, fee calculation and one-time consumption.

## 2026-12-23 - Incomplete admissions for Admin and authorized Staff
- Enquiry and counselling remain separate from confirmed admission. Incomplete admission work now has its own encrypted, tenant-scoped draft; no student account or roll number is issued until verified completion. A direct walk-in admission can start without an enquiry.
- Admission Staff can resume and cancel their own drafts. Academy Admin can see, edit and cancel every academy draft. The Students view has a Pending admissions tab for Admin and a pending list for Staff, with name search and a confirmation dialog requiring a cancellation reason. Cancelled drafts are scrubbed and cannot be completed using an earlier OTP; privileged actions are audited.
- Discount requests are linked to the admission draft so the Admin sees the student's saved name and details. An approved amount is rechecked at completion. Legacy discount-only requests can be adopted into a work draft for correction or cancellation; names that were never saved cannot be reconstructed automatically.
- Added migration 202612230001_admission_work_drafts. Historical and fresh migration rehearsal plus npm.cmd run check and npm.cmd run test:security passed. Encrypted backup preceded local deploy; npm.cmd run db:drift reported no difference. Desktop and mobile browser interaction review remains pending.

## 2026-12-23 - Admission OTP screen
- The two-mobile verification step now uses a compact responsive card with separate Student and Parent code groups, a clear expiry indicator and aligned actions. The last four digits are taken from the same validated admission payload used to send each code, so staff can confirm which registered numbers received them without exposing the full numbers.
- Web TypeScript check (`npx.cmd tsc --noEmit -p apps/web/tsconfig.json`) passed. Interactive desktop/mobile review remains pending.

## 2026-12-23 - Recipient-specific admission OTP resend
- Student and Parent verification cards now have separate resend controls and cooldowns. Resending one code sends to only that registered mobile and replaces only that recipient's code hash. The other code, expiry, and remaining verification attempts stay unchanged.
- Migration 202612230002_separate_registration_resend adds per-recipient cooldowns and preserves cooldown for existing in-flight drafts. Encrypted local backup preceded deploy; local drift check and historical restore rehearsal passed.
- npm.cmd run check passed. Scratch API security suite passed, including separate resend isolation and registration completion. The first full restore-backed security attempts were interrupted by local MariaDB EOF / transaction timeout; a separate restore rehearsal and the full scratch API suite passed afterward. Interactive browser review remains pending.

## 2026-12-23 - OTP field validation and recipient-specific errors
- Registration OTP fields now validate as six-digit codes, not as mobile numbers. A wrong-code response identifies whether the Student or Parent code is invalid while keeping the other field value, valid hash and code intact. Full scratch security tests passed before this UI validation correction; API and web type checks passed afterward.

## 2026-12-23 - Completed admission ownership
- Admission Staff Students view now separates Pending admissions and My admissions. My admissions is scoped on the API to the signed-in staff member's completed admission drafts.
- Academy Admin Students view has Completed admissions with the admitting staff name. The student profile shows Admission completed by for Admin. Attribution comes from the completed tenant-scoped work draft, not a client-supplied field. API and web TypeScript checks passed.
- Admissions completed before work drafts existed have no reliable staff attribution and are not inferred.

## 2026-12-23 - Admission verification gate and ownership checks
- Corrected the isolated test fixture for partial Student/Parent OTP verification. One valid code is stored and the remaining code can complete the admission without re-entering the verified code. Independent resend checks and admission attribution isolation passed in the complete scratch API suite.
- Added checks that the admitting Staff sees their completed admission, Academy Admin sees the staff name, and another academy cannot see the record. npm.cmd run check passed, including production web build and API types. The complete scratch restore/security suite passed. No provider-backed SMS test was run.

## 2026-12-23 - Phase 1.10 results import page
- Replaced the Admin's results CSV popup with a full page workflow. The page shows the exam name, all previewed rows in a scrollable table, per-row errors, file replacement and an explicit publish action. Existing validated preview/publish API and role permissions are unchanged; publishing remains blocked when any row is invalid.
- Web TypeScript check passed. Browser interaction review remains pending; live provider tests are separate.

## 2026-12-23 - Phase 1.10 imported result notices
- Publishing an imported offline exam result now creates a derived in-app result notice for the student and each currently linked parent. The family feed uses tenant and student scope, a stable result ID for deduplication, and the existing per-member read state. Opening the notice routes to Results. No outbound SMS or email is sent.
- API and web TypeScript checks passed. Complete isolated API security suite passed, including imported notice visibility, one notice per result, and read persistence. No migration was required.

## 2026-12-23 - Updated Phase 1.6 staff deactivation
- Saved the updated 60-page master plan in docs and corrected phase ownership. Academy Admin can deactivate or reactivate Staff from a confirmation dialog. Disabled membership is checked at login and on every authenticated request; deactivation deletes current tenant sessions and writes an audit event. Records remain intact.
- Migration 202612230004_staff_deactivation was rehearsed on clean and restored databases, then applied locally after an encrypted 48-table backup. Local drift: none. npm.cmd run check, test:security:scratch and test:security passed. Local web and API health returned 200. Desktop/mobile browser interaction is unverified. The complete named-role matrix remains open.

## 2026-12-23 - Updated Phase 1.7 program installment templates
- Confirmed the existing Phase 1.6 Enquiries and Admission checkbox permissions, server enforcement and revocation tests. Continued on Phase 1.7. Academy Admin can save dated percentage installment templates on a program. New admission pre-fills dates and amounts from the net fee; staff can edit before saving. Existing student fee schedules stay unchanged. Exact-paise allocation puts rounding in the last installment.
- Migration 202612230005_program_installment_template was tested on fresh and restored databases, then locally applied after encrypted backup of 48 tables. db:drift, npm.cmd run check, test:security:scratch and test:security passed. Tests cover tenant/admin scope, duplicate dates, 100% sum, and arithmetic. Interactive mobile/desktop form review remains pending.

## 2026-12-23 - Phase 1.7 server-side installment defaults
- Admission verification/send now applies the academy-scoped program installment template on the API when a client omits fee rows. The draft stores the derived exact-paise schedule and total; completion still rechecks the current program fee and discount, then saves installments atomically with the student. Explicit staff-entered rows remain supported and validated. The web form no longer overwrites manually edited single-installment amounts on later fee updates.
- API/web TypeScript and Prisma validation passed. Full scratch security suite passed, including new tenant-scoped template allocation assertion. No database migration was needed for this slice. Interactive UI review remains pending.

## 2026-12-23 - Phase 1.7 program admission status
- Academy Admin can close or reopen a program through a confirmation dialog. Closed programs remain visible for existing students and retain fee/installment history, but new admission OTP starts and completion are refused server-side. Program state is academy-scoped and audited.
- Migration 202612230006_program_status defaults existing programs to OPEN. Encrypted 48-table backup, local deploy, no-drift check, clean and restored migration rehearsal, npm.cmd run check, test:security:scratch and test:security passed. Tests include owner/foreign academy denial, closed-program refusal and idempotent audit. Interactive browser review remains pending.

## 2026-12-23 - Phase 1.7 program details
- Inspected existing fee, installment, admission and status workflows before making additive changes. Academy Admin can now edit program year label, JEE/NEET exam type, level and date range on a full Academic setup page. Program names, existing fees, admission snapshots and batches are preserved. Existing program rows default to null for the new optional fields.
- The API validates dates and institute-type compatibility, scopes updates by academy, requires Academy Admin access and audits each edit. Security tests assert legacy null defaults, foreign-academy denial, Company owner denial, invalid dates and isolation.
- Migration 202612230007_program_details passed scratch and restored historical rehearsal, then deployed locally after an encrypted 48-table backup. db:drift found no difference; npm.cmd run build, check, test:security:scratch and test:security passed. Interactive desktop/mobile review remains pending. Program dates are stored metadata; they do not yet drive access or timetable rules.

## 2026-12-23 - Phase 1.7 admission percent helper
- Checked the existing program-fee, staff discount approval, admission snapshot and installment flow before editing. Admission staff and Academy Admin can enter a percent and apply it to the current program fee; the resulting rupee amount remains visible and follows the existing server-validated approval path. The helper rejects invalid or 100% discounts, and changing the batch clears the calculation.
- npm.cmd run check passed, including Prisma schema validation, API TypeScript, Next production build and production header checks. No database or API contract change. Interactive mobile/desktop acceptance remains pending.

## 2026-12-23 - Phase 1.7 included admission payment
- Owner clarified that an admission payment is part of the program fee: if the net fee is INR 50,000 and INR 2,000 is actually received, the outstanding balance is INR 48,000. The amount must never be added on top of the fee.
- Academy Admin can save an optional suggested payment amount alongside the program standard fee. The admission form shows it as a suggestion, capped at the discounted net fee. Admission does not record money as paid. After an actual collection, Academy Admin uses the existing audited manual tuition payment action; the installment ledger, receipt and family balances then reflect the payment.
- Existing program fees and student snapshots are preserved. Migration 202612230008_program_registration_fee added a nullable column. The fee API rejects amounts above the program fee, is academy-scoped and audited. Scratch and historical restore rehearsals, encrypted 48-table backup, local deploy, no-drift check, npm.cmd run check and both security suites passed. Tests include legacy null value, owner/foreign-academy denial, excessive amount rejection and existing-fee protection. Interactive desktop/mobile review remains pending.

## 2026-12-23 - Phase 1.7 staff discount report
- Inspected existing Fees register, discount approvals and staff permissions before adding a read-only Academy Admin report. Fees now shows a month selector with staff-approved discounts actually consumed by completed admissions, grouped by captured program and counsellor, with admission count and exact-paise total. Pending, rejected and cancelled requests are excluded. Direct Admin discounts are explicitly outside this report.
- New requests capture the program name when made so later batch edits do not change their reporting group. Historical requests without a captured program are labeled as legacy, not guessed. The API scopes by authenticated academy, uses an IST month boundary and denies Staff, Company owner and other academy access. The month/status/tenant index bounds report queries.
- Migration 202612230009_discount_report_snapshot passed clean and restored rehearsals, then deployed locally after an encrypted 48-table backup. db:drift had no difference. npm.cmd run check, test:security:scratch and test:security passed, including aggregation and cross-tenant denial. Interactive desktop/mobile review remains pending. The complete finance permission matrix and direct Admin discount reporting remain open.

## 2026-12-23 - Phase 1.7 direct Admin discount reporting
- Extended the Academy Admin Fees monthly report to include discounts entered directly by Academy Admin at verified admission completion. The student stores a nullable program name, admin actor ID and applied timestamp snapshot in the same transaction as the fee snapshot. The report separates staff-approved and direct Admin rows, aggregates exact paise in the selected IST month, and remains Academy Admin/tenant scoped. Historical direct discounts without a structured actor/program snapshot are not guessed.
- Migration 202612230010_direct_discount_report was rehearsed on clean and historical restored databases, then locally applied after an encrypted 48-table backup. db:drift returned no difference; npm.cmd run check, test:security:scratch and test:security passed. Tests cover a new direct Admin discount, staff-approved discount, role denial and foreign academy isolation. Desktop/mobile interactive review remains open. Full staff finance rights remain a Phase 1.6/1.7 gate.

## 2026-12-23 - Restricted staff fee collections
- Academy Admin can grant or revoke a separate fee collection permission for Staff. It defaults off, is checked against the current tenant membership on every fee request, and records grant/revoke audit events. Authorized Staff get a limited fee register and can record actual cash, UPI or bank payments through the existing locked, audited receipt path. Student academic profiles, CSV exports, installment changes and refunds remain unavailable to Staff.
- Migration `202612230011_staff_fee_collection` was rehearsed on fresh and restored databases, then applied locally after an encrypted 48-table backup. Prisma drift was zero. `npm.cmd run db:validate`, `npm.cmd run check`, `npm.cmd run test:security:scratch` and `npm.cmd run test:security` passed. Tests cover default denial, grant/revoke in an existing session, academy isolation, export/profile/revision denial and audit events. Interactive desktop/mobile review is pending. The full named Accountant role and scoped permission matrix remain open.

## 2026-12-23 - Phase 1.6 named staff roles
- Added academy-owned `StaffRole`, `RolePermission`, and a nullable staff role assignment. Academy Admin can create custom roles from currently live rights, use Counsellor/Accountant/Front desk/Data entry starter templates, edit rights, assign a role to Staff, and delete an unassigned role. Role assignment and writes are audited. Role rights take precedence over old boolean flags; existing staff keep their prior access until an admin assigns a role. The four live rights are own enquiries, admissions, fee viewing, and fee collection. Fee collection requires fee viewing. Unsupported future rights cannot be granted through this UI or API.
- Shared request-time `can`/`requireRight` checks now guard the existing admission, discount, draft, enquiry and fee paths; the Staff menu uses session rights. Role edits revoke access on the next request in an existing session. Migration `202612230012_staff_roles` was rehearsed on clean and restored MariaDB after fixing explicit table collation, then deployed locally after encrypted backup of 48 tables. Prisma drift: none. `npm.cmd run test:security:scratch` and `npm.cmd run test:security` passed, including legacy access, role assignment, revocation, academy isolation and fee view/collect separation. Desktop/mobile interaction review and full phase 1.6 permission catalogue/feature coupling remain open.

## 2026-12-24 - Phase 1.6/1.7 finance role rights

- Added separate `fees.report` and `fees.edit_plan` rights to the named Staff role registry and Accountant template. Legacy fee flags do not grant either new right. The discount report now checks its right on every request and keeps the academy scope. Staff with edit-plan rights can change an installment due date through the audited, version-checked correction API. Its server rejects Staff amount changes; deletion, export and refunds remain Admin-only. The Staff Fees screen exposes only its granted actions.
- `npm.cmd run check`, `npm.cmd run test:security:scratch` and `npm.cmd run test:security` passed. The restored-data run preserved original enrolments and verified clean migration replay. Added checks for report access, grant/revoke, amount-change denial and deletion denial. No schema change or local migration. Interactive desktop/mobile review remains open. Phase 1.7 still needs receipt fee breakdown, program-wise financial report, program-first admission selection and balanced post-admission fee correction semantics.
- The student admission form now selects Program before showing that Program's batches. It preserves the saved batch when resuming a draft and omits the UI-only program choice from the strict registration API payload. A second `npm.cmd run check` passed after this UI change. Interactive keyboard/mobile review is still open.

## 2026-12-24 - Master-plan section 10 discount permission

- Reviewed the 23 December master PDF pages 32-33, 43-45 and 53-56. Added `fees.discount` to live named role permissions. Counsellor template includes admissions and discount requests without academy-wide fee viewing. Staff requests and final admission fee calculation both check the right at request time, so role revocation blocks use of an already approved discount. Legacy flag-based admission staff retain their established path until migrated to named roles. Academy Admin approval of every staff discount remains the owner's rule. The admission UI hides discount entry when the signed-in role lacks the right.
- `npm.cmd run check`, `npm.cmd run test:security:scratch` and `npm.cmd run test:security` passed. The new isolated assertions cover denied request without the right, grant visible in an existing session, and immediate revocation. Restored historical rehearsal preserved original enrolments and member login IDs, and clean migration replay matched Prisma. No schema change. Interactive desktop/mobile review remains open. Full section 10 roles/scopes and Phase 1.7 are not complete.

## 2026-12-24 - Master-plan section 10 enquiry read scopes

- Added separate `enquiries.view_own` and `enquiries.view_all` named rights. A read-only staff role can list its allowed leads, but creation and follow-up writes still require `enquiries.manage`. Academy-wide read access never grants editing another counsellor's lead. The API marks each returned lead editable only if the actor can manage that particular lead, and the UI hides write actions accordingly. Session navigation includes read-only enquiry access. Legacy enquiry staff retain their established own-lead scope.
- `npm.cmd run check` passed. The first scratch security run reached fee tests but hit a transient MariaDB transaction timeout (`P2028`) in the sandbox gateway fixture; its complete rerun passed. The first restored run ended with a local MySQL EOF before restore; the database port recovered and the complete restored rerun passed, including original-data and clean migration checks. New assertions cover view-all read and denied writes. No schema change. Interactive mobile/desktop review remains pending; the broader section 10 rights and plan feature gates remain open.

## 2026-12-24 - Master-plan section 10 audited fee export

- Enabled `exports.request` as a separate live right for the fee register. A Staff member needs both fee viewing and export access; role revocation takes effect on the next request. The successful export API writes a tenant-scoped audit event before returning the rows. The export refuses more than 10,000 installment rows and asks the user to narrow filters. The Staff Fees UI shows Export CSV only when this right is granted. Fee report and collection permissions remain separate.
- `npm.cmd run check`, `npm.cmd run test:security:scratch` and `npm.cmd run test:security` passed. Tests cover default denial, role grant, audited export, immediate revocation and cross-academy isolation; restored-data rehearsal preserved old enrolments and clean migration replay matched Prisma. No schema change. Interactive browser review remains open.

## 2026-12-23 - Staff directory clarity
- Grouped Manage roles next to Add staff instead of leaving it centered between search and the primary action. Staff status now uses icon, text and accessible color for Active, Pending activation and Deactivated. The toolbar wraps as one action group on mobile. Web TypeScript check passed; browser visual interaction remains to be reviewed.

## 2026-12-24 - Phase 1.6 fixed catalogue and assigned admission batches

- Registered the section 10/22 fixed staff-right catalogue. Existing scoped endpoints remain the only active rights; planned academic, HR, store, refund, access-override, settings and messaging rights fail closed at role creation. Added the two missing role templates with an explicit upcoming-module label. No dormant permission implies a working feature or provider connection.
- Added tenant-bound `StaffBatchGrant` assignments. Academy Admin can set staff batches and make an admission role batch-scoped. Server checks now cover admission program choices, OTP registration start and completion, work drafts, discount requests and staff admission history. Empty assignment means no batch access. Role and assignment changes are audited and take effect without a new login. Existing unscoped roles retain their earlier all-batch behavior.
- Migration `202612240001_staff_batch_grants`: historical restore upgrade and clean replay matched Prisma; after an authenticated 50-table backup it was applied locally, and local `db:drift` reported no difference. `npm.cmd run check` passed. One full security run lost its isolated MariaDB connection (`P1001`) mid-suite; after increasing the test-only buffer pool, the full scratch security suite passed, including the new role catalogue, assigned-batch denial, revocation and tenant checks. Interactive desktop/mobile review is pending. Plan-entitlement coupling belongs to Phase 3; future-module rights stay disabled until their API is implemented.

## 2026-12-24 - Phase 1.7 fee receipt and program report

- Captured original program on each confirmed admission; historical students use their earliest recorded enrollment program (current batch only when no period exists). Captured discount approver on new discounted admissions and backfilled only from existing approved requests or direct Admin records. Existing fee amounts and student IDs remain unchanged.
- Payment receipts now retain program name and the admission fee/discount/net snapshot alongside the existing payment snapshot. The student/parent receipt preview and PDF show this breakdown when the amounts are known. Unknown legacy fee terms remain blank rather than inferred. Added a tenant-scoped program report with admissions, program fees, discounts, net fees, collected, remaining, overdue and upcoming unpaid dues through this week or month.
- Academy Admin amount edits and deletion of an unpaid installment on a student with a captured net fee now require a second installment to absorb the exact opposite amount in the same locked transaction. Both versions and audit revisions advance; paid floors and stale versions are checked. Staff remain limited to due-date rescheduling. Existing legacy students without a captured net fee keep their prior correction behavior.
- Migration `202612240002_program_fee_receipt_snapshot` passed historical restore and clean replay before deployment. An encrypted 51-table backup was taken; local deployment and drift check passed. `npm.cmd run check` and the complete `npm.cmd run test:security` suite passed, including receipt snapshots, cross-tenant report denial, balanced edit/delete and historical workflows. The browser access host was unavailable and the Chrome screenshot API failed, so visual desktop/mobile interaction is still unverified. Local web/API are listening on ports 3000/4000.

## 2026-12-24 - Staff roles page layout

- Moved saved roles above the create/edit form and removed the two-column page split that left unused space below the saved-role list. The page now uses the available workspace width. Saved role cards wrap across the desktop width, while permission groups become one column on smaller screens. Editing a role scrolls to the form and respects reduced-motion preferences. Existing role actions, checks and permission scope controls are preserved.
- Web TypeScript check (`npx.cmd tsc --noEmit -p apps/web/tsconfig.json`) passed, and `git diff --check` found no whitespace errors. Interactive desktop/mobile browser review remains pending because browser access was unavailable; this UI-only follow-up did not rerun the full security suite.
- Follow-up native Chrome accessibility walkthrough opened Academy Admin → Staff → Manage roles. Saved roles appeared before New role, and all four saved roles plus the permission controls were present. The browser screenshot API still failed, so visual spacing and mobile layout remain unverified.

## 2026-12-24 - Phase 1.7 program report reconciliation labels

- A local Academy Admin fee report showed known NEET net fees of ₹1,85,000 alongside outstanding installments of ₹2,80,000. The existing query totals saved admission fee snapshots for the former but all active installments, including historical admissions without snapshots, for the latter. This is a difference in coverage, so the UI now exposes scheduled installments and labels the outstanding amount by its actual basis. Where a program has admissions without a fee snapshot, it explains that the fee breakdown covers only known admissions. No historical values are inferred or rewritten.
- The API now returns the count of admissions with a saved net-fee snapshot so the UI can identify mixed-coverage programs. An isolated regression assertion checks the count when a priced admission is added. Web and API TypeScript checks and `npm.cmd run test:security:scratch` passed, including the new assertion, clean migration replay and finance/tenant isolation. Interactive visual review remains pending: the browser access host was unavailable, and the local Chrome screenshot API failed.

## 2026-12-24 - Phase 1.1 faculty paper templates

- The seeded institute-specific test defaults previously had no reader in the faculty paper creator. Added a Faculty-only `papers/defaults` endpoint that resolves the tenant from the session, requires an enabled paper module, and filters template subjects by the academy's current institute type. Historical defaults from an earlier type stay stored but are not offered for new papers.
- The Create paper page now offers the available subject templates. Choosing one inserts an editable blank question with its subject and +4/-1 marking defaults; the paper still requires a question, choices and answer key before scheduling. The question limit remains 150. API and web TypeScript checks and `npm.cmd run test:security:scratch` passed, including faculty access and Admin/Company denial for the new endpoint. Interactive mobile/desktop review remains pending.
- A legacy academy with no selected institute type now receives a visible setup notice in the creator instead of silently hiding the template area. The API returns `{ instituteType, templates }`; it does not guess a type or expose another academy's defaults.
- Company → Academies now includes the missing Institute type selector on every academy row. It calls the existing owner-only, audited type endpoint, refreshes the academy list after saving, and keeps the type unset until the Company Admin explicitly chooses JEE, NEET or JEE + NEET. Web and API TypeScript checks passed.

## 2026-12-25 - Phase 2.4 company mail foundation

- The owner deferred live 2Factor. Phase 2.1-2.3 remain open; this independent outbox slice starts Phase 2.4. Added a database-backed company mail queue with encrypted message content, bounded retry, interrupted-job recovery, generic failures and no sending unless Brevo SMTP credentials and a verified sender address are configured. Academy creation queues a registration notice in the same transaction; it does not claim to deliver a setup link or establish provider connectivity.
- Brevo SMTP uses its documented relay on port 587 with STARTTLS. Live delivery, recipient acceptance, setup-link email, academy-owned mail settings, remaining templates and a delivery-history UI remain pending. SMTP acceptance alone does not prove inbox delivery. A crash after SMTP acceptance but before database confirmation can produce a duplicate notice; later delivery reconciliation must address this.
- Migration `202612240003_mail_outbox` passed clean and historical restore rehearsals. An encrypted 52-table backup preceded local deployment; local drift was empty. Focused outbox checks and project checks are recorded below when complete.
- Verification: focused encrypted-queue test passed; `npm.cmd run check` passed; scratch and restored `npm.cmd run test:security` passed. The historical restore checker now preserves an academy's already-selected institute type instead of requiring every historical academy to be unconfigured. Local web and API returned HTTP 200 after restart. Live SMTP was not exercised; `BREVO_MAIL_ENABLED` defaults off and sending is blocked in development.

## 2026-12-25 - Academy directory access layout

- Company Academies now has separate Institute type and Access columns. Access uses a keyboard-operable switch with visible Active/Inactive text; changing it still opens the existing confirmation dialog and calls the same owner-only status API after confirmation. The table scrolls horizontally on narrow screens rather than compressing controls. Web TypeScript and whitespace checks passed. Visual browser review was unavailable because the browser access host could not capture the CohortOS window.
- Follow-up: academy row keeps only a compact green/gray status switch with text. The confirmation dialog retains a separate Activate/Deactivate action button with its Power icon, so the switch artwork is never reused as the modal submit button. Web TypeScript and whitespace checks passed.
- Corrected the switch thumb to anchor at the left edge of its track and reserved enough button width for the adjacent Active/Inactive label. This fixes the reported overlap in the Academy Access column; TypeScript check passed. Browser visual capture remains unavailable in this environment.

## 2026-12-26 - Phase 2.4 company mail operations

- Added a Company-only Mail workspace page and owner-only outbox API. It shows the latest 50 notices, status filters, academy/recipient, queue and send timestamps, generic errors, and whether production delivery is enabled. Encrypted payloads and SMTP secrets are never returned. A failed row can be requeued only by the Platform Owner; that change is tenant-scoped and audited. Pending/sent rows cannot be requeued through this action.
- `npm.cmd run check` passed. The scratch security run passed after correcting the test helper to send POST rather than GET for retry. Assertions cover owner access, academy denial, invalid status, encrypted payload exclusion, failed-only retry and audit. Restored-data suite and interactive UI review are recorded when complete. Live Brevo SMTP, setup-link delivery, academy SMTP settings and remaining mail templates remain Phase 2.4 work.
- Restored-data `npm.cmd run test:security` passed, including the new mail access and retry assertions. The API and web both returned HTTP 200 after restart. The Mail page has not had an authenticated desktop/mobile visual walkthrough because browser capture was unavailable; live Brevo delivery is still unverified and disabled in development.
- Added `deliveryScope` with a data-preserving migration. Existing and new development notices are `LOCAL_PREVIEW`; the SMTP worker selects only `LIVE` records created in production. Preview records cannot be retried into live delivery. The Company Mail table labels previews and limits Retry to failed live notices. This prevents a copied development database from unexpectedly sending its queued mail.
- Verification after this change: fresh encrypted backup and restored-copy migration rehearsal passed; existing academy and enrollment records were preserved. Local migration deployed with zero drift. `npm.cmd run check`, scratch security suite and full restored-data `npm.cmd run test:security` passed. API and web returned HTTP 200 after restart. Live SMTP and authenticated mobile/desktop visual review remain pending.

## 2026-12-26 - Phase 2.4 mail delivery outcome safety

- A queued live message is claimed once. An expired `SENDING` claim now becomes `UNKNOWN` for owner review instead of being sent again. SMTP 4xx failures can retry with the existing bounded backoff; SMTP 5xx failures are marked `FAILED`. Interrupted or ambiguous connections become `UNKNOWN`. If SMTP accepts a message but database confirmation fails, the claim remains for review rather than triggering automatic duplicate delivery.
- Company Mail filters and labels `UNKNOWN` as Needs review. The owner retry endpoint rejects uncertain rows; it still accepts only failed live rows. Classification and owner access assertions were added to the isolated security suite. `npm.cmd run check` and `npm.cmd run test:security:scratch` passed. A real Brevo send, bounce callback and reconciliation workflow remain pending; `UNKNOWN` rows require provider-side review before any manual resend.

## 2026-12-26 - Company Admin email settings

- Added Company Settings > Email delivery. The Platform Owner can save Brevo SMTP login, SMTP key, verified sender email and sender name through the UI. The SMTP key is encrypted at rest, never returned by the API and only replaceable, not readable. Company settings writes, test queueing and enable/disable actions are recorded in a company audit table. Academy accounts cannot access these endpoints. This replaces environment-variable credential entry for the company mail worker; infrastructure still requires the server-side encryption key.
- Saving settings pauses live delivery and resets the test gate. A bounded test-recipient action queues a local preview in development or a live test in production. Delivery can only be enabled in production after that test reaches `SENT` by SMTP acceptance; the UI asks the owner to confirm receipt in their inbox. Production worker uses saved Brevo credentials and sends normal queued notices only while enabled. Local preview rows remain unsendable. SMTP acceptance does not prove final inbox delivery; bounce handling remains pending.
- Additive migration `202612260002_company_mail_config` passed restored-copy and clean replay, with original academy/member records preserved. Encrypted backup preceded local deployment; drift is zero. `npm.cmd run check` and full restored-data `npm.cmd run test:security` passed. After the one-minute/five-per-hour test-mail guard was added, API types and scratch security suite passed. No live Brevo credentials or real provider send were available, so connected/live delivery is not claimed. Authenticated responsive UI review remains pending.
- A local Brevo test was reported as Pending by the owner. Read-only inspection confirmed the latest `SMTP_TEST` row was `LOCAL_PREVIEW`, `PENDING`, zero attempts, and the server was running `NODE_ENV=development`; the worker intentionally never sends local previews. Updated Company Settings to label the action “Create local preview” in development and the outbox badge to “Preview only”, with explicit non-delivery guidance. API and web TypeScript checks passed. No provider request was made.
- The owner reported that SMTP key saving appeared to fail. Read-only database inspection found an encrypted key present and recent `MAIL_SETTINGS_SAVED` audit entries; the form intentionally clears the secret input after save. The settings API now returns only a `smtpKeySaved` boolean, and the UI shows a Saved securely badge, keep/replace guidance and last-saved IST timestamp. The key itself remains unreadable to the client. API and web TypeScript checks passed.
- Brevo's SMTP-key format was confirmed as acceptable to the backend (1-512 characters). A later read-only check again found an encrypted key and a new settings-save audit entry; no SMTP authentication attempt occurred because the server is in development. Aligned shared form maximums for SMTP login/key and sender fields with the API schema. Web TypeScript passed. A key exposed in chat should be revoked at Brevo and replaced in Company Settings; never record the key in project docs or logs.
- Owner requested a real inbox test from localhost. Added an explicit `liveTest` action for Company Settings: only the Platform Owner can trigger one Brevo SMTP message to the entered test recipient. Routine development notices remain `LOCAL_PREVIEW` and cannot send. The deliberate test is recorded as `LIVE`, bounded by the existing one-minute/five-per-hour limit, audited and classified as SENT, FAILED or UNKNOWN without exposing SMTP credentials or raw provider errors. Automated test mode rejects external SMTP. Local development still cannot enable ordinary mail delivery. API/web type checks and scratch security suite passed on rerun; one earlier scratch run encountered isolated MariaDB `P1001` unrelated to mail. No real message has been sent by the agent; actual credential/inbox verification awaits the owner's button click.
- The owner's live test failed. A read-only SMTP `verify()` using the saved encrypted config returned Brevo `EAUTH` / response code `525` during `AUTH PLAIN`; it sent no email. Brevo documents 525 as an unauthorized outbound IP when SMTP IP blocking is active. Added a safe 525-specific failure message (also 535 credential and 550/553 sender guidance) to test results and Company Mail, without logging raw SMTP responses or secrets. API and web type checks passed. Brevo account IP authorization remains an owner-side action; no allowlist setting was changed by the app.
- Later, a same-sender test was SMTP-accepted, while a different Gmail recipient test failed. Read-only checks confirmed the latest different-recipient row is FAILED and the current SMTP login authenticates. A no-DATA protocol check reached `AUTH PLAIN` 235, `MAIL FROM` 250 and `RCPT TO` 250 for that recipient, so the failure is after recipient acceptance. Existing row has only a generic safe error; no raw SMTP response was retained. Updated safe failure storage for future tests to include only numeric SMTP status and a whitelisted command stage. API type check passed. Brevo Transactional logs or a new user-triggered test are needed for exact post-RCPT cause; no diagnostic email was sent by the agent.

## 2026-12-26 - Student login review and OTP input

- Read-only tenant-scoped lookup confirmed active Demo Academy student rolls `000014` and `000015` resolve to one STUDENT membership each; their parent IDs resolve separately. The existing isolated security suite already covers password setup and login with a six-digit roll, and same roll values in separate academies. No authentication rule or parent identity was changed without a reproduced failing case. The owner was asked for the exact academy, roll and error text, excluding any password or OTP.
- Added reusable six-box OTP input to account activation, reset, administrator SMS sign-in, mobile binding and student/parent admission verification. Typing, paste, Backspace and arrow keys move between boxes; a hidden form value preserves the existing six-digit API contract. Login now explains the student roll and parent ID formats. `npm.cmd run check:types` passed after all code changes; live mobile interaction review remains pending.

## 2026-12-26 - Authentication latency review

- Local probes found the previous nested user/membership identity lookup took about 200–320 ms on the demo roll, while tenant-scoped unique PublicIdentity and membership reads took about 5–10 ms after connection warm-up. Public-ID login and activation now use the indexed academy-scoped lookup; email login uses the unique email index and verifies active academy membership. Mobile login retains its ambiguity check. No authentication, isolation or deactivation requirement was relaxed.
- After the change, a wrong-password roll login returned in about 278–470 ms. An authenticated demo student round trip through the Next proxy measured login 1,551 ms, session 50 ms and workspace 338 ms; demo admin measured login 504 ms, MFA 778 ms, session 55 ms and workspace 434 ms. These single-run measurements do not reproduce the reported repeated 5+ second delay. Local dev compilation and concurrent security test load can add latency. `npm.cmd run check:types` passed. The isolated security suite passed password setup, OTP, roll-ID login and cross-academy isolation checks, then failed later in unrelated Staff roles creation with MariaDB transaction timeout `P2028`; the full suite is not green and needs rerun without concurrent database load.

## 2026-12-26 - Phase 2.1 authenticator enrollment and sign-in

- The current master PDF and phase-panel map place authenticator sign-in in 2.1 for Company Owner and Academy Admin; Partner account provisioning is later in 2.7. Existing `otpauth` and QR packages were reused, without a schema migration. Signed-in privileged users can enroll through Account security. The 20-byte secret is AES-256-GCM encrypted in `User.totp`; the QR and key are returned only for the pending enrollment request. Confirming a current 6-digit code activates the authenticator, revokes remembered-browser grants, audits activation and produces 10 one-time hashed recovery codes. Existing unenrolled accounts keep their SMS sign-in until the owner verifies enrollment and recovery; no live account was cut over by the agent.
- Enrolled privileged users sign in with password plus a 30-second authenticator code, with one step of drift. Reused time steps are rejected; five wrong codes cause a 15-minute lock with audit. Recovery codes are consumed once. An enrolled account's password change also requires a fresh authenticator code regardless of the currently selected role. Secret and setup URI are never returned by session/device reads. Test-mode fixture assertions cover enrollment, student denial, replay, recovery and lockout; the final `npm.cmd run test:security:scratch` passed, including clean migration replay and cross-academy checks. `npm.cmd run check:types` passed. Partner enrollment, fresh-code checks on future payout/rate/reset actions, owner recovery procedure and authenticated mobile UI review remain open for their phase slices.

## 2026-12-26 - Phase 2.2 Company Owner entry and session (private URL superseded below)

- A private, random `COMPANY_LOGIN_PATH` is stored in the ignored API environment. The web ingress serves only that exact Company path and returns a plain 404 for other Company-prefixed paths. It issues a short-lived signed, HttpOnly entry cookie. Company login, OTP reset and MFA reject direct API requests without that entry; the optional `COMPANY_ALLOWED_IPS` is checked at both ingress and API. Environment setup scripts generate a private path for new installations. Rotation requires updating the environment on both processes and restarting them; it invalidates outstanding entry cookies.
- Company Owner sessions use a separate session-only `__Host-` cookie in production and a 30-minute server-side idle timeout. Remembered-browser bypass is disabled for Company Owner. Company sign-in uses tighter IP and identifier budgets, and rejected entries, wrong passwords and MFA codes create Company audit events. The Company login rejects databases with more than one owner profile. Password changes keep the current-password and fresh authenticator checks for enrolled owners, revoke other sessions and now write a Company audit event.
- `npm.cmd run check`, `npm.cmd run check:types`, `npm.cmd run test:security:scratch` and the full restored-data `npm.cmd run test:security` passed, including production secret-route, cookie, clean and historical migrations, sign-in, TOTP, academy isolation and exam load checks. After restarting local dev, the private Company URL returned 200 with an entry cookie, a wrong Company URL returned 404, and the API health endpoint returned 200. Existing owner sessions using the old shared cookie need to sign in again at the private URL. Owner authenticator enrollment remains optional until owner recovery is verified; an unenrolled owner still uses the Phase 2.1 SMS flow. Production reverse proxies must preserve the client address trusted by the ingress before an IP allowlist is enabled.

## 2026-12-26 - Stable portal routes replace private Company URL

- The owner explicitly replaced the private random URL decision. Company Owner now uses `/panel`; each active academy uses its registered unique code, such as `/dummy`; `/referral` is reserved for the Phase 2.7 partner account. The private entry path, signed entry cookie, environment variables and IP allowlist were removed. The root page accepts an academy code and opens that academy route. The login form on a routed page fixes the academy scope and no longer asks for the code again. Unknown or inactive academy routes do not render a login page.
- Company sessions retain their separate session-only cookie, 30-minute idle expiry, stronger rate limits and failed-sign-in audit. Existing Google Authenticator compatible TOTP setup is available in Company Settings and Account security; Academy Admin setup remains in Account security. Once enrolled, Company Owner and Academy Admin use password plus authenticator code at login. Remembered-browser bypass is disabled for both. Student, Parent, Faculty and Staff retain password-based routine login. Referral login and TOTP are pending partner account work in Phase 2.7. The first privileged sign-in before enrollment still needs the configured SMS or explicit local demo OTP; do not remove that recovery path until verified enrollment and recovery are complete.
- Verification: `npm.cmd run check` and the full restored-data `npm.cmd run test:security` passed. After a dev restart, `/`, `/panel`, `/demo` and `/referral` returned HTTP 200, an unknown academy returned 404, and API health returned 200. The `/referral` screen is an honest pending-state page; no partner authentication was added early. Authenticated desktop/mobile browser walkthrough is still pending.

## 2026-12-26 - Shared 404 screen

- Added a light, responsive 404 page for unknown pages and academy codes. It offers links to the academy finder and Company panel. The existing login screen was left unchanged at the owner's request. `npm.cmd run check` passed, and a local unknown academy URL returned HTTP 404 with the custom title and academy link. Visual desktop/mobile browser capture was unavailable because the browser access host did not connect.

## 2026-12-26 - Shared account profile

- Replaced the workspace header account popup with a shared dropdown containing My profile and Sign out across Company, Academy Admin, Faculty, Student, Parent and Staff. My profile opens a full responsive workspace page; the previous mobile verification, password, authenticator, role and session actions are reused there. Company Settings links to this page for authenticator setup. The header dropdown closes on outside click or Escape.
- No authentication or permission API changed in this slice. `npm.cmd run check` passed (Prisma validation, API types and isolated production web build). Authenticated desktop/mobile interaction review remains pending.
- Profile layout follow-up: removed its fixed maximum width, aligned the avatar and title within the identity card, and placed sign-in and session controls in separate responsive sections. No account behavior changed.

### Phase 1.7 review started � 2026-12-30
Existing security suite covers partial collection, concurrent overpayment rejection, receipt sequence and snapshots, parent/student ledger visibility, refund replay and net totals. These cases passed in the preceding full suite. Admission fee terms preserve list fee, discount and net fee. Remaining verification includes the explicit INR 50,000 / 2,000 / 48,000 scenario, historical program price changes, adjusted discount, counsellor/month splits and weekly/monthly due reconciliation. Phase 1.7 is not yet complete. No fee behavior changed during this review.

Phase 1.7 reconciliation evidence: added INR 50,000 installment / 2,000 payment / 48,000 balance API regression with zero receipts before payment, monthly register totals and matching administrator/student/parent receipt snapshots. Scratch migration and full isolated API suite passed using node scripts/verify-restore.mjs --scratch-only --test-api. Initial npm test:security restore attempt failed with mysql EOF, so backup restore was not reverified this turn. Remaining phase coverage includes adjusted discount, historical program price and counsellor/month reports.

Phase 1.7 follow-up: API regression now verifies adjusted staff discount INR 150.25 on INR 1,000.25 list fee, INR 850 net installments, counsellor monthly total and empty earlier month. After changing the program to INR 1,200.25, existing admission and receipt retain INR 1,000.25 snapshots while new admission preview reflects the updated price. Full scratch API suite, npm.cmd run check:types and git diff --check passed. First scratch run had a transient isolated MariaDB P1001 before fee cases; retry passed. No production fee logic changed.

2026-12-30: Academy Admin All students list now includes current scheduled total fee (active installment schedule sum in paise) and admission date from the active enrollment period. Values are returned by tenant-scoped student API with one grouped fee query for the current page. Desktop has labeled columns; mobile rows show inline labels. npm.cmd run check and git diff --check passed. No payment or student data was modified.

## 2026-12-30 - Enquiry details and admission reuse

Academy enquiries now capture optional guardian contact, class, school, target exam/year, birth date and address. Admission preloads the relevant enquiry fields and stores academic context on confirmed students. Existing records remain valid through nullable columns. The local migration used the dedicated migration account after an encrypted backup.

Verification: npm.cmd run check, API and web TypeScript, db:validate and db:drift passed. Encrypted backup restore, upgrade replay, fresh deploy and initial isolation checks passed. Full test:security stopped at the pre-existing 100-learner timed-paper fixture assertion (tests/security.mjs:719); this is unrelated to enquiry changes and remains open. Local API and web restarted; branding returned HTTP 200 and web root HTTP 200.

## 2026-12-30 - Enquiry form page and placeholders

New enquiry now opens as a full workspace page with its section in the URL. Text, mobile and number inputs provide examples; date inputs retain native date selection and the exam select has a choice prompt. Existing follow-up dialog remains available. Web TypeScript passed and the local academy route returned HTTP 200.

## 2026-12-30 - Phase 3.0 entitlement enforcement continuation

Server checks now cover attendance read/write, fee report/register/export and fee mutation, and result read/import/correction/history. Online-test create/edit and question-bank writes remain gated. A downgrade blocks new attempts but lets an already-started paper be saved/submitted. `npm.cmd run check` passed (Prisma validation, API type check, isolated production web build and production header checks). Focused transactional verification passed academy isolation, downgrade/upgrade and rollback. Full security suite and browser interaction review remain outstanding; Phase 3.0 is not declared complete.

2026-12-30 Phase 3.0 security follow-up: The earlier timed-paper fixture limitation is cleared. Distinct synthetic PaperSeat IDs made the 100+ scale case independent of demo roster size; the fixture now bulk-writes deadline snapshots and deletes only synthetic seats after verification. `node scripts/verify-restore.mjs --scratch-only --test-api` passed the clean migration replay and full isolated API suite. `node tests/proxy-ingress.mjs` passed. The normal local database was not reset or altered by these scratch checks. Production backup restore and authenticated browser review remain outstanding.

2026-12-30 Phase 3.0 backup recovery rehearsal: `node scripts/verify-restore.mjs` passed using the latest encrypted snapshot. Restore and ordered-dump comparison passed in an isolated MariaDB; pending migrations applied to the recovered copy without changing enrollment or member login IDs; clean migration replay, Prisma drift comparison and migration history passed. The local academy database was not modified. Full isolated API security and proxy-ingress checks also passed. Authenticated desktop/mobile Plans interaction review remains open because the browser access host was unavailable, so Phase 3.0 is not yet closed.
2026-12-30 Phase 3.0 live Plans review: The authenticated Company Owner window loaded the Basic published catalogue, feature matrix, version history, academy assignments and change/assign actions. Browser host was unavailable; Windows native screenshot capture failed with Direct3D 0x80004001 and offscreen AX tab coordinates prevented reliable tab interaction. Desktop/mobile visual and interaction gate remains open. No plan was assigned or published during review.
2026-12-30 Phase 3.0 Plans UI follow-up: The Plans page now shows an explicit initial loading state and retry action. Catalogue refresh no longer replaces the academy list with unfiltered results; after an assignment, the list reloads using the current academy search. API and web type checks and git diff --check passed. Authenticated desktop/mobile visual interaction gate remains open.
2026-12-30 Phase 3.0 Plans pagination follow-up: Academy search now invalidates older page requests, so delayed Load more results cannot be appended to a different search. Loading and empty states are distinct, and duplicate pagination clicks are disabled. API and web type checks passed; authenticated desktop/mobile visual review remains open.
2026-12-30 Phase 3.0. Owner publication now previews saved features and copy. Publish requires the reviewed content and compares it under the plan lock. API and web TypeScript passed. Controller checks with simulated authentication and storage verified admin denial, stale description rejection without writes and matching publication. Visual desktop and mobile checks remain open.
