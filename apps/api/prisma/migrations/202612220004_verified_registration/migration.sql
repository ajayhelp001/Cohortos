ALTER TABLE `User` MODIFY `email` VARCHAR(191) NULL;
ALTER TABLE `User` ADD COLUMN `mobileVerifiedAt` DATETIME(3) NULL;
UPDATE `User` SET `mobileVerifiedAt` = CURRENT_TIMESTAMP(3) WHERE `verified` = TRUE AND `mobile` IS NOT NULL;
CREATE TABLE `RegistrationDraft` (
  `id` CHAR(64) NOT NULL,
  `tenantId` VARCHAR(191) NOT NULL,
  `actorId` VARCHAR(191) NOT NULL,
  `payload` LONGTEXT NOT NULL,
  `studentPhone` VARCHAR(16) NOT NULL,
  `parentPhone` VARCHAR(16) NOT NULL,
  `studentCodeHash` CHAR(64) NOT NULL,
  `parentCodeHash` CHAR(64) NOT NULL,
  `triesLeft` INTEGER NOT NULL DEFAULT 5,
  `expiresAt` DATETIME(3) NOT NULL,
  `resendAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `RegistrationDraft_tenantId_expiresAt_idx` (`tenantId`,`expiresAt`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `Membership` ADD COLUMN `canAdmit` BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE `Membership` SET `canAdmit` = TRUE WHERE `role` = 'STAFF';
