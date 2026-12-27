# Local database recovery and migrations

Use PowerShell from D:\cohortos with Node 24, existing npm workspaces and XAMPP MariaDB. Start MySQL in XAMPP. The existing development database is cohortos on loopback port 3306. The scripts default to D:\xampp\mysql\bin. Set XAMPP_MYSQL_BIN to a trusted equivalent directory if it moves. No additional Windows service is installed.

## Routine checks

| Command | Effect |
| --- | --- |
| npm.cmd run db:drift | Compare the configured database with the Prisma model. Exit 2 means drift, 1 means command failure. |
| npm.cmd run db:backup | Read local InnoDB data in one transaction, compress and encrypt it, check decryption and publish a timestamped backups/*.enc file. Avoid concurrent DDL. |
| npm.cmd run db:verify | Restore the latest authenticated snapshot in a temporary loopback MariaDB instance, compare ordered dumps, check Prisma parity, replay migrations in a fresh database and check migration status on the recovery copy. |
| npm.cmd run test:security | Repeat recovery plus API tests. Only the fresh disposable schema receives demo fixtures and test writes. |
| npm.cmd run check | Validate Prisma, type-check the API and run a separate frontend build. |

The first backup generates .private/backup.key. This key is required for every restore. Keep an independent protected copy away from the snapshots and retain the original integration encryption key in a separate secrets store. Never upload these files, commit credentials or share SQL dumps. The local key and backup currently share a machine. Restrict folder permissions and configure independent off-site storage before pilot. The SQL dump excludes server accounts, configuration and external assets. The in-memory tools target the current small local database and cap SQL at 128 MiB.

The checker validates the database directory before any restore. It creates a random .restore-* directory under the project and cleans up its own temporary instance. An interrupted run can leave sensitive files. Protect these until the instance is confirmed stopped. Restore testing does not replace live data. In a real recovery, preserve the damaged database, restore to a separate persistent instance, validate row data, credentials, permissions and migrations, then plan an authorized cutover with rollback. The automated checker removes its disposable copy.

## Baseline status

On 15 December 2026 the existing 12-table XAMPP database was backed up and rehearsed on a disposable copy. The baseline 00000000000000_baseline was marked applied on the local database. Migration 202612150001_public_identities then added IdentityCounter and PublicIdentity. The database now has 15 tables including Prisma migration metadata. Do not resolve the baseline again on this installation. Use the local backup from before migration for upgrade rehearsals and a post-migration backup for current recovery. Do not reset, push or seed this database.

For subsequent changes create and review incremental SQL on a separate development copy, test it against a restored snapshot, verify a rollback plan and use migrate deploy for reviewed releases. The verifier compares the raw snapshot before applying pending migrations to its temporary recovery copy and checking the resulting schema. Rehearse upgrades separately before updating that baseline. Preserve all legacy identifiers. Keep migration files with the project under version control.

## Remaining operational work

No automated daily schedule or off-site replication is active. Measure the 24-hour RPO and four-hour RTO against a real recovery drill. No source-control metadata was found in this workspace. Preserve original repository history when connecting this working copy.

## Company Owner authenticator lost with all backup codes

Use `scripts/recover-owner-offline.mjs` only when the Company Owner cannot use the authenticator or any offline backup code. This is a server operator procedure, not a support-panel action. Do not run it for an Academy Admin or Partner. Its default mode is read-only; `--apply` changes the account.

1. Verify the Owner out of band. Record a case JSON file readable only by the operator with exactly `caseId`, `ownerEmail`, `verifiedBy`, `approvedBy`, `method` and `notes`. Use two distinct reviewers. `method` is `VIDEO_CALL`, `DOCUMENT_CHECK` or `REGISTERED_MOBILE_CALLBACK`. Record what was checked without storing full identity-document numbers.
2. Take a fresh encrypted database snapshot and verify its restore separately. Keep the original `.private/backup.key` and `INTEGRATION_KEY` available through protected secret storage. The script verifies the snapshot authentication and that it contains account/session tables; it requires a snapshot less than one hour old. It does not replace a restore drill or prove the snapshot came from the intended server.
3. Supply `DATABASE_RECOVERY_URL` through a protected operator environment. It must use a different database principal than `DATABASE_URL` and point to the same database. From the project root run `node scripts/recover-owner-offline.mjs --case-file <protected-case.json> --backup <fresh-backup.enc>` and review the dry-run result. Use `--apply` with the same arguments only after the case and backup have been reviewed. The optional `--output-dir` must be an operator-only directory; by default the script uses `.private/owner-recovery-cases`.
4. The apply transaction clears the Owner authenticator and old recovery codes, revokes all sessions and challenges, requires fresh enrollment and writes `OWNER_RECOVERY_OFFLINE:<case digest>` to the Company audit log. The case details are encrypted with `INTEGRATION_KEY` into a protected `.enc` file. A one-use bridge code is written to a protected `.code` file, never to terminal output. Deliver it to the verified Owner through a separate trusted channel. The Owner signs in with the existing password and bridge code, enrolls a new authenticator and saves the replacement recovery codes.
5. Check the audit entry, Owner access and fresh recovery-code storage. Retain the encrypted case evidence under the incident retention policy. Remove the plaintext case and bridge-code files after the Owner confirms enrollment. A used case ID/digest cannot reset the account again.

If the procedure exits after creating output files but before reporting success, inspect the audit entry and Owner account state before retrying. Do not assume an interrupted transaction committed or repeat the same case automatically.

## 202612160001_academics

The migration creates Program from distinct academy and program names before adding the composite Batch foreign key. It adds AcademicYear, Subject and BatchSubject without synthesizing dates or enrollment changes. Rehearsed against an encrypted copy and an empty schema. For rollback, pause writes and export new records, restore the pre-migration backup to an isolated database with the matching application and Prisma client, compare original batch and enrollment IDs, and reconcile subsequent writes before an approved cutover. Do not overwrite the development database.

## 2026-12-22 - Least-privilege local XAMPP configuration

MariaDB listens on 127.0.0.1:3306. The authorized Windows MySQL service restart applied the binding in D:\xampp\mysql\bin\my.ini. Apache was not listening on ports 80 or 443, and the XAMPP phpMyAdmin alias is restricted with Require local. The local database administrator remains reserved for maintenance. The API rejects root, passwordless connections, mismatched principals and grants beyond its required schema-scoped data privileges in every runtime mode.

| Local role | Purpose | Permissions |
| --- | --- | --- |
| cohortos_app | API runtime, ordinary application writes | SELECT, INSERT, UPDATE, DELETE on cohortos only |
| cohortos_migration | Explicit reviewed migration deployment | Schema-scoped data and migration DDL privileges; no global privileges or grant option |
| cohortos_backup | Encrypted logical backups | SELECT and SHOW VIEW on cohortos only |

Runtime credentials are in apps/api/.env. The separate maintenance/backup credentials are in .private/database-roles.env and are never loaded by the API. These files and .private/backup.key use protected Windows ACLs. Ownership and authorized current user, system and administrator access are retained. Do not copy these files into an archive or share their contents. Existing keys and encrypted integration records remain usable.

For this installation, the application roles are provisioned and the migrations are current. Use `npm run db:deploy` for reviewed migrations, `npm run db:backup` for read-only encrypted backups, `npm run db:drift` for schema parity and `npm run test:security` for isolated restore and API testing. The latter creates a separate restricted runtime principal in its disposable database. For a new XAMPP installation, generate the protected environment with `npm run setup:env`, create an empty cohortos schema through the authorized local database administrator, supply a temporary local root connection in the shell's DATABASE_ADMIN_URL environment variable, then run `npm run db:provision` and `npm run db:deploy`. Remove the temporary administrator environment variable afterwards. Do not reset, push or seed an existing installation. The provisioner supports an empty schema, snapshots an existing populated schema before the switch and verifies separate role connections.

During the first service restart the existing MariaDB system grant table mysql.db reported corruption and the new schema grants were unavailable. MariaDB subsequently performed automatic recovery and created its original db.MAD recovery artifact. CHECK TABLE returned OK, the original recovery artifact was copied byte-for-byte to a protected local file, and only the new dedicated role grants were reapplied. A second graceful service restart confirmed the three grants persisted and the table remained healthy. No application data table was repaired or reset. Preserve the original recovery artifact and encrypted application snapshots; the root account and other existing local accounts were not altered.

## Production credential preparation

Run `npm run setup:production-env` immediately before provisioning a clean production environment. It creates an ignored, protected .private/production.env with fresh independent cryptographically random JWT_SECRET and INTEGRATION_KEY, mock flags disabled and explicit placeholders for the private limited database connection and HTTPS origin. It refuses to overwrite existing output. Populate those deployment-specific values in a protected secret store. Provision a separate migration identity and backup identity in the hosted database and run reviewed migrations with the migration credential. Keep the production API database private and block public phpMyAdmin access. Do not copy local demo data or development encryption keys into production. Rotating an integration key in an existing populated production database requires an authorized re-encryption/cutover procedure, because stored ciphertext depends on the original key. Production hosting and key rotation verification remain deployment work.

Use a reviewed Git source archive (`git archive --worktree-attributes HEAD` after checking the release commit) instead of zipping the workspace. Git ignore and export-ignore protect .env, private directories, raw SQL dumps and backup archives while retaining version-controlled migration SQL. The archive check verifies the file list without writing an exported archive. Never copy secrets from an earlier history into a release.
