CREATE TABLE `AcademyProfile` (
  `tenantId` VARCHAR(191) NOT NULL,
  `legalName` VARCHAR(160) NOT NULL,
  `address` VARCHAR(500) NOT NULL,
  `city` VARCHAR(100) NOT NULL,
  `state` VARCHAR(100) NOT NULL,
  `pincode` VARCHAR(6) NOT NULL,
  `phone` VARCHAR(10) NOT NULL,
  `email` VARCHAR(180) NOT NULL,
  `ownerName` VARCHAR(120) NOT NULL,
  `encryptedPan` TEXT NOT NULL,
  `encryptedGstin` TEXT NULL,
  `aadhaarLast4` VARCHAR(4) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`tenantId`),
  CONSTRAINT `AcademyProfile_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
