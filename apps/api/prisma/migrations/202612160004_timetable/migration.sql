-- CreateTable
CREATE TABLE `WeeklyLesson` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `assignmentId` VARCHAR(191) NOT NULL,
    `memberId` VARCHAR(191) NOT NULL,
    `yearId` VARCHAR(191) NOT NULL,
    `batchId` VARCHAR(191) NOT NULL,
    `subjectId` VARCHAR(191) NOT NULL,
    `weekday` INTEGER NOT NULL,
    `firstDate` CHAR(10) NOT NULL,
    `lastDate` CHAR(10) NOT NULL,
    `startTime` CHAR(5) NOT NULL,
    `endTime` CHAR(5) NOT NULL,
    `stoppedOn` CHAR(10) NULL,

    INDEX `WeeklyLesson_tenantId_weekday_lastDate_idx`(`tenantId`, `weekday`, `lastDate`),
    INDEX `WeeklyLesson_tenantId_assignmentId_idx`(`tenantId`, `assignmentId`),
    INDEX `WeeklyLesson_tenantId_memberId_idx`(`tenantId`, `memberId`),
    INDEX `WeeklyLesson_tenantId_yearId_batchId_subjectId_idx`(`tenantId`, `yearId`, `batchId`, `subjectId`),
    UNIQUE INDEX `WeeklyLesson_tenantId_id_key`(`tenantId`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LessonCancellation` (
    `tenantId` VARCHAR(191) NOT NULL,
    `lessonId` VARCHAR(191) NOT NULL,
    `date` CHAR(10) NOT NULL,

    PRIMARY KEY (`tenantId`, `lessonId`, `date`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Holiday` (
    `tenantId` VARCHAR(191) NOT NULL,
    `date` CHAR(10) NOT NULL,
    `name` VARCHAR(120) NOT NULL,

    PRIMARY KEY (`tenantId`, `date`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `WeeklyLesson` ADD CONSTRAINT `WeeklyLesson_tenantId_memberId_fkey` FOREIGN KEY (`tenantId`, `memberId`) REFERENCES `Membership`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WeeklyLesson` ADD CONSTRAINT `WeeklyLesson_tenantId_yearId_batchId_subjectId_fkey` FOREIGN KEY (`tenantId`, `yearId`, `batchId`, `subjectId`) REFERENCES `BatchSubject`(`tenantId`, `yearId`, `batchId`, `subjectId`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LessonCancellation` ADD CONSTRAINT `LessonCancellation_tenantId_lessonId_fkey` FOREIGN KEY (`tenantId`, `lessonId`) REFERENCES `WeeklyLesson`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Holiday` ADD CONSTRAINT `Holiday_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
