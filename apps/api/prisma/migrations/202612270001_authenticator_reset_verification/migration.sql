ALTER TABLE `User` ADD COLUMN `totpResetRequired` BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE `AuthenticatorResetVerification` (
  `id` VARCHAR(191) NOT NULL,
  `tenantId` VARCHAR(191) NOT NULL,
  `targetUserId` VARCHAR(191) NOT NULL,
  `actorId` VARCHAR(191) NOT NULL,
  `method` VARCHAR(32) NOT NULL,
  `verifierName` VARCHAR(120) NOT NULL,
  `encryptedNotes` TEXT NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `AuthenticatorResetVerification_tenantId_createdAt_idx`(`tenantId`, `createdAt`),
  INDEX `AuthenticatorResetVerification_targetUserId_createdAt_idx`(`targetUserId`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
