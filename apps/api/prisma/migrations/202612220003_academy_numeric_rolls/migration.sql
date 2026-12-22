-- Legacy public IDs remain unchanged. New student rolls may repeat in separate academies.
DROP INDEX `PublicIdentity_code_key` ON `PublicIdentity`;
DROP INDEX `Tenant_rollPrefix_key` ON `Tenant`;
ALTER TABLE `Tenant` DROP COLUMN `rollPrefix`;
