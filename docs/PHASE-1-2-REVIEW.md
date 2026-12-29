# Phase 1 and 2 acceptance review | 29 December 2026

Both gates remain open. This is a code and local regression review against the December 23 master plan, sections 22 and 23, with later owner decisions. "Verify" means evidence is incomplete, not that a defect was reproduced. Preserve existing accounts and data. No Phase 3 implementation in this review.

## Phase 1 | Academy workflows

| Task and panel | Evidence found | Remaining acceptance work |
| --- | --- | --- |
| 1.1 Company sets type, Academy uses defaults | Owner changes, test presets, editable batch names and optional syllabus suggestions implemented. | Local checks recorded in DEVELOPMENT-PROGRESS.md. School deferred. |
| 1.2 Academy admissions | Numeric six-digit rolls scoped by academy, preview, locked allocation, CSV high-water mark, retained legacy IDs, parent ID from first child. Duplicate and cross-academy tests exist. | Verify second guardian P2- format end to end and unchanged first guardian ID after sibling admission. Recheck simultaneous admissions after import. Numeric format supersedes earlier prefix proposal. |
| 1.3 Academy Admin and permitted Staff | Separate OTP handling, resend, partial verification, saved admission, verified guardian linking and transactional completion. | Current password setup uses recovery. Implement or demonstrate separate 24-hour single-use setup links for student and parent. Check expiry, resend invalidation, delivery failure and retry without duplicate accounts. Verify WhatsApp preference and Basic exclusion. Live 2Factor deferred by owner. |
| 1.4 Academy members | Shared academy-code login, public ID or unambiguous verified mobile, password and recovery. | Walk through all roles on mobile, leading zeros, shared numbers, wrong academy and live password recovery. Keep privileged authenticator rules separate. |
| 1.5 Legacy families | Pending verification list and copyable activation path with OTP. | A copied ID link does not prove automatic setup delivery. Verify controlled legacy distribution, duplicate suppression, expired links, successful activation removing the pending entry and no changes to active users. |
| 1.6 Academy Admin and Staff | Named roles, batch scope and 10 active rights across enquiries, admissions, fees and export requests. | Record allow/deny results for each current right including direct API access, other staff and batches, revoke during a session and cross-academy denial. Map remaining inactive rights to owning modules. Do not enable future HR, store or override rights prematurely. |
| 1.7 Academy fees | Program fee snapshots, installment defaults, paise rounding, staff requests with admin approval, receipts and reports. | Reconcile first collection through ledger, receipt and family balance. A ₹2,000 payment against ₹50,000 leaves ₹48,000. A configured amount alone must never count as paid. Verify adjusted discount, refund, historical fee after price edit, counsellor/month splits and due-week/month totals. |

Evidence paths under apps/api/src include institute-defaults.ts, results/papers.controller.ts, identities.ts, admissions.ts, staff-permissions.ts and academics.controller.ts. See also apps/web/app/admissions/record-dialog.tsx and tests/security.mjs.

## Phase 2 | Company, Academy Admin and Partner

| Task | Evidence found | Remaining acceptance work |
| --- | --- | --- |
| 2.1 Authenticator | Owner, Academy Admin and Partner enrollment and recovery exist. Partner enrollment is mandatory. | Verify QR and manual entry on all three, backup codes, lockout and sensitive-action reauthentication. Check first-login fallback in production configuration. |
| 2.2 Company entry | Stable /panel replaces the hidden path by owner decision. Separate Company sessions. | Verify deployed cookies, timeout, rate limits and absence of public Company links. |
| 2.3 Recovery | Admin and partner reset, session revocation, Owner backup codes and offline recovery tested locally. | Controlled operational recovery drill and delivery verification. |
| 2.4 Brevo only | Owner SMTP settings, encrypted queue, previews, retry and webhook receiver. | Resolve prior Brevo account validation issue. Confirm external delivery and public HTTPS webhook event correlation, including bounce and retry. Review remaining setup/rejection templates. Rotate previously shared SMTP key if still active. |
| 2.5 Academy onboarding | Owner PAN and Aadhaar only by decision. Private uploads, rejection reason, review and activation controls exist. | Run complete browser journey with real setup mail, expired/resend link, restricted access before approval, reject, re-upload, explicit activation and subsequent sign-in. Check existing academies stay accessible. |
| 2.6 Audit | Searchable chained logs, masked changes, daily verifier and alert logic. | Capture unattended overnight success and controlled failure alert on test data. Sample before/after coverage. |
| 2.7 Partner accounts | /referral, encrypted payout details, edit, deactivate, authenticator reset and scoped access. | Confirm live invitation and reset delivery. Recheck PAN-only edit and revoked sessions on mobile. |
| 2.8 Company management | Academy name opens full edit. Status, KYC and credit filters exist. | Check list beyond 200 academies, reconcile balance vs unreserved credits and review separate Exams access control. Test zero availability, restored balance and retained prior results. Verify deactivation blocks existing sessions. |

## Closure order

1. Resolve local Phase 1 gaps first, starting with guardian checks. Complete setup-link and legacy activation tests with local fixtures, then permissions and fee reconciliation.
2. Run mobile and desktop acceptance for admissions, staff, fees and KYC. Earlier browser evidence covers selected login, directory and partner paths only.
3. Capture live provider results when available. Complete the Phase 2 onboarding and operational drills before sign-off. Pricing, paid credit purchases, attribution, commissions and payouts belong to Phase 3.

## Local checks

- npm.cmd run check passed including Prisma validation, API types, isolated web build and header checks.
- npm.cmd run test:security passed including restored copy comparison, old enrollment and login ID preservation, clean migration replay, admission, staff, isolation, authenticator, partner and audit checks.
- npm.cmd run db:drift found no difference. npm.cmd audit reported zero known dependency vulnerabilities. These checks do not certify production security or load capacity.
