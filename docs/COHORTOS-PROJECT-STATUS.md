# CohortOS project status aur phase-wise roadmap

**Status date** · 18 December 2026  
**Environment** · Windows, XAMPP MariaDB, Next.js web aur NestJS API  
**Local preview** · [Web application](http://localhost:3000) · [Portal links aur demo IDs](START-HERE.md#1-local-portals)

## Abhi project kahan hai

**Phase 1 ke core modules local demo mein kaam kar rahe hain. Phase 1 ka pilot gate abhi open hai.** Super Admin, Faculty, Student aur Parent ke main workflows available hain. Online Exam, Test aur performance reporting ke kai Phase 2 features owner ke request par pehle implement kiye gaye hain. Unki local verification ka record hai aur Phase 2 ka release gate abhi baaki hai. Phase 3 mein academy provisioning ka basic flow available hai. Public sales website, paid subscriptions, commission aur payouts abhi build karne hain.

| Status | Is report mein meaning |
| --- | --- |
| **Local verified** | Flow available hai aur relevant automated tests ya recorded browser checks pass hue hain. |
| **Partial** | Core flow available hai. Kuch feature, provider test, device test ya operational check pending hai. |
| **Planned** | Scope document mein defined hai. Working implementation ka evidence abhi available nahi hai. |

## Phase 1 · Pilot MVP

| Step | Ab tak kya ho gaya | Kya baaki hai |
| --- | --- | --- |
| **1.1 Login UI** · Local verified | Light-mode login, academy branding, password controls, validation aur demo portal shortcuts. | End-to-end real-device, slow-network aur keyboard accessibility checks. |
| **1.2 Management aur dashboards** · Partial | Company Owner basic academy registration, enable/deactivate, School/Institute type aur separate Exam/Test switches. Institute Super Admin overview, tenant branding aur role-specific dashboards. | Pilot data ke against dashboard totals reconcile karna, delegated operations aur restricted role workflows ka audit. Commercial Owner console Phase 3 mein hai. |
| **1.3 Shared UI** · Local verified | Tailwind light UI, brand primary/secondary aur foreground colors, themed inputs/selects, floating date/time pickers, inline validation, Sonner alerts aur motion. Major create/edit flows full pages par hain. Confirmations dialogs mein hain. | Har workspace aur form ka final mobile, keyboard, contrast, empty/loading/error aur reduced-motion pass. |
| **1.4 Database aur security** · Partial | Versioned Prisma migrations, local XAMPP, tenant/role checks, scoped records aur audit trail. Encrypted backup, isolated restore, migration replay aur schema drift verification. | Verified hostname-to-tenant routing, screens/API/exports/files ki final access coverage, CI, scheduled encrypted off-site backup, monitoring aur measured restore drill. Current working changes ko reviewed release baseline mein record karna. |
| **1.5 IDs aur authentication** · Partial | Permanent academy-scoped student/faculty/parent/staff/admin IDs, enquiry IDs, mobile OTP activation, password creation/change/reset, ID ya verified mobile login, role switching aur revocable sessions. Admin/Owner ke liye password ke saath SMS verification flow. Local demo OTP available hai. | Live 2Factor delivery, verified Owner recovery, one-time setup code expiry/reissue aur hosted environment mein demo OTP exclusion ka final check. |
| **1.6 Admissions aur student records** · Local verified | Enquiries, follow-ups, conversion, full-page registration, batch, guardian links, total fee aur installments. CSV preview/import, student profile, batch transfer history aur company-controlled reactivation. Student ID card mein photo, address, contacts, front/back PNG, both-sides PDF aur Super Admin color override. | Real institute import samples, guardian linking aur multiple-child journey ka authenticated pilot pass. Staff permissions aur enrolment edge cases ki final review. |
| **1.7A Academic setup** · Local verified | Academic years, programs, subjects, batch-subject mappings. Batch create/edit pages, filters aur unused batch ka confirmed delete. Ek batch mein multiple subjects aur teachers assign ho sakte hain. | School class/section setup aur coaching batch workflows ko real data par verify karna. |
| **1.7B Faculty** · Local verified | Faculty registration, permanent IDs, batch-subject-year assignments, current/upcoming visibility, scoped rosters aur assignment removal. | Faculty profile aur daily workflow ka pilot walkthrough. DPP, assignments, doubts aur daily work-time target Phase 2 mein. |
| **1.7C Timetable** · Local verified | Weekly timetable, holidays, upcoming classes, teacher/batch clash details, nearest free times aur save-time conflict check. Super Admin upcoming class ki date/time, teacher, batch, subject aur repeat edit kar sakta hai. Selected session se aage edit apply hota hai. Schedule/update par Student aur linked Parent bell notifications. | Signed-in browser mein multi-child notification se timetable tak full journey aur real handset QA. Phase 2 mein visual scheduling, rooms aur substitutes. |
| **1.8 Attendance** · Local verified | Class roster, manual marks, CSV/XLSX preview, pending marks, corrections/history, transfer boundaries aur scoped Student/Parent views. | **Immediate next task** · Pending, marked, absent, cancelled aur holiday classes ko register se Parent dashboard totals tak reconcile karna. Multi-child, mid-period transfer aur mobile layout verify karna. Live devices Phase 2 mein. |
| **1.9A Tuition register** · Local verified | Student fee total, installments due/paid/remaining/overdue, filters, CSV export, profile link, eligible installment edits/deletion. Direct payment sirf Institute Super Admin confirms karta hai. Partial payments, history, numbered receipt preview aur PDF download. | Real institution data par dues, amounts, payment history aur mobile receipt flow ka final acceptance pass. |
| **1.9B Online tuition** · Partial | Cashfree aur Razorpay ke isolated signed fixtures, payer-scoped pending checkout recovery aur webhook replay checks. | Merchant credentials, provider checkout, signed external webhooks, delayed callback/reconciliation aur single real ledger posting. Cashfree merchant checkout owner ke decision par deferred hai. |
| **1.9C Refunds aur tax documents** · Partial | Direct payments par full/partial refunds, proof reference, cancellation, audit history aur net totals. Original receipt history preserve hoti hai. | Gateway refunds aur reconciliation, mobile refund dialog review, institute tax settings aur applicable GST documents/credit notes. Tax treatment live billing se pehle accountant se review karwana hai. |
| **1.10 Offline results aur communication** · Partial | Public student ID se CSV preview aur publish, invalid rows, replay protection, scoped viewing aur audited corrections. OMR exports supported columns mein convert karke import ho sakte hain. Online assessment notifications available hain. | Offline CSV publication se linked Parent ko exactly one notification ka acceptance flow, vendor-specific OMR formats aur wider communications. |
| **1.11 Integrations** · Partial | Encrypted credential storage, tenant-scoped settings, 2Factor OTP adapter aur local sandbox payment adapters. | Usable provider-specific onboarding, verification/status aur production cutover. 2Factor institute ka SMS provider hai. Eligible plans ke liye WhatsApp MSG91 se aayega. Basic par WhatsApp block rahega. Brevo SMTP aur device integrations Phase 2 mein. |
| **1.12 Reports, PWA aur pilot** · Planned / partial coverage | Fee CSV, selected attendance/result views aur existing PDF exports available hain. | Scoped collections, dues, monthly attendance, batch results, progress aur admissions funnel reports. Family PWA, weak-network QA, off-site recovery proof aur 30-day pilot. |

Sources · [Development plan](DEVELOPMENT-PLAN.md) · [Implementation and test evidence](DEVELOPMENT-PROGRESS.md) · [Provider decisions](INTEGRATIONS.md)

### Gate 1 · Pilot acceptance

| Acceptance check | Current evidence |
| --- | --- |
| 30 din real academy use, feedback aur zero critical bugs | Pending. Pilot run aur findings record karne hain. |
| Do academies ki data isolation | Isolated API suite passed. Full browser, exports aur files matrix pending. |
| One-flow student registration aur 500-row preview | Local registration, linked guardian, fees aur 500-row invalid-row preview checks passed. Real institution sample acceptance pending. |
| Verified provider sandbox payment aur single receipt | Local signed fixtures passed. Provider environment verification pending. |
| Published results par linked Parent ko ek notification | Online assessments par notification flow tested. Offline result-import notification acceptance pending. |
| Mid-range Android par family home 3 seconds ke andar on 3G/4G | Mock responsive checks available hain. Measured handset/network test pending. |
| Daily encrypted off-site backups aur restore | Isolated restore passed. Off-site automation aur RPO 24h/RTO 4h ka measured proof pending. |

## Phase 2 · Automation, assessments aur learning

| Step | Current status | Implementation order |
| --- | --- | --- |
| **2.1 Biometric aur attendance automation** | Planned. Local class marks aur campus events available hain. | Pilot academy ka actual device model pick karein, verified adapter, enrollment mapping, duplicate/retry handling aur device status add karein. Do academies par unattended attendance test karein. |
| **2.2 Mail, alerts aur messaging** | In-app schedule/result alerts available hain. Live messaging evidence pending hai. | Brevo SMTP, eligible plans ke liye MSG91 WhatsApp, templates, consent/preferences, retries aur delivery history. Live 2Factor OTP rollout Phase 1 admission/authentication dependency hai. |
| **2.3 Faculty tools** | Timetable foundation available hai. | Visual scheduling, room conflicts, substitutes, class completion, DPP library/sharing, assignments/submissions aur doubts. Faculty ka daily workflow time measure karein. |
| **2.4 Online Exam aur Test** | Core flow implemented aur locally tested before phase gate. | School class/section model, advanced authoring requirements, real-network camera checks, longer reconnect scenarios aur 100+ timed attempt rehearsal. |
| **2.5 Learning aur progress** | Scoped material list, Student/Parent progress, weakness reports aur practice review available hain. | Learning library/revision planner, tag quality aur report coverage. Ask CohortOS attendance ke liye scoped database queries aur load checks. |
| **2.6 Academy operations** | Basic admissions pipeline, branding aur refunds available hain. | Advanced CRM, branch controls, finance reconciliation, verified custom domains aur document branding. |

### Assessment mein abhi kya usable hai

- Company Owner institute level par **Exam aur Test independently enable** kar sakta hai. Registration/management flow mein welcome credits adjustable hain. Faculty aur Super Admin balance dekh sakte hain.
- Faculty assigned batch ke liye timed paper schedule karti hai. Multiple question formats, personal Question Bank, subject/topic tags, answer key, marks aur negative marking available hain. Scheduled paper edit cutoff **start se 5 minutes pehle** hai.
- Student full-page paper deta hai. Autosave, reconnect retry, timer auto-submit aur scoring available hain. Final submission ya auto-submit par ek credit charge hota hai. Eligible roster ke liye balance kam ho to scheduling block hoti hai. Replays aur regrading dobara credit charge nahi karte.
- Test result aur answer sheet window close hone par available hote hain. Exam series Super Admin release karta hai. Consolidated marksheet PDF, answer review aur submitted/absent statuses available hain.
- Student/Parent dashboards mein separate Test/Exam progress, theme-based score candles with marks, linked-child switching, revision priorities, subject/topic breakdown aur mistake review mein **All papers**. Student exact topic practice khol sakta hai. Institute-wide ranking Super Admin ke paas hai. Faculty ka result scope uske papers aur assigned students tak hai.
- Optional live camera view ka local implementation available hai. Synthetic-camera checks hue hain. Real devices, separate networks aur production signaling ka verification pending hai. Camera stream ki recording save nahi hoti.
- **Verification limit** · Isolated suite mein 40 concurrent starts/saves/resumes, 20 duplicate-submit scenarios aur 20 timed expiries pass hue. Gate 2 ka 100+ learner test pending hai. Tab close hone par unsynced answers ki persistence abhi pending hai. Advanced authoring jaise LaTeX, reusable paper templates aur draft/approval flow ko acceptance list par rakhna hai.

**Gate 2** · Do academies par unattended biometric attendance, 100+ learners ka reliable timed exam aur Faculty ka class completion/DPP workflow measured **5–10 minutes** ke andar. In teen checks ka combined sign-off pending hai. [Assessment evidence](DEVELOPMENT-PROGRESS.md#exam-reconnect-and-concurrent-attempts) · [Phase gates](DEVELOPMENT-PLAN.md)

## Phase 3 · Commercial SaaS aur app handoff

| Step | Kya build karna hai | Key acceptance rule |
| --- | --- | --- |
| **3.1 Company website aur Owner portal** | Editable Basic, Standard, Premium plans. Per-student rate, first-month discounts, offers, public plan comparison, lead form, demo request aur assisted/self-serve signup. | Website aur admin ek hi published plan version aur quote dikhayen. Existing agreement ki rate history preserve ho. School/Academy/IIT-JEE institute ka onboarding record ek baar bane. |
| **3.2 Subscription, AutoPay aur credit packs** | Monthly bill, company Cashfree, invoice, mandate/AutoPay, manual fallback, renewal/grace period, purchase emails. Three configurable Exam/Test credit packages. | Company Owner rate set kare. V3 ka proposed daily-active-student billing method sign-off ke baad lock ho. Welcome gift normally 2,000 credits, owner-adjustable, first qualifying payment par one-time issuance. Paid credit pack sirf verified capture par add ho. |
| **3.3 Referral partner ledger aur payout** | Referral code/link, lead attribution, converted institutes, active student counts, configured commission %, monthly earnings, payout details aur audit. | Institute ka full subscription collection company ledger mein aaye. Eligible receipts se commission separately calculate ho. Manual approval, refund reversal aur duplicate-payout protection test ho. |
| **3.4 White label aur support** | Included academy subdomain, eligible custom domain, verified DNS/TLS, Premium mini website aur support-assisted setup. | Domain ek verified academy se bind ho. Support access time-limited aur audited ho. Domain aur institute data offboarding rules test ho. |
| **3.5 Optional extensions** | Advanced analytics, reports, custom roles, automation aur approved provider extensions. Optional OpenAI. | OpenAI default off. Company approval ke baad Institute Super Admin apni key manage kare. Attendance ke basic totals scoped local queries se aayen. |
| **3.6 App/API handoff** | Versioned OpenAPI, sample requests, authentication/session flows, permissions matrix aur web/mobile data parity tests. | App team same role rules aur API data use kare. Native app integration separate delivery hai. |

### Commercial rules jo implementation mein preserve karne hain

- **Institute tuition** · Student/Parent one-time installments pay karenge. Institute Super Admin Cashfree ya Razorpay choose karega aur direct payments confirm karega. Tuition mein AutoPay nahi rahega.
- **Company subscription** · Institute software bill company ko pay karega. Company Cashfree aur monthly invoice-based AutoPay Phase 3 mein hai. Institute tuition ledger se company invoice aur tax records alag rahenge.
- **Referral** · Example mein 3 converted institutes se ₹3,000 + ₹3,000 + ₹4,000 eligible subscription collections aaye. Company ka collection ₹10,000 hai. 10% par partner ka separate payable ₹1,000 hai. Actual calculation rate, eligible captured receipts, discounts aur reversals ke approved rules follow karegi.
- **Basic** · WhatsApp disabled. SMS ke liye institute ka apna 2Factor account. MSG91 WhatsApp eligible plans mein. Final prices, billing dates, discount/renewal rules, referral duration aur pilot size approvals pending hain.

Sources · [V3 commercial and release decisions](CohortOS-V3-Master.md) · [Assessment credit rules](DEVELOPMENT-PLAN.md#assessment-and-test-package-requirements)

## Ab se kaam kis order mein hoga

| Priority | Agla deliverable | Kab complete maanenge |
| --- | --- | --- |
| **1 · Abhi** | Attendance register aur Student/Parent totals. | Pending vs absent, holidays, cancelled classes, transfers aur multiple children ke test records par UI totals register se match karein. |
| **2** | Phase 1 result communication aur reports. | Offline CSV publish par one Parent notice, scoped exports, admission funnel aur authenticated Student/Parent flow pass ho. |
| **3** | Pilot hardening aur external dependencies. | Host routing, CI, off-site backups, restore timings, live SMS verification aur physical Android tests ka evidence ho. Provider credential availability par isolated payment verification close ho. Tab tak baaki independent tasks continue ho sakte hain. |
| **4** | Gate 1 pilot aur sign-off. | 30-day use, documented feedback aur acceptance checklist complete ho. |
| **5** | Phase 2 completion aur Gate 2. | Biometric pilot, real-network assessment checks, 100+ timed learners aur faculty workflow target ka evidence ho. |
| **6** | Phase 3 commercial rollout aur API handoff. | Ownership, billing, retries, referral reconciliation, white label aur API contracts end-to-end tested hon. |

Original v2 planning estimates Phase 1 ke liye 14–16 weeks, Phase 2 ke liye 12–14 weeks aur Phase 3 ke liye 12–16 weeks the. Ye original scope estimates hain. Remaining delivery dates pilot size, provider access aur release checks ke baad set hongi. [Original phase estimates](CohortOS-v2-build-plan.pdf.pdf)

## Verification snapshot

- `npm.cmd run check` passed. Ismein Prisma schema validation, API TypeScript check aur isolated Next.js production build shaamil hain.
- `npm.cmd run test:security` passed on isolated MariaDB. Evidence includes permissions, academy isolation, registration/import, fees/refunds, results, assessments, timetable edit, recipient scope aur attendance history.
- Latest timetable notice migration local XAMPP par applied hai. Prisma drift check mein difference nahi mila. Mocked Chrome checks 320 px aur 1280 px par passed hue, including edit, earlier start time, availability aur notification navigation.
- Is report ka snapshot current working tree ka hai. Git history present hai aur kuch recent changes uncommitted hain. Report banate waqt commit, push ya deployment nahi kiya gaya.

**Source baseline** · [Original v2 build plan](CohortOS-v2-build-plan.pdf.pdf) · [V2.1 amendments](V2.1-DECISIONS.md) · [V3 master](CohortOS-V3-Master.md) · [Development progress](DEVELOPMENT-PROGRESS.md) · [Changelog](CHANGELOG.md) · [UI standards](DESIGN-SYSTEM.md)
