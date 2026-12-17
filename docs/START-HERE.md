# CohortOS • Start here

[Project phases](DEVELOPMENT-PLAN.md) · [Product decisions](CohortOS-V3-Master.md) · [Test evidence](DEVELOPMENT-PROGRESS.md) · [UI rules](DESIGN-SYSTEM.md)

## 1. Local portals

Start XAMPP MariaDB on port 3306. From the repository root run `npm.cmd run dev`. Open [CohortOS](http://localhost:3000). The API listens on 127.0.0.1 port 4000. Use localhost for the web login so the browser origin matches the API.

These links fill the academy and demo ID in development. The session and server permissions decide access. Sign out before switching accounts or use separate browser profiles. All nine active fixture accounts use the local `DEMO_PASSWORD` in `apps/api/.env`. Copy only the value. Never place it in a link, screenshot or committed file. Changing this variable does not update existing accounts.

| Open login | Academy slug | Login ID | Additional step |
| --- | --- | --- | --- |
| [Company owner](http://localhost:3000/?academy=platform&portal=owner) | platform | owner@cohortos.test | OTP |
| [Institute admin](http://localhost:3000/?academy=demo&portal=admin) | demo | DEMO-AID-0001 | OTP |
| [Faculty](http://localhost:3000/?academy=demo&portal=faculty) | demo | DEMO-FID-0001 | Password |
| [Student](http://localhost:3000/?academy=demo&portal=student) | demo | DEMO-EID-0001 | Password |
| [Parent](http://localhost:3000/?academy=demo&portal=parent) | demo | DEMO-PID-0001 | Password |
| [Admissions staff](http://localhost:3000/?academy=demo&portal=staff) | demo | DEMO-SID-0001 | Activation pending. Use Create password with the registered mobile and choose a password. |
| [Apex admin](http://localhost:3000/?academy=apex&portal=admin) | apex | APEX-AID-0001 | OTP |
| [Apex faculty](http://localhost:3000/?academy=apex&portal=faculty) | apex | APEX-FID-0001 | Password |
| [Apex student](http://localhost:3000/?academy=apex&portal=student) | apex | APEX-EID-0001 | Password |
| [Apex parent](http://localhost:3000/?academy=apex&portal=parent) | apex | APEX-PID-0001 | Password |

In local demo mode use 123456 only when the dialog displays the demo notice. A live provider requires a fresh SMS. Keep recovery codes private. Production academy domains are a separate rollout.

### Passwords and SMS

- First login for pending users — select Create password, enter academy, user ID and registered mobile, request one OTP, then enter the code and set a password. Generate password fills both fields locally. Save it privately.
- Routine login — use ID or an unambiguous verified mobile and password. Forgot password uses a fresh OTP sent to the verified number.
- Signed in — open Account security and select Change password. Enter the current password. Saving revokes other sessions and browser trust without sending an SMS.
- Admin and platform owner — verify the mobile in Account security. When completing SMS sign-in on a personal device, optionally remember the browser for 30 days. A password is still mandatory. Use Forget under Sessions & remembered browsers before sharing a device. Normal sign-out keeps opted-in browser trust.
- The shared password controls are in [auth/password-fields.tsx](../apps/web/app/auth/password-fields.tsx). The dialog is in [auth/account-dialog.tsx](../apps/web/app/auth/account-dialog.tsx).

## 2. Where to customize

All UI paths below start in [apps/web/app](../apps/web/app). The page owns session, selected tab and dialog state. It passes data down as props. Children call callbacks to request an action.

| Change | Open this file | What to look for |
| --- | --- | --- |
| Page composition | [page.tsx](../apps/web/app/page.tsx) | Home, renderTab, load, refresh |
| Login and demo shortcuts | [auth/login.tsx](../apps/web/app/auth/login.tsx) and [auth/demo-portals.ts](../apps/web/app/auth/demo-portals.ts) | Login, onSuccess, portalDefaults |
| OTP, recovery, sessions | [auth/account-dialog.tsx](../apps/web/app/auth/account-dialog.tsx) | OtpPrompt, Access |
| Role menus and icons | [workspace/navigation.ts](../apps/web/app/workspace/navigation.ts) | roles, menus, icons. Server access is checked independently. |
| Sidebar, mobile menu and top bar | [workspace/workspace-frame.tsx](../apps/web/app/workspace/workspace-frame.tsx) | WorkspaceFrame, navigate, create, children |
| Search and page actions | [workspace/quick-menu.tsx](../apps/web/app/workspace/quick-menu.tsx), [page-header.tsx](../apps/web/app/workspace/page-header.tsx) | Search commands and per-role actions |
| Academic years, programs and subjects | [academics/academic-setup.tsx](../apps/web/app/academics/academic-setup.tsx), [setup-dialog.tsx](../apps/web/app/academics/setup-dialog.tsx) | Catalogue, batch subject filter, SetupDialog |
| Dashboard | [dashboard/charts.tsx](../apps/web/app/dashboard/charts.tsx), [academy-overview.tsx](../apps/web/app/dashboard/academy-overview.tsx), [role-overview.tsx](../apps/web/app/dashboard/role-overview.tsx) | Activity, Distribution, summary sections |
| Results, attendance and batch tables | [workspace/records-panel.tsx](../apps/web/app/workspace/records-panel.tsx) | tab, data, query, setQuery |
| New student, batch or academy | [admissions/record-dialog.tsx](../apps/web/app/admissions/record-dialog.tsx) | kind, batches, lead, onDone, onClose |
| Staff and enquiries | [admissions/intake.tsx](../apps/web/app/admissions/intake.tsx) | staff, admit |
| Student profile and ID | [students/directory.tsx](../apps/web/app/students/directory.tsx), [student-card.tsx](../apps/web/app/students/student-card.tsx) | StudentDetails, IdentityCard, portrait and admission fields in this folder |
| Branding and integrations | [settings/settings-page.tsx](../apps/web/app/settings/settings-page.tsx), [brand-colors.tsx](../apps/web/app/settings/brand-colors.tsx), [sms.tsx](../apps/web/app/settings/sms.tsx) | Draft branding, preview, provider form |
| Common components | [shared](../apps/web/app/shared) | field, feedback, panel, select-field, use-dialog-motion |
| Colors, types and API client | [shared/theme.ts](../apps/web/app/shared/theme.ts), [types.ts](../apps/web/app/shared/types.ts), [request.ts](../apps/web/app/shared/request.ts) | base, brandTheme, Session, Data, api |

### Example change

To add a summary to the academy dashboard, edit `dashboard/academy-overview.tsx`. Reuse the shared Panel and its props. The existing `data` and `navigate` props supply the value and action.

```tsx
<Panel
  title="Students"
  subtitle="Current enrollment"
  action={<button onClick={() => navigate('Students')}>View directory</button>}
>
  {data.counts.students}
</Panel>
```

Use the academy Branding screen for per-institute colors. Use `apps/web/tailwind.config.ts` for shared motion tokens. Keep globals.css limited to Tailwind directives.

## 3. API and database

Follow a request from `shared/request.ts` through the Next rewrite in `apps/web/next.config.mjs` to [apps/api/src](../apps/api/src).

| File | Responsibility |
| --- | --- |
| main.ts | Bootstrap, controllers, request limits and origin |
| access.ts, security.ts, sms.ts | Authentication, permissions, sessions, OTP and provider selection |
| workspace.controller.ts, dashboard.ts | Session, role-scoped workspace, public branding and chart counts |
| settings.controller.ts | Branding writes and integration configuration |
| academics.controller.ts | GET and POST /academics, academy admin only |
| management.controller.ts | Academy and batch creation |
| controller-utils.ts | Shared validation, academy guard, branding projection and audit |
| admissions.ts, intake.ts, identities.ts | Students, fees, enquiries, staff and public IDs |

Schema and reviewed migrations live in [apps/api/prisma](../apps/api/prisma). Never reset or reseed an existing database to test a change. Run `npm.cmd run check` and `npm.cmd run test:security` from the root. Use the isolated test database for write scenarios. Verify affected screens at 320, 375, 768, 1024 and 1440 px.

## 4. Set up the academic year

1. Sign in as an institute Super Admin and open Academic setup.
2. Add an academic year with a name and start and end dates. The end must follow the start.
3. Check Programs. Existing batch program names are already listed. Add a missing program here or while creating a batch.
4. Add subjects such as Physics, Chemistry and Mathematics once per institute.
5. Use Assign subject to choose a year, batch and subject. Repeat for the other subjects. Search the resulting list by year, program, batch or subject.

For example, assigning Physics to an existing batch in 2026–27 leaves earlier years and enrollment IDs unchanged. Setup currently supports adding and viewing records. Editing, removal, teaching assignments and scheduling are separate work.

## 5. Deactivate or restore a student

Institute Super Admin → Students → All students → open a student → Deactivate student. Choose a reason and confirm. Contact the company with the academy slug and student ID for restoration.

Company Owner → Inactive students → search by institute, slug, student or ID → Reactivate → confirm. The student signs in again or completes activation. Existing sessions stay revoked.

UI files are students/directory.tsx, students/student-status-dialog.tsx and students/inactive-students.tsx. The API is apps/api/src/student-status.controller.ts.

## 6. Faculty management

1. In the institute admin portal, open Academic setup and link each subject to its batch and academic year.
2. Open Faculty and select Add faculty. Enter the name, unique email and registered mobile. Share the issued FID and academy slug privately.
3. The teacher chooses Create password on the login screen, verifies the registered mobile and sets a password. Future routine logins use FID or an unambiguous verified mobile and password.
4. Expand the faculty profile. Select Assign subject, then year, batch and subject. Only existing curriculum combinations appear.
5. To reassign, remove the old assignment with confirmation and assign the replacement. Check for separate Batch access entries. These legacy links allow roster access across years until removed. Multiple assignments may allow the same batch.
6. The teacher dashboard shows My teaching assignments. Only current assignments (inclusive dates in IST) and explicit batch-wide links grant access to a batch roster. A future or expired assignment stays visible for reference.

UI code lives in [faculty](../apps/web/app/faculty). The [controller](../apps/api/src/faculty.controller.ts) handles registration and assignments. The shared facultyBatches filter in admissions.ts also scopes workspace queries.

## 7. Weekly timetable

1. The institute Super Admin sets up the year, batch and subject in Academic setup, then links a teacher in Faculty. An old batch-only grant cannot be used to schedule a subject.
2. Open Timetable and choose Schedule class. Select the teaching assignment and first class date. All times are IST. Uncheck Repeat for a single period or enter an inclusive end date within the academic year. The weekday follows the first class.
3. Use the date field, previous or next week, Today or day buttons. Counts exclude cancelled periods and holidays. Admin search matches teacher, batch, subject or year.
4. Cancel class pauses just one occurrence and keeps its slot reserved. Restore class reverses it. End series releases all slots from the selected occurrence onward. For a final or single occurrence use Remove slot. To change a recurring time, end the series from the affected date and schedule a replacement.
5. Add holiday closes an entire institute date. Remove holiday resumes the schedule while keeping separate cancellations. Past calendar dates are read-only.
6. Teachers see their own periods. Students see their current batch. Parents can select an active linked child. Calendar navigation is a schedule view, not attendance evidence.

The API uses GET and POST /timetable. The week starts Monday. The backend stores a weekly rule and dated exceptions. See [controller](../apps/api/src/timetable.controller.ts), [date and locking helpers](../apps/api/src/calendar.ts) and [web components](../apps/web/app/timetable).

Select the month heading to browse dates. A dot on mobile marks a day with scheduled classes. Upcoming classes shows the next available occurrence per assignment slot from the current IST time, independent of the week being viewed. Tap a row to open that day. Reopen the timetable or refocus the window to refresh. Only institute admins publish classes.

## 8. Class attendance

1. Schedule a class in Timetable. Open Attendance > Class register and select its date in IST. The roster follows batch membership at the class start. For example, after a transfer at noon the 9 am class uses the old batch and a 2 pm class uses the new one.
2. The institute administrator or the assigned teacher can mark students once the class starts. Choose Present or Absent. Leave unconfirmed entries Pending. Save changes before navigating away.
3. For bulk entry, select Import CSV or Excel. Use the first sheet of an XLSX file or a comma-separated UTF-8 CSV. Use the student IDs shown in the register. Example with fictional IDs

~~~csv
Student ID,Status
ABC-EID-0001,Present
ABC-EID-0002,Absent
~~~

Limit each file to 500 rows and 1 MB. Review highlighted changes. Fix all reported rows before importing. Only changed marks are sent when saved. Omitted students keep their existing status.
4. To correct a saved mark, select its replacement, enter a reason and save. Use History to review prior versions. If another person saved the same entry first, discard the stale draft and refresh.
5. Students see their own daily summary. Parents get a separate summary per linked child with classes. The percentage is present divided by present plus absent. Pending entries stay outside the denominator. Campus activity retains the separate check-in and check-out list.

### Where to edit attendance

| Change | File |
| --- | --- |
| Screen routing | [page.tsx](../apps/web/app/page.tsx) |
| Date, class and campus tabs | [attendance.tsx](../apps/web/app/attendance/attendance.tsx) |
| Mark buttons, drafts, save and correction history | [register.tsx](../apps/web/app/attendance/register.tsx) |
| Daily bar and child cards | [summary.tsx](../apps/web/app/attendance/summary.tsx) |
| Status labels, types and percentages | [model.ts](../apps/web/app/attendance/model.ts) |
| Spreadsheet parsing and row validation | [import-marks.ts](../apps/web/app/attendance/import-marks.ts) |
| API validation, revisions and audit | [attendance.controller.ts](../apps/api/src/attendance/attendance.controller.ts) |
| Teacher scope, enrollment dates and family visibility | [roster.ts](../apps/api/src/attendance/roster.ts) |
| ClassMark table | [migration.sql](../apps/api/prisma/migrations/202612160005_class_marks/migration.sql) |

GET /class-attendance accepts date and optional lessonId. POST /class-attendance accepts date, lessonId, an optional correction reason and changed rows carrying id, version, status and source. A correction requires a reason. The server derives the institute and actor from the session.

## 9. Tuition and gateway setup

Students > student profile > Installments shows scheduled, paid, remaining and overdue amounts. Only the Institute Super Admin can use Record payment. Enter the amount actually received and a unique cash receipt or bank transaction reference. A reference applies to one installment. Check the history before retrying a failed request. Family views omit transaction references.

Settings > Integrations > Tuition payment gateway stores a single encrypted sandbox configuration. Use test credentials only. Saving replaces that sandbox slot. Older generic records remain unused. No online payment or AutoPay is enabled.

- [Installment card and confirmation](../apps/web/app/tuition/fee-card.tsx)
- [Gateway selector](../apps/web/app/settings/tuition-gateway.tsx)
- [Manual collection API](../apps/api/src/tuition/tuition.controller.ts)
- [Credential storage](../apps/api/src/settings.controller.ts)
- [Scoped student balances](../apps/api/src/admissions.ts)

### Correct an installment

In the student profile, select Edit to correct the due date or scheduled amount. Give a reason. The revised amount must cover every payment already received. Only an Institute Super Admin can edit installments or delete an unpaid installment. Delete asks for confirmation, archives the original entry and frees its date for a replacement. If another user changes the balance, reopen the profile before retrying.

Payment history appears below the installments for the Institute Super Admin, the student and linked parents. It shows the latest received payments first, with amount, method, IST timestamp, current installment due date and payment ID. The cash receipt or bank reference stays private to the administrator.

- [Edit and delete dialog](../apps/web/app/tuition/revise-installment.tsx)
- [Payment history](../apps/web/app/tuition/payment-history.tsx)
- [Types and calculations](../apps/web/app/tuition/installment.ts)

## 10. Fee overview and register

- On individual student registration, enter the total fee and select the first due date. The first installment starts at the full amount. Reduce it before adding the next installment to fill in the unallocated balance. All dates must be distinct and the sum must match the fee. Existing imports may still have no schedule.
- The current total is the sum of active installments. Editing or deleting an installment changes the total. Confirmed payments reduce the balance. Only the unpaid portion of a past installment is overdue. Today follows IST.
- Dashboard > Fee overview shows totals for active students across all due dates. Use the tabs to preview five matching rows. Recent collections orders installments by their latest receipt. Received is cumulative for that installment.
- Management > Fees lets the Institute Super Admin search by name, ID or batch, filter status and due dates, and export every matching row as CSV. Date filters use installment due dates, not receipt dates. The register excludes deactivated students and archived installments. It is an operational view of active students.
- Click the eye icon to manage an installment in a centered dialog. Click a student name to open the profile and see contact details. Back to fees preserves filters. Open a profile to set up missing installments.
- My profile opens the student record directly. My children opens a single linked child directly. Two or more active children show the searchable list.

### Fee module file map

| Responsibility | File |
| --- | --- |
| Institute-scoped totals, search, filtering and pagination | [register.ts](../apps/api/src/tuition/register.ts) |
| Dashboard and sidebar register | [fees.tsx](../apps/web/app/tuition/fees.tsx) |
| Amount cards and collection progress | [fee-totals.tsx](../apps/web/app/tuition/fee-totals.tsx) |
| Responsive rows and actions | [fee-table.tsx](../apps/web/app/tuition/fee-table.tsx) |
| Filters and CSV generation | [report.ts](../apps/web/app/tuition/report.ts) |
| Registration fee allocation | [admission-fields.tsx](../apps/web/app/students/admission-fields.tsx) |
| Student and guardian routing | [directory.tsx](../apps/web/app/students/directory.tsx) |

### Payment receipts

The document icon beside the eye appears once a payment is confirmed. Select the payment in the preview if the installment has multiple receipts. Each partial payment has its own institute-specific receipt number. Download PDF saves an A4 payment receipt. Students and linked parents open the same receipt from Payment history. This is a payment acknowledgement, not a separate tax invoice.

Payment amount, installment total, balance after payment, due date, institute and student identity are captured at collection. Older records use the names available at migration and reconstruct fee amounts from recorded revisions. Payment references stay private to the administrator.

- [Installment popup](../apps/web/app/tuition/fee-dialog.tsx)
- [Receipt preview](../apps/web/app/tuition/receipt-preview.tsx)
- [PDF download](../apps/web/app/tuition/receipt-pdf.ts)
