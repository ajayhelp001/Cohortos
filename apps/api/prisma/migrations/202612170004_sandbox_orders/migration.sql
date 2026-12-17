CREATE TABLE SandboxOrder (
 id VARCHAR(191) NOT NULL PRIMARY KEY,
 tenantId VARCHAR(191) NOT NULL,
 installmentId VARCHAR(191) NOT NULL,
 version INTEGER NOT NULL,
 payerId VARCHAR(191) NOT NULL,
 gateway VARCHAR(16) NOT NULL,
 configHash CHAR(64) NOT NULL,
 paise INTEGER NOT NULL,
 providerOrder VARCHAR(191) NULL,
 payment VARCHAR(191) NULL,
 status VARCHAR(16) NOT NULL DEFAULT 'CREATING',
 createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 UNIQUE INDEX SandboxOrder_providerOrder_key(providerOrder),
 UNIQUE INDEX SandboxOrder_payment_key(payment),
 INDEX SandboxOrder_tenantId_installmentId_createdAt_idx(tenantId, installmentId, createdAt),
 CONSTRAINT SandboxOrder_tenantId_installmentId_fkey FOREIGN KEY (tenantId, installmentId)
 REFERENCES Installment(tenantId,id) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
