CREATE TABLE `CompanyBillingProfile` (
  `id` VARCHAR(32) NOT NULL PRIMARY KEY,
  `legalName` VARCHAR(191) NOT NULL,
  `address` VARCHAR(500) NOT NULL,
  `stateCode` CHAR(2) NOT NULL,
  `gstin` VARCHAR(15) NULL,
  `sac` VARCHAR(8) NULL,
  `invoicePrefix` VARCHAR(12) NOT NULL,
  `updatedById` VARCHAR(191) NOT NULL,
  `updatedAt` DATETIME(3) NOT NULL
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
