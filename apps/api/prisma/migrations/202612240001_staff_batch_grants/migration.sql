CREATE TABLE `StaffBatchGrant` (
  `tenantId` VARCHAR(191) NOT NULL,
  `memberId` VARCHAR(191) NOT NULL,
  `batchId` VARCHAR(191) NOT NULL,
  PRIMARY KEY (`tenantId`, `memberId`, `batchId`),
  INDEX `StaffBatchGrant_tenantId_batchId_idx` (`tenantId`, `batchId`),
  CONSTRAINT `StaffBatchGrant_tenantId_memberId_fkey` FOREIGN KEY (`tenantId`, `memberId`) REFERENCES `Membership` (`tenantId`, `id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `StaffBatchGrant_tenantId_batchId_fkey` FOREIGN KEY (`tenantId`, `batchId`) REFERENCES `Batch` (`tenantId`, `id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
