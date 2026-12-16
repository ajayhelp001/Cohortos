-- CreateTable
CREATE TABLE `TeachingAssignment` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `memberId` VARCHAR(191) NOT NULL,
    `yearId` VARCHAR(191) NOT NULL,
    `batchId` VARCHAR(191) NOT NULL,
    `subjectId` VARCHAR(191) NOT NULL,

    INDEX `TeachingAssignment_tenantId_memberId_idx`(`tenantId`, `memberId`),
    INDEX `TeachingAssignment_tenantId_yearId_batchId_subjectId_idx`(`tenantId`, `yearId`, `batchId`, `subjectId`),
    UNIQUE INDEX `TeachingAssignment_memberId_yearId_batchId_subjectId_key`(`memberId`, `yearId`, `batchId`, `subjectId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `TeachingAssignment` ADD CONSTRAINT `TeachingAssignment_tenantId_memberId_fkey` FOREIGN KEY (`tenantId`, `memberId`) REFERENCES `Membership`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TeachingAssignment` ADD CONSTRAINT `TeachingAssignment_tenantId_yearId_batchId_subjectId_fkey` FOREIGN KEY (`tenantId`, `yearId`, `batchId`, `subjectId`) REFERENCES `BatchSubject`(`tenantId`, `yearId`, `batchId`, `subjectId`) ON DELETE RESTRICT ON UPDATE CASCADE;
