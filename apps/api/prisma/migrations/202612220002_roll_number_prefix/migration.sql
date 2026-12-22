ALTER TABLE `Tenant` ADD COLUMN `rollPrefix` VARCHAR(6) NULL;
CREATE UNIQUE INDEX `Tenant_rollPrefix_key` ON `Tenant`(`rollPrefix`);
