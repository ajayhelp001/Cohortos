-- AlterTable
ALTER TABLE `Student` ADD COLUMN `deactivatedAt` DATETIME(3) NULL,
    ADD COLUMN `inactiveReason` VARCHAR(40) NULL,
    ADD COLUMN `statusVersion` INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX `Student_tenantId_deactivatedAt_idx` ON `Student`(`tenantId`, `deactivatedAt`);

-- CreateIndex
CREATE INDEX `Student_deactivatedAt_id_idx` ON `Student`(`deactivatedAt`, `id`);
