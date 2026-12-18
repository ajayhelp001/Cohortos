CREATE TABLE `SavedQuestion` (
  `id` VARCHAR(191) NOT NULL,
  `memberId` VARCHAR(191) NOT NULL,
  `prompt` TEXT NOT NULL,
  `question` JSON NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `SavedQuestion_memberId_createdAt_idx` (`memberId`, `createdAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `SavedQuestion_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `Membership` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
