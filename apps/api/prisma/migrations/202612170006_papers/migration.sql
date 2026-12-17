-- AlterTable
ALTER TABLE `tenant` ADD COLUMN `examCredits` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `examGift` INTEGER NULL,
    ADD COLUMN `examsEnabled` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `school` BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE `Paper` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `author` VARCHAR(191) NOT NULL,
    `batchId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `series` VARCHAR(191) NOT NULL,
    `starts` DATETIME(3) NOT NULL,
    `ends` DATETIME(3) NOT NULL,
    `minutes` INTEGER NOT NULL,
    `questions` JSON NOT NULL,
    `released` BOOLEAN NOT NULL DEFAULT false,

    UNIQUE INDEX `Paper_tenantId_batchId_series_title_key`(`tenantId`, `batchId`, `series`, `title`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PaperSeat` (
    `paperId` VARCHAR(191) NOT NULL,
    `studentId` VARCHAR(191) NOT NULL,
    `deadline` DATETIME(3) NULL,
    `answers` JSON NULL,
    `submitted` DATETIME(3) NULL,
    `score` INTEGER NULL,

    INDEX `PaperSeat_deadline_submitted_idx`(`deadline`, `submitted`),
    PRIMARY KEY (`paperId`, `studentId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `PaperSeat` ADD CONSTRAINT `PaperSeat_paperId_fkey` FOREIGN KEY (`paperId`) REFERENCES `Paper`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
