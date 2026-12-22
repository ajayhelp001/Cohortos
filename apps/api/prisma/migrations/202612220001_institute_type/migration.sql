ALTER TABLE `Tenant` ADD COLUMN `instituteType` ENUM('JEE','NEET','JEE_NEET') NULL;
CREATE TABLE `InstituteDefault` (
 `id` VARCHAR(191) NOT NULL,
 `tenantId` VARCHAR(191) NOT NULL,
 `kind` VARCHAR(16) NOT NULL,
 `name` VARCHAR(120) NOT NULL,
 `subject` VARCHAR(120) NOT NULL DEFAULT '',
 `marks` INTEGER NULL,
 `penalty` INTEGER NULL,
 UNIQUE INDEX `InstituteDefault_tenantId_kind_name_subject_key`(`tenantId`,`kind`,`name`,`subject`),
 INDEX `InstituteDefault_tenantId_kind_idx`(`tenantId`,`kind`),
 PRIMARY KEY (`id`),
 CONSTRAINT `InstituteDefault_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;


