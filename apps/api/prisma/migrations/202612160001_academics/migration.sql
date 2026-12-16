-- CreateTable
CREATE TABLE `AcademicYear` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `startsOn` DATE NOT NULL,
    `endsOn` DATE NOT NULL,

    UNIQUE INDEX `AcademicYear_tenantId_id_key`(`tenantId`, `id`),
    UNIQUE INDEX `AcademicYear_tenantId_name_key`(`tenantId`, `name`),
    UNIQUE INDEX `AcademicYear_tenantId_startsOn_endsOn_key`(`tenantId`, `startsOn`, `endsOn`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Program` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `Program_tenantId_name_key`(`tenantId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Subject` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `Subject_tenantId_id_key`(`tenantId`, `id`),
    UNIQUE INDEX `Subject_tenantId_name_key`(`tenantId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `BatchSubject` (
    `tenantId` VARCHAR(191) NOT NULL,
    `yearId` VARCHAR(191) NOT NULL,
    `batchId` VARCHAR(191) NOT NULL,
    `subjectId` VARCHAR(191) NOT NULL,

    INDEX `BatchSubject_tenantId_batchId_idx`(`tenantId`, `batchId`),
    INDEX `BatchSubject_tenantId_subjectId_idx`(`tenantId`, `subjectId`),
    PRIMARY KEY (`tenantId`, `yearId`, `batchId`, `subjectId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Preserve legacy batch labels and IDs. One program per distinct academy and label.
INSERT INTO `Program` (`id`, `tenantId`, `name`)
SELECT UUID(), legacy.tenantId, legacy.program FROM (
  SELECT DISTINCT tenantId, program FROM `Batch`
) AS legacy;

-- AddForeignKey
ALTER TABLE `Batch` ADD CONSTRAINT `Batch_tenantId_program_fkey` FOREIGN KEY (`tenantId`, `program`) REFERENCES `Program`(`tenantId`, `name`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `AcademicYear` ADD CONSTRAINT `AcademicYear_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Program` ADD CONSTRAINT `Program_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Subject` ADD CONSTRAINT `Subject_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BatchSubject` ADD CONSTRAINT `BatchSubject_tenantId_yearId_fkey` FOREIGN KEY (`tenantId`, `yearId`) REFERENCES `AcademicYear`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BatchSubject` ADD CONSTRAINT `BatchSubject_tenantId_batchId_fkey` FOREIGN KEY (`tenantId`, `batchId`) REFERENCES `Batch`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BatchSubject` ADD CONSTRAINT `BatchSubject_tenantId_subjectId_fkey` FOREIGN KEY (`tenantId`, `subjectId`) REFERENCES `Subject`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;
