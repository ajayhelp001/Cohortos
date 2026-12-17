ALTER TABLE TuitionPayment ADD COLUMN refundedPaise INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX TuitionPayment_tenantId_id_key ON TuitionPayment(tenantId,id);
CREATE TABLE TuitionRefund (
 id VARCHAR(191) NOT NULL PRIMARY KEY,
 tenantId VARCHAR(191) NOT NULL,
 paymentId VARCHAR(191) NOT NULL,
 paise INTEGER NOT NULL,
 reason VARCHAR(200) NOT NULL,
 status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
 reference VARCHAR(80) NULL,
 actorId VARCHAR(191) NOT NULL,
 completedBy VARCHAR(191) NULL,
 createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 completedAt DATETIME(3) NULL,
 UNIQUE INDEX TuitionRefund_tenantId_reference_key(tenantId,reference),
 INDEX TuitionRefund_tenantId_paymentId_idx(tenantId,paymentId),
 CONSTRAINT TuitionRefund_tenantId_paymentId_fkey FOREIGN KEY (tenantId,paymentId) REFERENCES TuitionPayment(tenantId,id) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
