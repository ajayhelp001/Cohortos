CREATE TABLE `CompanyInvoiceDraft` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `tenantId` VARCHAR(191) NOT NULL,
  `billingPeriodId` VARCHAR(191) NOT NULL,
  `month` CHAR(7) NOT NULL,
  `academyName` VARCHAR(191) NOT NULL,
  `subtotalPaise` INTEGER NOT NULL,
  `currency` CHAR(3) NOT NULL DEFAULT 'INR',
  `status` VARCHAR(16) NOT NULL DEFAULT 'REVIEW',
  `createdById` VARCHAR(191) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `CompanyInvoiceDraft_billingPeriodId_key` (`billingPeriodId`),
  UNIQUE INDEX `CompanyInvoiceDraft_tenantId_month_key` (`tenantId`, `month`),
  INDEX `CompanyInvoiceDraft_createdAt_idx` (`createdAt`),
  CONSTRAINT `CompanyInvoiceDraft_subtotal_check` CHECK (`subtotalPaise` >= 0)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
