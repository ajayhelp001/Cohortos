CREATE TABLE `PlanCatalog` (
  `id` VARCHAR(191) NOT NULL,
  `code` VARCHAR(24) NOT NULL,
  `name` VARCHAR(80) NOT NULL,
  `active` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `PlanCatalog_code_key`(`code`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `PlanVersion` (
  `id` VARCHAR(191) NOT NULL,
  `planId` VARCHAR(191) NOT NULL,
  `version` INTEGER NOT NULL,
  `name` VARCHAR(80) NOT NULL,
  `status` ENUM('DRAFT','PUBLISHED','RETIRED') NOT NULL DEFAULT 'DRAFT',
  `publicDescription` VARCHAR(1000) NOT NULL DEFAULT '',
  `createdById` VARCHAR(191) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `publishedAt` DATETIME(3) NULL,
  UNIQUE INDEX `PlanVersion_planId_version_key`(`planId`,`version`),
  INDEX `PlanVersion_status_publishedAt_idx`(`status`,`publishedAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `PlanVersion_planId_fkey` FOREIGN KEY (`planId`) REFERENCES `PlanCatalog`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `PlanVersion_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `PlanEntitlement` (
  `id` VARCHAR(191) NOT NULL,
  `planVersionId` VARCHAR(191) NOT NULL,
  `featureKey` VARCHAR(80) NOT NULL,
  `state` ENUM('INCLUDED','ELIGIBLE','OPTIONAL','PREVIEW_ONLY','BLOCKED') NOT NULL,
  UNIQUE INDEX `PlanEntitlement_planVersionId_featureKey_key`(`planVersionId`,`featureKey`),
  PRIMARY KEY (`id`),
  CONSTRAINT `PlanEntitlement_planVersionId_fkey` FOREIGN KEY (`planVersionId`) REFERENCES `PlanVersion`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `TenantPlanAssignment` (
  `id` VARCHAR(191) NOT NULL,
  `tenantId` VARCHAR(191) NOT NULL,
  `planVersionId` VARCHAR(191) NOT NULL,
  `assignedById` VARCHAR(191) NOT NULL,
  `effectiveFrom` DATETIME(3) NOT NULL,
  `effectiveTo` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `TenantPlanAssignment_tenantId_effectiveFrom_effectiveTo_idx`(`tenantId`,`effectiveFrom`,`effectiveTo`),
  INDEX `TenantPlanAssignment_planVersionId_idx`(`planVersionId`),
  PRIMARY KEY (`id`),
  CONSTRAINT `TenantPlanAssignment_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `TenantPlanAssignment_planVersionId_fkey` FOREIGN KEY (`planVersionId`) REFERENCES `PlanVersion`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `TenantPlanAssignment_assignedById_fkey` FOREIGN KEY (`assignedById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
