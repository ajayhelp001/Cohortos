-- CreateTable
CREATE TABLE `TuitionPayment` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `installmentId` VARCHAR(191) NOT NULL,
    `reference` VARCHAR(80) NOT NULL,
    `channel` VARCHAR(16) NOT NULL,
    `paise` INTEGER NOT NULL,
    `confirmedBy` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `TuitionPayment_tenantId_installmentId_idx`(`tenantId`, `installmentId`),
    UNIQUE INDEX `TuitionPayment_tenantId_reference_key`(`tenantId`, `reference`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `Installment_tenantId_id_key` ON `Installment`(`tenantId`, `id`);

-- AddForeignKey
ALTER TABLE `TuitionPayment` ADD CONSTRAINT `TuitionPayment_tenantId_installmentId_fkey` FOREIGN KEY (`tenantId`, `installmentId`) REFERENCES `Installment`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;
