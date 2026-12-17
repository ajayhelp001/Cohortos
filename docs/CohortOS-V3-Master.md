# CohortOS  /  Product and architecture
Master specification  •  Version 3.0  •  16 December 2026
Teach better. Manage smarter.

## Product direction
CohortOS is a centrally hosted service for coaching institutes. Start with IIT JEE batches, where the daily test of the product is whether teachers can record learning quickly and students know what to practise next. Extend the same records to NEET coaching and schools after pilot validation.
Sell three editable plans per student per month. Include a hosted academy address. Offer a verified custom domain and a supported mini website for eligible customers. Keep academy fee collections separate from the company subscription.
## The attendance decision
A student should be able to ask “Please let me know my total attendance” or “Meri attendance kitni hai?” The first version can answer both using a small set of supported questions and the student’s own class register. It needs no AI key, conversation archive or second copy of the register.
A shared database with strict academy boundaries is the recommended starting point. Dedicated databases remain an option. Every lookup still consumes resources. Measure the cost before adding caches or infrastructure.
## How to read this document
| Pages | What you can decide |
| 2–4 | Access, customer journey and plan entitlements |
| 5–7 | Invoicing, money movement and partner earnings |
| 8–10 | Institute operations, exams and integrations |
| 11–14 | Attendance assistant, data isolation, load and optional AI |
| 15–16 | Hosting, testing, rollout and outstanding approvals |
| 17 | OTP transition, responsive charts and mobile API delivery |
This is a design record. “Proposed” identifies choices awaiting approval. Examples use fictional data. The existing development plan governs release order. No feature becomes live by appearing here.
---
# 02   Who can see and change what
The company operates the service. Each academy controls its educational records. A person with several roles explicitly selects a role. Switching roles rechecks membership and clears the previous screen and cached answers.
## Four workspaces
| Workspace | Allowed actions and boundaries |
| Management | The Platform Owner manages customers, plans, offers, referrals, billing and service health. Academy Super Admin manages their academy. Delegated staff receive named tasks such as assigned enquiries. |
| Faculty | See assigned batches, take attendance, share work and review marks. Restrict exports to authorized classes and subjects. |
| Student | View own attendance, fees, published scores and practice. Start only eligible tests. |
| Parent | Select a verified linked child. Read that child’s released records and pay authorized dues. Never link by shared phone alone. |
A partner can receive a limited statement or restricted view. It contains attributed business totals and payout status. Keep names of children, contact lists and educational records out of it.
## Company dashboard
Show leads by source, conversion, onboarding blockers, active institutes, paid seats, renewals, overdue invoices, cancellations and failed integrations. Separate recurring subscription revenue from one-time setup charges. Show support and storage cost per institute when measured. Mark unavailable data explicitly.
## Support access
Start with technical status and ticket history. For a record-level investigation, request academy approval for a named operator, purpose, scope and expiry. Log access, allow early revocation and close the grant with the ticket. Never reveal provider keys to support.
Replace authenticator TOTP with password plus SMS verification for privileged accounts under the transition on page 17. Revoke sessions after privilege removal. Test direct API calls as well as visible menus.
---
# 03   From first enquiry to first class
## Two paths, one onboarding record
On the public site show plans, feature comparisons, demo booking, referral code, purchase and contact options. Save the source, consent, assigned salesperson, next follow-up and outcome. Preserve the source through a later assisted sale.
For an assisted registration the owner selects an institute and plan. Show the inherited price, any approved exception, first invoice estimate, discount end date and renewal terms. Website checkout uses the same pricing service.
## Registration checklist
| Step | Required outcome |
| Identify | Collect institute type, legal and display names, address, contact person, verified mobile and email, preferred subdomain, estimated students and applicable tax details. |
| Confirm | Check duplicates, reserve a unique slug and record accepted terms, price version, payment reference and referral. |
| Activate | Verify payment or a documented trial approval. Provision once using a unique order reference. Create the first academy admin and send a time-limited activation link. |
| Recover | A failed email triggers a retry. A failed setup stays visible as paid and pending setup. Resume the same order without a second charge or duplicate academy. |
| Launch | Confirm branding, staff, academic year, batches, import preview, messaging readiness and first class. Show outstanding tasks to the admin. |
## Brand and domain
Include an address such as abc.cohortos.example at no extra subdomain charge. For a custom domain, verify control via DNS, bind it to one academy, issue TLS and monitor renewal. Reject unverified hosts. Remove mappings on exit before reuse.
Premium support prepares a short website with courses, faculty, approved achievements and an enquiry form. Obtain approval before publishing. Leads from this form belong to the academy.
---
# 04   Plans and offers
The owner edits Basic, Standard and Premium in one catalogue. Each version carries a monthly rate per student, effective date, included features, limits and public description. Publishing updates the website and new registration quotes together.
## Suggested packaging
| Capability | Basic | Standard | Premium |
| Student records, attendance, fees, published results and family access | Included | Included | Included |
| Ask CohortOS (local answers) | Included | Included | Included |
| SMS via institute’s 2Factor account | Eligible | Eligible | Eligible |
| WhatsApp via MSG91 | Blocked | Eligible | Eligible |
| Online tests and detailed analysis after release | Preview only | Included | Included |
| Hosted academy subdomain | Included | Included | Included |
| Custom domain and branding support | — | Optional | Included |
| Mini website prepared by support | — | — | Included |
Ask CohortOS is included in all three plans once released. Basic blocks WhatsApp. Other package boundaries await approval. Check role, module access and any required provider connection. Optional OpenAI requires a separate company decision for each institute.
## Publishing safely
Save a draft, preview the public comparison and sample invoice, then publish a version. Keep existing agreements on their accepted rate until the agreed renewal or an accepted change. Record exceptions with author, reason and expiry. Keep a rollback version.
Offers need a validity window, eligible plans, redemption limit, duration and stacking rule. Default to one offer per invoice. Show the first month and normal renewal amount before consent. Decide whether an introductory discount covers a partial first month.
On downgrade, block unavailable actions and queued sends immediately while preserving history. Recheck entitlements in the server, worker and export paths. A hidden button alone cannot enforce a plan.
---
# 05   Monthly billing rule
## Recommended calculation for sign-off
Bill by student. The owner sets the rate on the plan. Start with no minimum commitment unless a contract specifies one. Use an average daily count so an institute can explain a mid-month admission or withdrawal.
Count each enrolled student once per academy per local calendar day, across batches and branches. Use effective admission and withdrawal dates. Proposed convention includes admission day and excludes withdrawal day. Exclude enquiries, demo fixtures and cancelled admissions. A missed class or unpaid tuition does not remove an active student.
## Worked example in rupees
| Item | Calculation | Amount or count |
| Days 1 through 15 | 500 active × 15 | 7,500 student-days |
| Days 16 through 30 | 600 active × 15 | 9,000 student-days |
| Average seats | 16,500 ÷ 30 | 550 |
| Subscription | 550 × ₹10 illustrative rate | ₹5,500 |
| First month offer | 20% of ₹5,500 | −₹1,100 |
| Due before applicable taxes | ₹5,500 less ₹1,100 | ₹4,400 |
Use actual days in the billing month. Keep full precision for student-days and round currency at invoice line level to paise. Split mid-cycle rate changes by effective dates. Apply discounts only to eligible lines.
## Close and correct
Show a running estimate and a downloadable daily breakdown. At close, save the count basis, rate version, discount and totals once per subscription period. Reuse enrollment history and small totals. Avoid monthly copies of student profiles.
For online purchase, propose a disclosed advance credited against the first actual invoice. Agree the overpayment policy first. Correct a closed invoice with a linked adjustment, reason and approval. Have an accountant review tax and credit-note rules before sale.
---
# 06   Payments and communication
## Independent company and institute gateways
Decision of 17 December 2026. Only the Platform Owner manages company Cashfree credentials in Phase 3. Only the Institute Super Admin manages tuition credentials, choosing Cashfree or Razorpay for that institute. Require fresh identity verification before live key changes. Keep company and institute secrets separate. This supersedes earlier gateway guidance.
| Company subscription | Student tuition |
| --- | --- |
| The institute pays the company for software. Record the full collection and reconcile gateway costs separately. | Students or parents pay installments to the institute. No tuition AutoPay. Only its Super Admin can confirm cash, direct UPI or bank transfers. |
| A verified subscription receipt can renew access and generate a separate partner payable. | Verify online payments by webhook. Tuition reduces student dues and never generates referral earnings. |
Keep merchant identity, order, currency, amount, environment and ledger type together. Resolve the merchant on the server. Do not accept success solely from a browser redirect.
## Payment lifecycle
Create a pending order. Verify the webhook signature against the raw request body and the correct webhook secret. Match the expected order, amount, currency and successful provider state. Record each event once. A second event for the same payment must also leave only one receipt.
Reconcile pending orders and settlements. Handle delayed events, refunds, disputes and partial payments with linked ledger entries. Queue a receipt after the transaction commits. Failed delivery can retry independently.
## Company AutoPay
Only the company may collect the monthly subscription by AutoPay. Show the invoice and due date first. Debit the billed amount within a verified mandate and provider limits. If unavailable, offer manual payment and prevent double collection.
Define reminder dates, grace period, restricted access, export and restoration terms in the agreement. Preserve data during temporary suspension.
## Email events
Send purchase confirmation, invoice, activation link, setup completion, renewal reminder, failed payment and refund updates. Record delivery state per recipient and event. Avoid passwords and private student data in email. Use development previews until the approved mail adapter passes testing.
Reference • [Razorpay webhook validation](https://razorpay.com/docs/webhooks/validate-test/) and [AutoPay](https://razorpay.com/upi-autopay/).
---
# 07   Referral partners
The owner creates a referral partner (salesperson) with a unique code, link, contacts, status, payout details and an effective rate such as 5% or 10%. Preview the calculation before saving.
## From lead to payout
The optional website code links a lead to the partner. Show the partner on the lead and the lead on the partner profile. Preserve attribution through assisted purchase. Allow one partner per institute. Review conflicting claims and audit changes. Direct sales earn zero.
Show leads, outcomes, conversions, linked institutes, plans, active students by institute and total, monthly collections, earnings and payout history. Five leads and three purchases give 60% conversion. Only the three customers below contribute.
## Monthly example at 10% commission
| Institute | Active students | Paid at ₹10 each | Commission |
| --- | --- | --- | --- |
| Academy A | 300 | ₹3,000 | ₹300 |
| Academy B | 300 | ₹3,000 | ₹300 |
| Academy C | 400 | ₹4,000 | ₹400 |
| Total | 1,000 | ₹10,000 | ₹1,000 |
Record the full ₹10,000 company collection. Accrue ₹1,000 separately. Never split the payment. Use verified subscription receipts after discounts, excluding tax, setup and tuition. Unpaid amounts earn zero. Half of ₹4,400 paid earns ₹220 at 10%.
## Payout controls
Freeze each earning rate. Future changes leave prior months intact. Reverse refunds against the original earning at its original rate. Show pending, approved, paid and reversed amounts.
The owner approves each monthly payout in the company panel. Verify and mask encrypted bank or UPI details. Record approver, date, transaction ID and history. Prevent repeat payouts per partner and month, including retries. Confirm eligibility duration and tax treatment separately.
---
# 08   Academy operations
## One record from admission to completion
Start with an enquiry and confirm admission through authorized staff. Preview bulk imports, explain invalid rows and let staff retry only corrected entries. Store an internal UUID separately from the public identity.
Allocate academy-specific counters for ENQ, EID, PID, FID, SID and AID on confirmed creation. A student such as ABC-EID-0001 keeps the same ID after transfers, withdrawal and return. Preserve enrollment dates and guardian links. Never recycle issued numbers.
## Everyday workflows
| Role | What the product should make easy |
| Administrator | Open one student view with photo, address, guardian contacts, batch history, attendance, fee schedule, results and recent activity. Export front and back ID images or a two-page PDF. |
| Faculty | Open today’s batch, mark exceptions, confirm attendance, share a practice sheet and flag unfinished topics. Reuse roster and timetable data. |
| Student | See the next class, remaining dues, released marks, missed topics and suggested revision. Ask for attendance in English or Hindi. |
| Parent | Switch between linked children, review progress, confirm payments and see meaningful alerts in the preferred language. |
## Identity and presentation
Students and parents verify the registered mobile by OTP and create their own password. Login uses a public ID or an unambiguous verified phone. Support recovery, device review and sign-out. Use development mocks only in designated test environments.
Keep light mode, accessible brand contrast, responsive Tailwind forms, centered dialogs and reduced-motion support. Apply academy primary and secondary colors consistently. An academy Super Admin’s ID card colors override the shared palette for cards only.
For schools later, extend batches to classes and sections, add term reports and parent workflows. Validate demand before extending into transport, payroll or hostel management.
---
# 09   The JEE learning experience
## Pilot workflow
Start with exam metadata, validated CSV or OMR result import, rejected-row review and controlled publication. Detect duplicate submissions. Keep draft marks private. A corrected result retains its prior version and reason. Deliver one notification per eligible recipient and publication.
## Online examination after Gate 1
| Stage | Expected behavior |
| Prepare | Build a reviewed question bank tagged by subject, chapter, topic, difficulty and source rights. Support equations, diagrams and bilingual content. Freeze a paper version before release. |
| Configure | Set the permitted batches, time window, section navigation, question types, negative and partial marking, numeric tolerance and accommodations for that paper. |
| Attempt | Use a server deadline, question palette, mark-for-review and visible save state. Persist answers by attempt and revision. Resume after reconnect and reject stale writes. |
| Submit | Finalize once at submission or timeout. Retain the answer snapshot. Test refresh, slow networks, duplicate requests and simultaneous submissions. |
| Review | Allow answer-key challenges, approval and reproducible regrading. Publish corrected scores and rank rules with a version history. |
## Turn a result into the next lesson
Example student report — Mechanics accuracy fell from 75% to 55% across comparable tests. Show the missed questions, let the learner label calculation or concept errors and assign a short revision set. Check the topic again next week.
Give the teacher a list of commonly missed concepts and a suggested reteach group. Show sample size and missing attempts. Keep predictions and risk flags subject to teacher review. Avoid promises of a future rank.
Track time to publish results, completion of revision work and faculty time spent on administration. Use pilot feedback to decide which learning features to expand.
---
# 10   Integration decisions
Each institute buys its own messaging accounts. The company can assist onboarding through authorized management access. Keep the credential form specific to the provider. A saved key proves only that settings were saved.
| Service | Target configuration and release check |
| 2Factor SMS | All plans. Separate institute API key and supported OTP route. Confirm sender, DLT and template requirements with the account. Test delivery, expiry, retry and failure. |
| MSG91 WhatsApp | Standard and Premium only. Verify Authkey, integrated business number, approved template, language, variables and consent. Check delivery callbacks and duplicate suppression. |
| Cashfree | Dedicated App ID and Secret Key per merchant and environment. Verify signed timestamps and original webhook bytes. |
| Razorpay | Key ID and Key Secret per merchant and environment. Separate webhook secret. Check sandbox payment, signature, duplicate event and refund before live access. |
| Brevo SMTP | Phase 2. Verify sender and domain, SMTP credentials, test delivery and bounce handling. Keep company mail separately controlled. |
| Biometrics | Phase 2. Select supported model and firmware, then API, push protocol or local connector. Test identity mapping, clock drift and replay. Store attendance events only. |
| Storage and AI | Local development storage and owner-managed R2 when needed. Optional institute OpenAI follows page 14. |
## Transition from the current prototype
Existing SMS choices and older generic credential fields may differ. Inventory saved settings without exposing values. Preserve history, obtain the matching provider credentials and test each tenant before switching. Never reuse one provider’s key for another.
Display disconnected, saved, testing, verified or failed with a last-check time. Recheck Basic restrictions on scheduled messages after a downgrade. Keep paid sends out of development. Resolve final delegation for non-AI credentials before rollout.
References • [2Factor OTP](https://www.2factor.in/API/DOCS/SMS_OTP.html), [MSG91 templates](https://docs.msg91.com/en/whatsapp/template-bulk) and [TRAI sender guidance](https://www.trai.gov.in/advice-to-senders).
---
# 11   Ask CohortOS about attendance
## A realistic student interaction
Student at ABC Institute — “Please let me know my total attendance.”
CohortOS — “This academic session through 16 December, you attended 42 of 48 marked classes (87.5%). Six absences were recorded. Two completed classes still need marking. View class register.”
This example assumes 50 eligible completed sessions. A second question, “Is month ki Physics attendance?”, changes the subject and date filters. Show the selected period, last update and a link to the same filtered register.
## What counts
| Situation | Proposed answer rule |
| Present or late | Count once as attended under the academy’s published late policy. |
| Absent | Include the completed, marked session in the denominator. |
| Excused or cancelled | Exclude under the proposed policy. Display excused counts separately and version policy changes. |
| Pending, future or outside enrollment | Exclude. Show pending marks explicitly. Use historical membership when a batch changes. |
| No marked classes | Say “Attendance has not been recorded for this period.” Never display a fabricated 0%. |
## Important prerequisite
Campus entry and exit events show a visit. A learner can enter campus and miss Physics. Keep the campus activity report separate. Until class attendance exists, offer the visit history and explain why the percentage is unavailable.
A parent with two linked children must select one. A student asking about another person receives a refusal without confirming that person’s enrollment. A faculty member can request a summary only for assigned classes.
The examples are proposed behavior. The current campus log alone cannot deliver this feature.
---
# 12   Keep each institute’s data separate
## What a separate container would change
| Model | Benefits and operating cost |
| Shared MariaDB with academy-scoped records | Recommended first. Reuses existing infrastructure. Requires strict access checks, indexed tenant filters and cross-academy tests. A faulty query can affect other academies. |
| Database per institute on one server | Separate databases and credentials simplify scoped exports. Requires connection limits, coordinated migrations and restore tests per database. CPU, disk and server failure remain shared. |
| Dedicated database instance | Stronger resource separation for a large customer or contract. Adds recurring cost, monitoring, patching and backup work. |
A container runs software. Isolation also depends on storage, credentials and routing. No Docker or WSL is needed for the current XAMPP setup. A separate database can still be hosted centrally by CohortOS.
## Proposed request path
1. Resolve the verified host through a server-owned academy registry. Reject unknown hosts. Confirm that the signed-in account is active in this academy and role.
2. Resolve the student from membership or an authorized child link. Discard user-supplied database names and untrusted academy identifiers. Recheck record access on every request.
3. Use one scoped service for the dashboard, assistant and exports. Include academy identity in relational constraints, background jobs, file authorization and cache keys.
4. If an institute moves to a dedicated database, route via an internal registry and restricted credentials. Pause writes, reconcile counts and totals, test restore, then cut over with a rollback window. Fail closed if routing breaks.
Test two academies with similar names and overlapping local identifiers. Verify that changing host, role, child, export link or queued task cannot reveal the other academy’s data.
Reference • [OWASP multi-tenant security](https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html).
---
# 13   Ask CohortOS on every plan
Basic, Standard and Premium include the same local question engine. It runs only when asked, using rules and existing reports. It needs no GPU, downloaded language model, background AI service or paid AI calls.
## Start with a small local vocabulary
Map common Hindi, Hinglish and English phrases to supported questions. Recognize attendance, period and subject. If a request is unclear, show choices such as “This month”, “Current session” and “Campus visits”. Unsupported questions get a useful menu.
The first supported operation is a read-only attendance summary. Later candidates include the next class or test, fee dues, published results and topic performance. Each requires a separate permission check and tests. Keep free-form database commands out of the interface.
## Query design
| Stage | Implementation proposal |
| Resolve | Use the authorized academy, student, academic timezone, enrollment dates and requested range. Default to the current academic session and display that choice. |
| Count | Start from eligible completed sessions and join the latest effective mark. Enforce one effective mark per academy, session and student. Group counts in the database. |
| Optimize | Inspect existing indexes. Evaluate academy, batch and start time on sessions, plus academy, student and session on marks. Check the execution plan before adding an index. |
| Reply | Return counts, percentage, period, pending count and last update. Reuse the dashboard’s calculation and render locally. |
## Storage and performance budget
Start without persistent chats, vector storage, embeddings, duplicate student records or a separate AI server. Keep only required attendance records and minimal operational metrics. Indexes consume disk and writes. A live query still uses CPU and memory.
Bound query periods and request rates. Compare dashboard-only load with dashboard plus simultaneous questions. Measure p95 response time, rows examined, pool wait, CPU and disk growth. Record results before deciding on caching.
If repeated identical queries become costly, try a bounded in-memory cache keyed by academy, role, learner, filters and data version. Recheck permissions, invalidate after corrections and bypass stale entries. Defer Redis until measurements justify it.
---
# 14   Optional OpenAI access
## Two independent controls
The company decides whether a particular institute can use OpenAI. Keep it off by default on every plan. After company approval, only that institute’s Super Admin can add, test, replace or remove its own API key. Other users cannot manage it. Company support sees connection status only.
The attendance service on pages 11–13 works with OpenAI disabled. Consider optional language assistance after Gate 2 for a specific approved use, such as drafting a teacher-reviewed revision explanation.
## Key lifecycle
| Event | Required behavior |
| Connect | Accept the key through a protected server endpoint. Encrypt at rest with separately managed keys. Return a masked identifier and status only. Exclude secrets from logs, analytics and browser storage. |
| Replace | Require fresh authorization. Validate the replacement before switching. Keep a working key on failed replacement unless compromised. Record who changed it and when. |
| Disable | Stop new and queued calls immediately. Permit secure removal. Explain how the institute can revoke the key with the provider. |
| Limit reached | Apply per-institute request and spending limits, alerts and a stop switch. On invalid credentials, outage or exhausted budget, preserve local functions. |
## Data and cost boundaries
ChatGPT and the OpenAI API have separate billing. Do not promise free API use. Only apply credits actually available on the institute account. Key rotation is for maintenance or security. It does not create new credits.
Keep raw student questions, identities, phone numbers, marks and attendance local by default. Never send database credentials or grant a model direct database access. Before enabling any external workflow, review the exact payload, retention, consent and protections for minors. Require human approval for consequential outputs.
References • [OpenAI billing](https://help.openai.com/en/articles/8156019) and [API data controls](https://developers.openai.com/api/docs/guides/your-data/).
---
# 15   Hosting and purchasing plan
## Buy in stages
| Stage | Recommended setup |
| Development | Existing Windows workstation, XAMPP MariaDB on 3306, Next.js on 3000 and NestJS on 4000. Use labeled test fixtures and local file storage. No paid API dependency. |
| Pilot | Company domain and DNS, TLS, staging and production environments, monitored application compute, private database access and encrypted off-site backups. Test restore before onboarding. |
| Production candidate | Compare AWS Mumbai compute with managed MariaDB against a managed hosting quote. Evaluate measured exam concurrency, support coverage, backup retention, network cost and recovery time. |
| Growth | Scale application workers and database capacity from measurements. Consider owner-managed R2 for private files, queued exports and dedicated customer databases as demand warrants. |
## Who pays
The company budgets for hosting, domain, monitoring, backups, mail, support, payment processing and its own billing account. Each academy funds its own SMS service, eligible WhatsApp account, tuition merchant costs and optional API usage. Clarify custom-domain renewal and website maintenance charges in the quote.
Estimate margin per institute from collected subscription revenue less allocated hosting, support, partner commission and payment costs. Test small, medium and large academy scenarios before locking prices. Include an exam-day spike and a restore rehearsal in the estimate.
## Operational safeguards
Keep private student files behind permission checks and short-lived access. Define upload limits, retention, deletion and exit exports. Minimize personal data in logs. Review privacy notices, guardian processes and incident response with qualified counsel before live rollout.
Target at most 24 hours of lost data and recovery within four hours. Maintain daily encrypted off-site backups and measure restoration on a clean environment. Test recovering one academy without overwriting another.
This is a purchasing shortlist. Actual capacity and cost require traffic measurements and provider quotes.
---
# 16   Release plan and acceptance checks
## Current position
Project records describe login, management UI, identity and activation work, student records, ID card exports and campus events. Treat live messaging, class attendance answers, subscription automation and OpenAI as unverified or planned. This document does not certify a production release.
## Delivery order
| Milestone | Required evidence |
| Phase 1 pilot | Continue the first unfinished slice, including admissions checks, academics and faculty, class attendance, fees, results, settings, reports and PWA. Validate 500-row import, isolation, sandbox payment replay and one parent notice per publication. |
| Gate 1 | Document 30 days of academy use and feedback, zero critical bugs, complete registration, automated isolation, family home under three seconds on target Android networks and a successful backup restore. |
| Phase 2 | After Gate 1, add approved devices, email, question bank, timed tests, learning tools, CRM, custom domains and branch workflows. |
| Gate 2 | Verify unattended biometric attendance in two academies, a timed exam for 100+ learners and daily faculty work including practice sharing within 5–10 minutes. |
| Phase 3 | Commercial subscriptions, referrals, audited support, optional AI and advanced analytics after Gate 2. Schedule Ask CohortOS separately once class records and load tests are ready. |
## Acceptance scenarios
Run the same attendance case through the register and local question flow. Correct one mark and compare again. Test zero classes, transfers, unlinked children and revoked access. Confirm zero external AI calls for routine attendance.
Replay checkout and payment events. Expect one academy, invoice, receipt and commission entry. Downgrade to Basic while a WhatsApp job waits. Expect zero sends. Test a failed key rotation and an expired support grant.
## Owner approvals before release
Confirm plan prices, billing dates, advance and grace rules, referral duration, provider delegation, attendance policy and the initial pilot size. Record approvals in the project decision log.
---
# 17   Login, responsive UI and mobile API
Decisions recorded on 16 December 2026. Implementation awaits the owner's start instruction. Existing login behavior remains in place.
## Replace authenticator setup
Remove the authenticator app and QR enrollment flow. Preserve password login. For privileged accounts, verify a second step by SMS. Keep verified mobile activation and recovery separate from ordinary student and parent login.
| Environment | Expected behavior |
| --- | --- |
| Local demo | Only on loopback in explicitly enabled development fixtures, use 123456 for an issued, unexpired challenge. Label mock mode. Enforce purpose, account, attempt limits and single use. |
| Verified 2Factor | On activation for an institute, invalidate pending mock challenges and switch to fresh SMS codes. Reject the fixed code, including after delivery failure or provider shutdown. |
| Staging and production | Disable mock verification entirely. If the provider is unavailable, show recovery or retry options. Never accept a default code. |
Platform Owner accounts have no academy SMS configuration. Propose a separate company 2Factor account. Verify admin mobiles, recovery and owner access before retiring TOTP. Update login, session checks and role switching together. Test existing accounts and revoked sessions.
## Preserve the current light UI
Keep the existing navigation, brand colors, forms and smooth motion. Use real data for trend lines, comparison bars and distribution charts. Provide date filters, units, readable labels, touch tooltips and equivalent tables. Include loading, empty, error and reduced-motion states.
Check every workspace at 320, 375, 768, 1024 and 1440 px. Test rotation, zoom, long labels and the mobile keyboard. Keep dialog actions reachable and prevent page overflow.
## Deliver the API at handoff
Build web features on shared, versioned endpoints. At final handoff supply OpenAPI documentation, example requests and responses, authentication and session flows, role permissions, chart data, filters, pagination and errors. Verify matching web and API totals for the same user and dates. Native app integration follows separately.
