# Phase plan

> Historical v2 work tracker. For new work, `docs/CohortOS-Master-Build-Plan-2026-12-23.pdf` section 22 controls phase order and gates, and section 23 controls panel ownership. See `PHASE-PANEL-MAP.md`. The task numbers below are legacy labels; in particular, "1.10 Results" is not a Phase 1 task in the updated plan. Existing functionality remains, but does not prove a new master-plan phase complete.

Use the 19-page v2 PDF with v2.1 amendments. Estimates are planning ranges. Review gates against evidence. Start each slice with a short user story, screen states, permissions, data changes, edge cases and click budget. Include migration, validated API, audit, UI, tests, documentation and staging demo as applicable.

## Work tracker • 16 December 2026

[Portal links and code map](START-HERE.md) · [Implementation evidence](DEVELOPMENT-PROGRESS.md) · [Business rules](CohortOS-V3-Master.md)

**Current status, 2026-12-27:** Follow the 2026-12-23 master PDF's final task placement in section 22 and panel ownership in section 23. Phase 1 tasks 1.1-1.7 are mostly implemented locally, but 1.3 and 1.5 still lack verified provider-delivered setup flows, and 1.6's full rights catalogue remains incomplete. Phase 1 is not recorded as gate-complete. Phase 2 has started: 2.1 is implemented with an unresolved V3 authentication decision, 2.2 is complete under the later stable `/panel` decision, 2.3 has Academy Admin reset and Owner recovery flows with remaining partner/provider/interactive work, and 2.4 is partial; 2.5-2.8 remain open or partial. See the dated phase audit in [DEVELOPMENT-PROGRESS.md](DEVELOPMENT-PROGRESS.md). The task tables below are the historical v2 queue and do not redefine current phase placement.

### Phase 1 • Pilot work queue

| Task | Area | Current state | Completion check |
| --- | --- | --- | --- |
| 1.1 | Login | Local UI available | Test invalid credentials, activation, recovery and accessible keyboard flow on supported devices. |
| 1.2 | Management and dashboard | Role views and charts available | Compare totals to filtered source records for both academies. Include empty and error states. |
| 1.3 | Shared UI | Components separated | Check all role layouts, validation, reduced motion, theme contrast and dialog overflow. |
| 1.4 | Database and security | Partial | Complete verified host routing, membership and file checks, automated backup schedule, restore timing and CI. Git intentionally absent in this workspace. |
| 1.5 | IDs and login | Local flow tested | Confirm SMS delivery, owner access, migration and first sign-in expiry/reissue before production. |
| 1.6 | Admissions and student records | Core flows tested | Review remaining pilot cases for imports, guardians, staff access, transfers and ID cards. |
| 1.7A | Academic setup | Batch teaching plans, setup indicators and basic syllabus implemented | Configure batch dates, multiple subjects, subject-wise faculty and copied curriculum. Assigned teachers plan syllabus topics before or during their batch period and mark completion during the active period. Institute Super Admin monitors and can correct records. Verify linked history and foreign academy denial. |
| 1.7B | Faculty | Local registration, assignment and access tested | Issue FID, assign faculty by subject and batch, restrict rosters, verify reassignment and revocation. |
| 1.7C | Weekly timetable | Multi-day scheduling and weekly availability implemented | Handle recurring periods, holidays and overlapping teacher or batch slots, including atomic multi-day saves. Preserve scoped editing and family notices. |
| 1.8 | Attendance | Verified locally | Add class roster, manual and file entry, corrections and history. Check pending marks, transfer dates and parent totals. |
| 1.9 | Tuition and gateways | 1.9A locally tested, 1.9B fixture tests passed | Implement dues, partial payments, receipts, refunds and sandbox webhook replay. Only the Institute Super Admin confirms direct receipts. No tuition AutoPay or partner split. See the payment checks below. |
| 1.10 | Results and communication | Published views available | Preview CSV/OMR, approve, publish once, correct with history and verify recipient deduplication. |
| 1.11 | Integrations | Partial | Replace legacy generic choices, preserve history, validate channel settings and enforce provider permissions. |
| 1.12 | Reports, PWA and pilot | Pending | Test scoped exports, mobile performance, load, recovery and 30-day use. Record Gate 1 evidence. |

### Phase 2 • After Gate 1

| Task | Deliverable | Completion check |
| --- | --- | --- |
| 2.1 | Device attendance and automation | Validate supported models at two academies, deduplicate punches, exclude biometric templates. |
| 2.2 | Brevo mail, alerts and messaging | Verify templates, consent, retries and delivery failures. |
| 2.3 | Faculty tools | Advanced visual scheduling and temporary substitute teachers, assignments, DPP sharing and doubts within the faculty time target. Preserve original lesson/attendance history during substitution. |
| 2.4 | JEE assessment | Reviewed question bank, timed attempts, reconnect, autosave, scoring and regrading under concurrent load. |
| 2.5 | Learning | Mistake review, practice recommendations and scoped progress reports. Evaluate local Ask CohortOS only after register and load checks. |
| 2.6 | Academy operations | CRM, finance extensions, branch controls, custom domains and printable branding. Review Gate 2. |

### Phase 3 • After Gate 2

| Task | Deliverable | Completion check |
| --- | --- | --- |
| 3.1 | Company website and owner portal | Version three editable plans, offers and leads. Show matching public and admin quotes. |
| 3.2 | Subscription and provisioning | Keep company GST settings, invoice numbering and records separate from institute tuition. Test per-student subscription tax invoices where applicable, AutoPay, retries, discounts, onboarding and Basic WhatsApp restrictions. |
| 3.3 | Partner referrals | Apply the approved partner rules in V3 sections 6–7. Test the monthly reconciliation cases below. |
| 3.4 | White label and support | Provision premium mini websites, verified branding and time-limited audited support. |
| 3.5 | Optional extensions | Prioritize analytics, custom roles, automation, marketplace and optional OpenAI by pilot demand. Confirm institute consent and spending limits. |
| 3.6 | Release and mobile handoff | Supply versioned OpenAPI, sample requests, session flows, permission matrix and web/mobile data parity tests. Native integration is separate. |

For every task, record the affected screen, endpoint, role, data changes, test evidence and remaining gaps in the progress log. A role menu change also requires server permission tests.

## Phase 1 • Pilot MVP (14–16 weeks estimated)

Follow [approved integration decisions](INTEGRATIONS.md). Use Cashfree for company billing and either Cashfree or Razorpay for institute tuition, 2Factor for SMS and MSG91 for eligible WhatsApp plans. Verify each adapter before rollout. Use file imports for attendance and OMR results.

1. Establish source control provenance, CI and repeatable validation. Separate dev and build output during validation. Capture a restorable baseline and compare schema on a copy. Expand two-tenant and role tests before changing access controls.
2. Introduce verified subdomains, centralized tenant context, fixed role grants and backend flags. Test host/session mismatch, unauthorized roles and foreign record references. Establish design tokens, basic branding, file abstraction, monitoring and encrypted backups.
3. Stage UUID migration and transactional public IDs. Test simultaneous creation, rollback, independent counters, rename and non-reuse. Implement verified links, activation, password migration, recovery, privileged SMS verification and revocable sessions. Test ambiguous mobiles, replay rejection and production mock exclusion.
4. Build people, imports, enquiries, academics, admission and weekly timetable. Then attendance imports, faculty completion and resources. Follow with fees, receipts, results, notifications, family PWA, reports and settings. Use development fixtures until provider testing is available.
5. Rehearse data migration, security, load, support and recovery. Run pilot and record feedback. Review weekly demos and fortnightly priorities.

**Gate 1** (PDF pp. 3–6). Require 30 days of real academy use, documented feedback, zero critical bugs, automated isolation across screens/APIs/exports, complete registration, 500-student preview with invalid rows separated, verified Razorpay and Cashfree sandbox webhooks with no duplicate receipt, one parent notification per publication, family home under three seconds on mid-range Android over 3G/4G, daily encrypted off-site backup and demonstrated restore. Target RPO 24 hours and RTO four hours. Mocks cannot satisfy live or sandbox gates.

## Phase 2 • Automation and learning (12–14 weeks)

After Gate 1, add model-specific live biometric adapters, Brevo SMTP, alerts, visual scheduling, assignments, doubts, question bank, online exams, learning tools, CRM, finance extensions, richer messaging, custom domains, document branding and branch UI. ADMS is one possible device protocol.

**Gate 2** (PDF pp. 6–7). Demonstrate unattended biometric attendance in two academies, a timed online exam for 100+ students without server timer problems and measured daily faculty completion and DPP sharing within the 5–10 minute target.

## Phase 3 • Commercial platform (12–16 weeks)

After Gate 2, prioritize subscription operations, audited support, marketplace, automation builder, optional human-reviewed AI with spend limits, advanced analytics, custom roles and selective live updates by pilot demand. Keep the PDF's later backlog outside these phases.


## 16 December 2026 - V3 product decisions

See [V3 master](CohortOS-V3-Master.md) and matching PDF and DOCX. Use 2Factor for SMS and MSG91 for WhatsApp outside Basic. Keep attendance lookups local. Optional OpenAI requires company enablement and institute Super Admin key management after Gate 2. Existing phase gates remain. Documentation only. PDF reviewed across 16 pages and Word structure checked. No application or database changes.


16 December 2026 - V3 section 17 supersedes earlier TOTP requirements for future implementation. Replace authenticator enrollment with password plus SMS for privileged users after verifying owner and academy recovery. Restrict 123456 to explicit loopback demo challenges before 2Factor activation. Invalidate mock challenges on activation. Never fall back to mock OTP. Preserve the current responsive light UI, test charts and deliver documented shared APIs at final handoff. No runtime changes.

## Payment checks agreed on 17 December 2026

Use [master sections 6 and 7](CohortOS-V3-Master.md) as the decision record. These are acceptance cases for the indicated phases.

### Phase 1.9 · Tuition

- 1.9A. Show scheduled, paid, remaining and overdue installments. Scope each student and guardian view. Only the Institute Super Admin can confirm direct cash, UPI or bank payments. Test duplicate references, partial receipts and concurrent overpayment attempts.
- 1.9B. Student or linked parent initiates a one-time payment through the selected institute gateway. Match the signed webhook to the institute, order, currency and amount. Test invalid signatures and duplicate capture events. A browser callback cannot settle an installment. Keep test captures out of the real ledger. Verify actual provider sandboxes, stale captures, credential rotation, reconciliation and single receipt posting in an isolated payment environment before enabling collection.
- 1.9C. Implement institute billing and tax settings for the Institute Super Admin only. Capture registration status, legal name, GSTIN where applicable, address, state code, SAC, tax rate, inclusive or exclusive pricing, invoice prefix, financial year and signature. Verify classification, timing and templates with a CA before live taxable billing. Test unregistered fees without GST, exempt bills of supply where required, and applicable CGST plus SGST or IGST invoices. Issue invoices by supply and billing rules independently of receipts. Test two partial collections against one invoice with two distinct receipts. Scope previews and PDF downloads to the institute admin, student and linked guardians. Issue one invoice to the actual billed recipient and share that document only with authorized viewers. Link applicable credit notes, refunds and corrections to the original documents.
- 1.9C refunds. Require Institute Super Admin review, reason and confirmation. Support full and partial returns up to the unrefunded amount, reserving pending refunds to prevent duplication. Online returns go through the original gateway with idempotent verified status. Require proof and a reference for direct returns. Preserve the receipt and audit trail. Show pending, failed and completed returns to the family and admin. Returning excess credit leaves valid dues unchanged. Reversing an applied payment restores the corresponding due unless an approved fee reduction offsets it. Do not issue a credit note automatically for every refund. Reconcile totals. Verify zero tuition AutoPay mandates, subscription credits and referral earnings.

### Phase 3 · Company sales and referral partners

1. Website and assisted sales. Create a partner with a unique code and effective percentage. Submit five leads with the optional code. Both the lead and partner views must show attribution. Convert three leads. Show 60% conversion, three institutes and their plans. Reject a second simultaneous partner. Route disputed claims to review.
2. Billing. Count 300, 300 and 400 active students. At ₹10 each for a full month, reconcile ₹3,000, ₹3,000 and ₹4,000. Company AutoPay is subject to mandate approval and limits. A manual fallback and late callback must never double collect.
3. Earnings. Show ₹10,000 gross company collections and a separate ₹1,000 payable at 10%. No split at checkout. Track gateway settlement costs separately. Direct sales and unpaid invoices earn zero. A later switch to 5% leaves prior entries intact. The same eligible amount next month earns ₹500.
4. Adjustments. A ₹1,000 eligible refund from the 10% month reverses ₹100 once, even after the switch to 5%. Preserve the original payout. Replay the refund without duplicating the adjustment.
5. Payouts. Permit only the Platform Owner to approve monthly release. Show beneficiary, masked destination, approval, transaction ID, timestamps and status history. Test concurrent requests and retry after an unknown result. Reconcile before retrying. Only one successful payout per partner and month.
6. Privacy. The owner can inspect all linked institutes, counts, earnings and payments. Institute users cannot see partner commissions. Exclude student identities from partner statements. Keep the partner eligibility duration open until agreed.

## 2026-12-17 - Cashfree checkout deferred by owner

Cashfree credentials and actual merchant checkout testing are deferred by owner decision until the project is ready. Continue local fixtures and independent development without requiring a merchant account. Keep actual provider checkout, webhook delivery, reconciliation and refund verification as mandatory payment activation checks before real collection. Public Cashfree DevStudio can be used to explore sandbox checkout without a merchant account, according to https://www.cashfree.com/blog/devstudio/ . Playground results do not verify CohortOS merchant credentials or callbacks.

## 1.9C progress - 17 December 2026

Direct receipt refunds implemented and locally tested. GST documents, provider refunds and interactive mobile dialog review remain open. Cashfree merchant testing remains deferred by owner.

## 1.10 progress - 17 December 2026

Manual result publication and scoped family viewing are locally tested. CSV/OMR, corrections and communication remain open.

## Assessment and test package requirements

Faculty authors and schedules exams for assigned batches, with timed attempts, autosave, automatic submission, answer keys, negative marking, grading and regrading. Institute Super Admin can view exam papers and institute results. Students and linked parents can view scoped results and performance. In-app notifications cover scheduling and result release. Authorized faculty may view a selected student?s live camera during the attempt. Video recording and screen capture are outside the agreed scope.

Grant test credits once per institute after confirmation of its first qualifying plan payment or first installment. Default to 2,000 credits. Platform Owner can set a lower or higher grant for that institute before confirmation and audit the quantity applied. Retried payment events must not repeat the gift. Show three test packages to Institute Super Admin. Platform Owner sets price and credit quantity.

Charge one credit per student attempt on final submission, including timer auto-submission. Duplicate submissions and regrading do not charge again. Before scheduling or reopening an exam, count the distinct eligible students across its selected batches. If the count exceeds available credits, block scheduling for the entire roster and tell Faculty the required, available and missing credit counts. For example, a batch of 200 with 100 available credits cannot run as a partial exam for the first 100 students. Reserve capacity for the approved roster atomically when scheduling to prevent overlapping exams from spending the same credits. Convert each reservation into one charge only when that student submits or is auto-submitted. Release unused capacity on cancellation or once the exam window closes and final submissions are processed. Recheck capacity before approving roster additions. Block new attempts when no credit is reserved for them. Show authorized faculty and Institute Super Admin the available balance and the number of additional attempts it can cover. Faculty can ask Institute Super Admin to buy more credits.

Keep assessment and credit enforcement in Phase 2.4 and commercial packages, purchases and initial grant provisioning in Phase 3.2. Automatic renewal remains undecided. Actual Cashfree verification remains deferred.

## Exam and Test release rules

Faculty selects Exam or Test when authoring a paper. Both use scoped rosters, scheduled attempts and automatic scoring. Release a scored Test result to students and linked parents after the Test window closes, with an in-app result notification. Keep Exam subject papers in an exam series. Institute Super Admin reviews readiness and releases the complete marksheet for an eligible roster in one action. The marksheet lists all subject papers, totals and percentage. Define absent and ungraded paper handling before release. Update student and linked parent performance from released results only.

Platform Owner can edit School or Coaching institute type and independently enable Exam access. Schools organize result release by academic year, class and section. Coaching institutes organize it by batch. Validate module access on the server and retain prior records when disabling access. The core assessments and exam release are Phase 2.4. Company plan purchases and quota provisioning remain Phase 3.2. Existing externally conducted exam results can be imported and corrected in Phase 1.10.
