CREATE TABLE `AcademyAdminSetup` (
  `id` VARCHAR(191) NOT NULL,
  `tokenHash` CHAR(64) NOT NULL,
  `tenantId` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `consumedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `AcademyAdminSetup_tokenHash_key`(`tokenHash`),
  INDEX `AcademyAdminSetup_userId_expiresAt_idx`(`userId`,`expiresAt`),
  INDEX `AcademyAdminSetup_tenantId_createdAt_idx`(`tenantId`,`createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
