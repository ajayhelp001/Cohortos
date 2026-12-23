ALTER TABLE `Student`
  ADD COLUMN `directDiscountProgram` VARCHAR(120) NULL,
  ADD COLUMN `directDiscountActorId` VARCHAR(191) NULL,
  ADD COLUMN `directDiscountAt` DATETIME(3) NULL;
CREATE INDEX `Student_tenantId_directDiscountAt_idx` ON `Student`(`tenantId`, `directDiscountAt`);
