-- CreateTable
CREATE TABLE `IdentityCounter` (
    `tenantId` VARCHAR(191) NOT NULL,
    `kind` ENUM('EID', 'FID', 'PID', 'SID', 'AID', 'ENQ') NOT NULL,
    `lastNumber` INTEGER NOT NULL,

    PRIMARY KEY (`tenantId`, `kind`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `PublicIdentity` (
    `id` VARCHAR(191) NOT NULL,
    `tenantId` VARCHAR(191) NOT NULL,
    `kind` ENUM('EID', 'FID', 'PID', 'SID', 'AID', 'ENQ') NOT NULL,
    `number` INTEGER NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `memberId` VARCHAR(191) NULL,

    UNIQUE INDEX `PublicIdentity_code_key`(`code`),
    UNIQUE INDEX `PublicIdentity_tenantId_kind_number_key`(`tenantId`, `kind`, `number`),
    UNIQUE INDEX `PublicIdentity_tenantId_memberId_kind_key`(`tenantId`, `memberId`, `kind`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `IdentityCounter` ADD CONSTRAINT `IdentityCounter_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `Tenant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PublicIdentity` ADD CONSTRAINT `PublicIdentity_tenantId_kind_fkey` FOREIGN KEY (`tenantId`, `kind`) REFERENCES `IdentityCounter`(`tenantId`, `kind`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `PublicIdentity` ADD CONSTRAINT `PublicIdentity_tenantId_memberId_fkey` FOREIGN KEY (`tenantId`, `memberId`) REFERENCES `Membership`(`tenantId`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;


-- Allocate login IDs in stable membership order. Preserve every Student.enrollment.
START TRANSACTION;
INSERT INTO IdentityCounter (tenantId, kind, lastNumber)
SELECT tenantId, CASE role WHEN 'ADMIN' THEN 'AID' WHEN 'STUDENT' THEN 'EID'
 WHEN 'PARENT' THEN 'PID' WHEN 'FACULTY' THEN 'FID' END, COUNT(*)
FROM Membership GROUP BY tenantId, role;

INSERT INTO PublicIdentity (id, tenantId, kind, number, code, memberId)
SELECT UUID(), tenantId, kind, seq,
 CONCAT(UPPER(slug), '-', kind, '-', LPAD(seq,GREATEST(4,CHAR_LENGTH(seq)),'0')), memberId
FROM (
  SELECT m.tenantId, t.slug, m.id AS memberId,
   CASE m.role WHEN 'ADMIN' THEN 'AID' WHEN 'STUDENT' THEN 'EID'
    WHEN 'PARENT' THEN 'PID' WHEN 'FACULTY' THEN 'FID' END AS kind,
   ROW_NUMBER() OVER (PARTITION BY m.tenantId,m.role ORDER BY m.id) AS seq
  FROM Membership m JOIN Tenant t ON t.id=m.tenantId
) AS numbered;
COMMIT;
