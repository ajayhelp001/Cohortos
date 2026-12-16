-- AlterTable
ALTER TABLE `Membership` MODIFY `role` ENUM('ADMIN', 'FACULTY', 'STUDENT', 'PARENT', 'STAFF') NOT NULL;

-- AlterTable
ALTER TABLE `ExtraRole` MODIFY `role` ENUM('ADMIN', 'FACULTY', 'STUDENT', 'PARENT', 'STAFF') NOT NULL;

-- CreateTable
CREATE TABLE `Enquiry` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `creatorId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `mobile` VARCHAR(16) NOT NULL,
    `program` VARCHAR(191) NOT NULL,
    `followUp` VARCHAR(10) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `studentId` VARCHAR(191) NULL,

    INDEX `Enquiry_tenantId_creatorId_createdAt_idx`(`tenantId`, `creatorId`, `createdAt`),
    UNIQUE INDEX `Enquiry_tenantId_code_key`(`tenantId`, `code`),
    UNIQUE INDEX `Enquiry_tenantId_studentId_key`(`tenantId`, `studentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EnquiryNote` (
    `id` VARCHAR(191) NOT NULL,
    `enquiryId` VARCHAR(191) NOT NULL,
    `authorId` VARCHAR(191) NOT NULL,
    `note` VARCHAR(500) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `EnquiryNote_enquiryId_createdAt_idx`(`enquiryId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `PublicIdentity_tenantId_code_key` ON `PublicIdentity`(`tenantId`, `code`);

-- AddForeignKey
ALTER TABLE `Enquiry` ADD CONSTRAINT `Enquiry_tenantId_creatorId_fkey` FOREIGN KEY (`tenantId`, `creatorId`) REFERENCES `Membership`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Enquiry` ADD CONSTRAINT `Enquiry_tenantId_code_fkey` FOREIGN KEY (`tenantId`, `code`) REFERENCES `PublicIdentity`(`tenantId`, `code`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Enquiry` ADD CONSTRAINT `Enquiry_tenantId_studentId_fkey` FOREIGN KEY (`tenantId`, `studentId`) REFERENCES `Student`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EnquiryNote` ADD CONSTRAINT `EnquiryNote_enquiryId_fkey` FOREIGN KEY (`enquiryId`) REFERENCES `Enquiry`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
