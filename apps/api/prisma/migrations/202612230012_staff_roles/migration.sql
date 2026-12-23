CREATE TABLE `StaffRole` (
  `id` VARCHAR(191) NOT NULL,
  `tenantId` VARCHAR(191) NOT NULL,
  `name` VARCHAR(80) NOT NULL,
  `template` VARCHAR(40) NULL,
  `system` BOOLEAN NOT NULL DEFAULT false,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `StaffRole_tenantId_id_key` (`tenantId`, `id`),
  UNIQUE INDEX `StaffRole_tenantId_name_key` (`tenantId`, `name`),
  CONSTRAINT `StaffRole_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Tenant` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `RolePermission` (
  `roleId` VARCHAR(191) NOT NULL,
  `key` VARCHAR(60) NOT NULL,
  `scope` VARCHAR(20) NOT NULL DEFAULT 'OWN',
  PRIMARY KEY (`roleId`, `key`),
  CONSTRAINT `RolePermission_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `StaffRole` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `Membership` ADD COLUMN `staffRoleId` VARCHAR(191) NULL;
CREATE INDEX `Membership_tenantId_staffRoleId_idx` ON `Membership` (`tenantId`, `staffRoleId`);
ALTER TABLE `Membership` ADD CONSTRAINT `Membership_tenantId_staffRoleId_fkey` FOREIGN KEY (`tenantId`, `staffRoleId`) REFERENCES `StaffRole` (`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;
