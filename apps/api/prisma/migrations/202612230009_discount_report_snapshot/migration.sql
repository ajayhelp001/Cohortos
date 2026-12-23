ALTER TABLE `AdmissionDiscountRequest` ADD COLUMN `programName` VARCHAR(120) NULL;
CREATE INDEX `AdmissionDiscountRequest_tenantId_status_consumedAt_idx` ON `AdmissionDiscountRequest`(`tenantId`, `status`, `consumedAt`);
