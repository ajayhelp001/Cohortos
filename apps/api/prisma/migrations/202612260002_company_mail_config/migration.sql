CREATE TABLE `CompanyMailConfig` (
  `id` VARCHAR(16) NOT NULL,
  `smtpLogin` VARCHAR(254) NOT NULL,
  `encryptedKey` TEXT NOT NULL,
  `senderEmail` VARCHAR(254) NOT NULL,
  `senderName` VARCHAR(120) NOT NULL,
  `enabled` BOOLEAN NOT NULL DEFAULT FALSE,
  `testMailId` VARCHAR(191) NULL,
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `CompanyAuditEvent` (
  `id` VARCHAR(191) NOT NULL,
  `actorId` VARCHAR(191) NOT NULL,
  `action` VARCHAR(80) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `CompanyAuditEvent_createdAt_idx`(`createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
