CREATE TABLE PlanOffer (
 code VARCHAR(32) PRIMARY KEY, plans VARCHAR(32) NOT NULL,
 percent INT NOT NULL, months INT NOT NULL, starts CHAR(10) NOT NULL, ends CHAR(10) NOT NULL,
 capacity INT NOT NULL, used INT NOT NULL DEFAULT 0, disabled BOOLEAN NOT NULL DEFAULT false,
 createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 INDEX PlanOffer_disabled_ends_idx(disabled, ends),
 CHECK (percent BETWEEN 1 AND 100 AND months BETWEEN 1 AND 120 AND used BETWEEN 0 AND capacity AND capacity > 0 AND starts <= ends)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
