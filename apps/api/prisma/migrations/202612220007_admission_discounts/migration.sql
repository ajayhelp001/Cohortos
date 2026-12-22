ALTER TABLE `Student` ADD COLUMN `listFeePaise` INTEGER NULL,
  ADD COLUMN `discountPaise` INTEGER NULL,
  ADD COLUMN `netFeePaise` INTEGER NULL,
  ADD COLUMN `discountReason` VARCHAR(200) NULL;
CREATE TABLE `AdmissionDiscountRequest` (
  `id` VARCHAR(191) NOT NULL,
  `tenantId` VARCHAR(191) NOT NULL,
  `requesterId` VARCHAR(191) NOT NULL,
  `approverId` VARCHAR(191) NULL,
  `batchId` VARCHAR(191) NOT NULL,
  `studentMobileHash` CHAR(64) NOT NULL,
  `listFeePaise` INTEGER NOT NULL,
  `discountPaise` INTEGER NOT NULL,
  `reason` VARCHAR(200) NOT NULL,
  `status` VARCHAR(16) NOT NULL DEFAULT 'PENDING',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `decidedAt` DATETIME(3) NULL,
  `consumedAt` DATETIME(3) NULL,
  `studentId` VARCHAR(191) NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `AdmissionDiscountRequest_tenantId_status_createdAt_idx` (`tenantId`,`status`,`createdAt`),
  INDEX `AdmissionDiscountRequest_tenantId_requesterId_status_idx` (`tenantId`,`requesterId`,`status`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
