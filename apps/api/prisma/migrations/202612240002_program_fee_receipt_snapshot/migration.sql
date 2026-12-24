ALTER TABLE `Student`
  ADD COLUMN `admissionProgram` VARCHAR(120) NULL,
  ADD COLUMN `discountApproverId` VARCHAR(191) NULL;
ALTER TABLE `TuitionPayment`
  ADD COLUMN `programName` VARCHAR(120) NULL,
  ADD COLUMN `programFeePaise` INTEGER NULL,
  ADD COLUMN `discountPaise` INTEGER NULL,
  ADD COLUMN `netFeePaise` INTEGER NULL;

-- Earliest recorded enrollment identifies the original program for historical
-- students. If no period exists, use their current batch. Issued IDs and fee
-- amounts are not changed.
UPDATE `Student` s SET `admissionProgram` = COALESCE(
  (SELECT b.`program` FROM `EnrollmentPeriod` ep
   JOIN `Batch` b ON b.`tenantId` = ep.`tenantId` AND b.`id` = ep.`batchId`
   WHERE ep.`tenantId` = s.`tenantId` AND ep.`studentId` = s.`id`
   ORDER BY ep.`started` IS NULL, ep.`started`, ep.`id` LIMIT 1),
  (SELECT b.`program` FROM `Batch` b WHERE b.`tenantId` = s.`tenantId` AND b.`id` = s.`batchId`)
);

UPDATE `TuitionPayment` p
JOIN `Installment` i ON i.`tenantId` = p.`tenantId` AND i.`id` = p.`installmentId`
JOIN `Student` s ON s.`tenantId` = i.`tenantId` AND s.`id` = i.`studentId`
SET p.`programName` = s.`admissionProgram`,
    p.`programFeePaise` = s.`listFeePaise`,
    p.`discountPaise` = s.`discountPaise`,
    p.`netFeePaise` = s.`netFeePaise`;

UPDATE `Student` s SET s.`discountApproverId` = COALESCE(
  (SELECT r.`approverId` FROM `AdmissionDiscountRequest` r
   WHERE r.`tenantId` = s.`tenantId` AND r.`studentId` = s.`id` AND r.`status` = 'CONSUMED'
   ORDER BY r.`consumedAt` DESC, r.`id` LIMIT 1),
  s.`directDiscountActorId`
) WHERE s.`discountPaise` > 0;

CREATE INDEX `Student_tenantId_admissionProgram_idx` ON `Student` (`tenantId`, `admissionProgram`);
