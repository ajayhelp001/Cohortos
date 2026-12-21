CREATE TABLE `BatchTerm` (
  `tenantId` VARCHAR(191) NOT NULL,
  `yearId` VARCHAR(191) NOT NULL,
  `batchId` VARCHAR(191) NOT NULL,
  `startsOn` DATE NOT NULL,
  `endsOn` DATE NOT NULL,
  PRIMARY KEY (`tenantId`, `yearId`, `batchId`),
  INDEX `BatchTerm_tenantId_batchId_idx` (`tenantId`, `batchId`),
  CONSTRAINT `BatchTerm_tenantId_yearId_fkey` FOREIGN KEY (`tenantId`, `yearId`) REFERENCES `AcademicYear` (`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `BatchTerm_tenantId_batchId_fkey` FOREIGN KEY (`tenantId`, `batchId`) REFERENCES `Batch` (`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
