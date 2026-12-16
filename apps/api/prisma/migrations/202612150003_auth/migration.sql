-- AlterTable
ALTER TABLE `User` ADD COLUMN `lastStep` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `mobile` VARCHAR(16) NULL,
    ADD COLUMN `pending` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `recovery` TEXT NULL,
    ADD COLUMN `totp` TEXT NULL,
    ADD COLUMN `verified` BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE `ExtraRole` (
    `memberId` VARCHAR(191) NOT NULL,
    `role` ENUM('ADMIN', 'FACULTY', 'STUDENT', 'PARENT') NOT NULL,

    PRIMARY KEY (`memberId`, `role`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LoginSession` (
    `id` VARCHAR(191) NOT NULL,
    `digest` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NULL,
    `role` VARCHAR(191) NOT NULL,
    `device` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expires` DATETIME(3) NOT NULL,

    UNIQUE INDEX `LoginSession_digest_key`(`digest`),
    INDEX `LoginSession_userId_expires_idx`(`userId`, `expires`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `User_mobile_verified_idx` ON `User`(`mobile`, `verified`);

-- AddForeignKey
ALTER TABLE `ExtraRole` ADD CONSTRAINT `ExtraRole_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `Membership`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `LoginSession` ADD CONSTRAINT `LoginSession_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
