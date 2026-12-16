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

## 202612160001_academics

The migration creates Program from distinct academy and program names before adding the composite Batch foreign key. It adds AcademicYear, Subject and BatchSubject without synthesizing dates or enrollment changes. Rehearsed against an encrypted copy and an empty schema. For rollback, pause writes and export new records, restore the pre-migration backup to an isolated database with the matching application and Prisma client, compare original batch and enrollment IDs, and reconcile subsequent writes before an approved cutover. Do not overwrite the development database.
