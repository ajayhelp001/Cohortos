CREATE TABLE `PartnerAccount` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `code` VARCHAR(24) NOT NULL,
  `encryptedMobile` TEXT NOT NULL,
  `mobileLast4` CHAR(4) NOT NULL,
  `encryptedPan` TEXT NOT NULL,
  `panLast4` CHAR(4) NOT NULL,
  `encryptedPayoutName` TEXT NOT NULL,
  `encryptedBankAccount` TEXT NOT NULL,
  `bankAccountLast4` CHAR(4) NOT NULL,
  `encryptedIfsc` TEXT NOT NULL,
  `encryptedUpi` TEXT NULL,
  `active` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `PartnerAccount_userId_key`(`userId`),
  UNIQUE INDEX `PartnerAccount_code_key`(`code`),
  INDEX `PartnerAccount_active_createdAt_idx`(`active`,`createdAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `PartnerAccount_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `PartnerSetup` (
  `id` VARCHAR(191) NOT NULL,
  `tokenHash` CHAR(64) NOT NULL,
  `partnerId` VARCHAR(191) NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `consumedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `PartnerSetup_tokenHash_key`(`tokenHash`),
  INDEX `PartnerSetup_partnerId_createdAt_idx`(`partnerId`,`createdAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `PartnerSetup_partnerId_fkey` FOREIGN KEY (`partnerId`) REFERENCES `PartnerAccount`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
