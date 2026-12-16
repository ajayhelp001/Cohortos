-- CreateTable
CREATE TABLE `ClassMark` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `lessonId` VARCHAR(191) NOT NULL,
    `date` CHAR(10) NOT NULL,
    `studentId` VARCHAR(191) NOT NULL,
    `version` INTEGER NOT NULL,
    `status` VARCHAR(10) NOT NULL,
    `source` VARCHAR(10) NOT NULL,
    `reason` VARCHAR(200) NULL,
    `actorId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ClassMark_tenantId_studentId_date_idx`(`tenantId`, `studentId`, `date`),
    INDEX `ClassMark_tenantId_date_idx`(`tenantId`, `date`),
    UNIQUE INDEX `class_mark_revision`(`tenantId`, `lessonId`, `date`, `studentId`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ClassMark` ADD CONSTRAINT `ClassMark_tenantId_lessonId_fkey` FOREIGN KEY (`tenantId`, `lessonId`) REFERENCES `WeeklyLesson`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ClassMark` ADD CONSTRAINT `ClassMark_tenantId_studentId_fkey` FOREIGN KEY (`tenantId`, `studentId`) REFERENCES `Student`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;
