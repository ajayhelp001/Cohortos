# Architecture and trust boundaries

## Observed on 2026-12-15

npm workspaces contain two applications. The local baseline is Node 24.14.1, npm 11.11.0, Next.js 15.5.29 and Prisma 6.19.3 with the MySQL connector targeting XAMPP MariaDB 10.4.32 per local setup. README Docker and port 3307 examples describe another setup.

- apps/web/app/page.tsx holds client state, role menus, tables, login, dialogs and settings. Tailwind uses academy theme variables. apps/web/next.config.mjs rewrites /backend/* to loopback NestJS.
- apps/api/src/access.ts handles identity and sessions. The API enforces exact write origins. Each two-hour session uses a random HttpOnly SameSite=Lax cookie, Secure in production. Only the digest is stored. Each request checks the user, session and current role grants.
- apps/api/prisma/schema.prisma separates global User from tenant Membership. Composite references constrain students, batches, GuardianLink and FacultyBatch. Student scope drives results and attendance. Batch scope drives resources. Platform listing and provisioning use a separate owner check.
- Administrative transactions write audit events. Integration records use AES-256-GCM and expose metadata. Provider names do not establish connectivity.

## Intended evolution

Keep a modular monolith. Extract tenant context and authorization first, then identity, admissions, academics, finance and communications. Separate role grants from membership, enrollment history from student identity and verification from guardian links. Keep global identity lookups narrowly scoped. Add tenant-aware storage and shared TypeScript contracts. Introduce a worker and Redis/BullMQ when asynchronous delivery requires them. Include tenant context, deduplication and retry tests.

Baseline the actual MariaDB schema against Prisma on a disposable copy before any migration. Preserve existing keys and references through a staged UUID mapping and reconciliation. Retain legacy enrollment references. Review migration SQL, restore procedure and rollback plan before rollout. Schema validation alone cannot establish live schema parity.

## Local foundation update

apps/api/src/security.ts provides asynchronous scrypt, exact origin validation and process-local login limits. Requests reserve capacity before hashing. Successful requests release it. Limits are 12 per IP/email and 120 per IP within ten minutes. A local reverse proxy can share an IP bucket across users. Distributed limits remain pending. Revocation is database-backed. See DATABASE-RECOVERY.md for the tested local baseline.

## Academy identity registry

PublicIdentity uses a UUID and unique public code. Its tenant-scoped foreign keys bind the counter and optional member. The API allocates the next number inside the owning transaction using an atomic database increment. Never rename issued codes, reset counters, delete issued identities or repurpose academy slugs. New user, membership, academy, batch and student creation paths use UUIDs. Existing relationships remain intact. Display name edits do not change the slug prefix. Public IDs are identifiers only and require a valid password and membership.

## Step 5 authentication

New students and guardians have separate pending identities. An academy, registered mobile and ID or email identify an activation. Password creation and mobile verification commit together. Mobile login requires exactly one verified match in the academy. Existing users verify or change their phone from Account security with their password and an OTP. Reset requires an already verified number and invalidates all sessions. TOTP enrollment survives reset.

The development OTP is visible in the requesting dialog. Only development or test with a loopback APP_ORIGIN is supported. Use isolated demo data only. Production refuses all OTP operations until a real delivery service is implemented. Never expose the local mock server publicly. Challenges are in memory for five minutes, with five attempts and replacement on reissue. Restarting the API invalidates them. Distributed deployments need shared challenges and rate limits.

Admins and platform owners enroll using a local QR or manual secret after password verification. Save the eight recovery codes on first setup. Seeds use authenticated encryption and recovery codes are hashed. Protect and back up INTEGRATION_KEY. Role switching changes the current session only. Extra faculty and parent grants require a tenant admin. Relations and teacher assignments are independent. Revoking an extra role terminates sessions using it.

Use npm run test:security for the disposable database suite including MFA smoke checks. No administrator enrollment against the actual workspace is required.

## Staff and enquiry boundaries

Staff membership grants access only to own intake records by default. Extra parent or faculty roles still require an explicit grant and scoped relationships. ENQ identities have no member and cannot authenticate. Composite keys enforce academy ownership for the creator, identity and student. Admission conditionally updates the unconverted enquiry within the student and guardian creation transaction. Any failure rolls back the link and ID increments. Follow-up dates are calendar dates and history timestamps are server-generated.

## Admissions

The academy admin submits a registration or confirms a validated import. The server checks the batch, creates pending accounts or resolves an existing verified parent by academy PID plus matching email, and commits identity counters, guardian links, optional enquiry conversion, enrollment history, installments and audit records together. Shared mobile numbers never identify a guardian for linking. Transfers close the old period and open the next one while preserving the student record. Historical dates missing before migration stay null.

GET /students and GET /students/:id use the same record scope as the workspace. Faculty profiles omit home address, birth date, contact details, guardians, fees and enrollment history. The digital ID is rendered from the scoped student ID, name, current batch and branding. It is a display card with no authentication privilege.

CSV headers are available in Students > Import CSV. Select exact batch names. A new guardian needs a distinct email, name and mobile. An existing verified guardian needs guardianId and guardianEmail. Use YYYY-MM-DD dates and a positive INR amount with up to two decimal places. The file limit is 600 KB and 500 rows. The API accepts up to 1 MB JSON for this route only. Preview and confirmation both validate rows. Correct all errors before committing. Imports allow one initial installment per row and profiles allow additional installments. Amounts are stored as paise. No receipt or payment state is inferred.

Student.photo stores a bounded JPEG data URL in the local database. Admin uploads are center cropped to 4:5 and re-encoded by the API. Photos and residential addresses are excluded from directory responses and faculty profiles. Academy admins, the student and linked parents can generate two-sided ID files locally. Treat downloaded cards and backups as private. Logo hosts must allow cross-origin image reads or the card uses an academy initial.

For private student profiles the API chooses a linked guardian with a verified number first, then a guardian with a registered number. It returns the chosen name and mobile in cardGuardian. Other guardian numbers are omitted. Faculty receive neither cardGuardian nor the personal contact fields. Both downloaded back images and PDFs contain personal contact data.
