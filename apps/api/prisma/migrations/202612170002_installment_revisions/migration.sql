ALTER TABLE `Installment` ADD COLUMN `archiveKey` VARCHAR(36) NOT NULL DEFAULT '',
    ADD COLUMN `version` INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE `InstallmentRevision` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `installmentId` VARCHAR(191) NOT NULL,
    `version` INTEGER NOT NULL,
    `previousDue` VARCHAR(10) NOT NULL,
    `previousPaise` INTEGER NOT NULL,
    `action` VARCHAR(10) NOT NULL,
    `reason` VARCHAR(200) NOT NULL,
    `actorId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `InstallmentRevision_tenantId_installmentId_version_key`(`tenantId`, `installmentId`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `active_installment_due` ON `Installment`(`tenantId`, `studentId`, `due`, `archiveKey`);

DROP INDEX `Installment_tenantId_studentId_due_key` ON `Installment`;

-- AddForeignKey
ALTER TABLE `InstallmentRevision` ADD CONSTRAINT `InstallmentRevision_tenantId_installmentId_fkey` FOREIGN KEY (`tenantId`, `installmentId`) REFERENCES `Installment`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;
