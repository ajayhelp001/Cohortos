-- AlterTable
ALTER TABLE `Student` ADD COLUMN `address` VARCHAR(300) NULL,
    ADD COLUMN `birthDate` VARCHAR(10) NULL;

-- CreateTable
CREATE TABLE `EnrollmentPeriod` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `studentId` VARCHAR(191) NOT NULL,
    `batchId` VARCHAR(191) NOT NULL,
    `started` DATETIME(3) NULL,
    `ended` DATETIME(3) NULL,

    INDEX `EnrollmentPeriod_tenantId_studentId_ended_idx`(`tenantId`, `studentId`, `ended`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Installment` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `studentId` VARCHAR(191) NOT NULL,
    `due` VARCHAR(10) NOT NULL,
    `paise` INTEGER NOT NULL,

    UNIQUE INDEX `Installment_tenantId_studentId_due_key`(`tenantId`, `studentId`, `due`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `EnrollmentPeriod` ADD CONSTRAINT `EnrollmentPeriod_tenantId_studentId_fkey` FOREIGN KEY (`tenantId`, `studentId`) REFERENCES `Student`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EnrollmentPeriod` ADD CONSTRAINT `EnrollmentPeriod_tenantId_batchId_fkey` FOREIGN KEY (`tenantId`, `batchId`) REFERENCES `Batch`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Installment` ADD CONSTRAINT `Installment_tenantId_studentId_fkey` FOREIGN KEY (`tenantId`, `studentId`) REFERENCES `Student`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;
INSERT INTO EnrollmentPeriod (id,tenantId,studentId,batchId) SELECT UUID(),tenantId,id,batchId FROM Student;
