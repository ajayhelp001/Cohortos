CREATE TABLE `AdmissionWorkDraft` (
  `id` VARCHAR(191) NOT NULL,
  `tenantId` VARCHAR(191) NOT NULL,
  `ownerId` VARCHAR(191) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `batchId` VARCHAR(191) NULL,
  `payload` LONGTEXT NOT NULL,
  `discountRequestId` VARCHAR(191) NULL,
  `status` VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  `completedStudentId` VARCHAR(191) NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `AdmissionWorkDraft_discountRequestId_key` (`discountRequestId`),
  INDEX `AdmissionWorkDraft_tenantId_status_updatedAt_idx` (`tenantId`,`status`,`updatedAt`),
  INDEX `AdmissionWorkDraft_tenantId_ownerId_status_idx` (`tenantId`,`ownerId`,`status`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
