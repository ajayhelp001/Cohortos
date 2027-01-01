CREATE TABLE `CompanyBillingPeriod` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `tenantId` VARCHAR(191) NOT NULL,
  `month` CHAR(7) NOT NULL,
  `basisJson` LONGTEXT NOT NULL,
  `amountPaise` INTEGER NOT NULL,
  `offerCode` VARCHAR(32) NULL,
  `closedById` VARCHAR(191) NOT NULL,
  `closedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `CompanyBillingPeriod_tenantId_month_key` (`tenantId`, `month`),
  INDEX `CompanyBillingPeriod_closedAt_idx` (`closedAt`),
  CONSTRAINT `CompanyBillingPeriod_amount_check` CHECK (`amountPaise` >= 0)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
