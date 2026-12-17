# CohortOS product requirements

The v2 plan (pages 1–7) defines scope. V2.1 replaces routine OTP with activation and password login. See ../AGENTS.md for mandatory identity, safety and delivery rules.

| Workspace | Phase 1 acceptance |
| --- | --- |
| Super Admin | Owner provisions academies. Authorized admins configure identity, branding, academic and fee rules, permissions, provider credentials, flags and audit access. Accountant, receptionist and exam coordinator receive only their assigned functions. |
| Faculty | Assigned batches, one-tap class completion, syllabus progress, materials, announcements and leave. Avoid duplicate attendance and marks entry. |
| Student | Own timetable, attendance, published results, materials, fees and digital ID. |
| Parent | Switch verified children, view calendars and results, pay fees, retrieve receipts and read announcements in English or Hindi. |

## End-to-end requirements

The [integration specification](INTEGRATIONS.md) defines provider choices, operator access, setup fields, connection states and verification requirements for every academy.

1. Resolve academy subdomain and display its branding and welcome message before login. Authorize role selection and device logout. Enforce backend entitlements even when navigation is hidden.
2. Track enquiries and follow-ups. Confirm admission once to allocate permanent IDs, create or safely link accounts and guardians, enroll in a batch, schedule fees and issue an ID card. Provide scoped directories, CSV import, search and a student 360 profile with historical enrollments.
3. Model branches, sessions, courses, subjects, topics, faculty assignments, weekly timetable and holidays. Import attendance CSV/Excel with manual fallback, daily summaries and absence alerts.
4. Handle installments, discount approval, cash/UPI/bank entries, academy-specific Cashfree or Razorpay, PDF receipts, dues and reminders. Prevent duplicate receipts on webhook retries.
5. Preview and validate result imports by ID, isolate bad rows, review subject marks and ranks, publish scorecards and notify once. Support in-app announcements, one WhatsApp and one SMS provider, templates, opt-out and delivery records.
6. Export scoped CSV/PDF reports for collections, dues, monthly attendance, batch results, student progress and admission funnel.

Plan for weak connectivity, consent for minors, retention, access records, migration reconciliation and support. Review privacy, tax and messaging requirements before launch. Provider onboarding and qualified compliance review remain external dependencies.
