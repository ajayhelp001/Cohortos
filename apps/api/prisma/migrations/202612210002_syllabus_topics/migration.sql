CREATE TABLE `SyllabusTopic` (
  `id` VARCHAR(191) NOT NULL,
  `tenantId` VARCHAR(191) NOT NULL,
  `yearId` VARCHAR(191) NOT NULL,
  `batchId` VARCHAR(191) NOT NULL,
  `subjectId` VARCHAR(191) NOT NULL,
  `title` VARCHAR(120) NOT NULL,
  `completedAt` DATETIME(3) NULL,
  `completedBy` VARCHAR(191) NULL,
  `version` INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  INDEX `syllabus_topic_scope` (`tenantId`, `yearId`, `batchId`, `subjectId`),
  CONSTRAINT `SyllabusTopic_tenantId_yearId_batchId_subjectId_fkey` FOREIGN KEY (`tenantId`, `yearId`, `batchId`, `subjectId`) REFERENCES `BatchSubject` (`tenantId`, `yearId`, `batchId`, `subjectId`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
