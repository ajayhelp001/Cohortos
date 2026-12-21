CREATE TABLE `AuthChallenge` (
  `id` CHAR(64) NOT NULL,
  `kind` VARCHAR(16) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `tenantId` VARCHAR(191) NULL,
  `role` VARCHAR(16) NOT NULL,
  `stateHash` CHAR(64) NOT NULL,
  `codeHash` CHAR(64) NULL,
  `triesLeft` INTEGER NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `phone` VARCHAR(16) NULL,
  `mock` BOOLEAN NOT NULL DEFAULT false,
  `sid` VARCHAR(191) NULL,
  `studentVersion` INTEGER NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `AuthChallenge_userId_kind_key` (`userId`, `kind`),
  INDEX `AuthChallenge_tenantId_idx` (`tenantId`),
  INDEX `AuthChallenge_expiresAt_idx` (`expiresAt`),
  CONSTRAINT `AuthChallenge_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `RateBucket` (
  `key` CHAR(64) NOT NULL,
  `count` INTEGER NOT NULL,
  `until` DATETIME(3) NOT NULL,
  PRIMARY KEY (`key`),
  INDEX `RateBucket_until_idx` (`until`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
