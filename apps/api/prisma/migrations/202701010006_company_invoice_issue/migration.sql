ALTER TABLE `CompanyInvoiceDraft`
  ADD COLUMN `invoiceNumber` VARCHAR(16) NULL,
  ADD COLUMN `issuedAt` DATETIME(3) NULL,
  ADD COLUMN `dueOn` CHAR(10) NULL,
  ADD COLUMN `placeOfSupplyStateCode` CHAR(2) NULL,
  ADD COLUMN `cgstPaise` INTEGER NULL,
  ADD COLUMN `sgstPaise` INTEGER NULL,
  ADD COLUMN `igstPaise` INTEGER NULL,
  ADD COLUMN `totalPaise` INTEGER NULL,
  ADD COLUMN `taxApprovalReference` VARCHAR(120) NULL,
  ADD COLUMN `issuedById` VARCHAR(191) NULL,
  ADD UNIQUE INDEX `CompanyInvoiceDraft_invoiceNumber_key` (`invoiceNumber`);
CREATE TABLE `CompanyInvoiceSeries` (
  `financialYear` CHAR(5) NOT NULL,
  `prefix` VARCHAR(12) NOT NULL,
  `nextNumber` INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (`financialYear`, `prefix`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
