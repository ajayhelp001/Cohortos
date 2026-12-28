ALTER TABLE `MailOutbox`
  ADD COLUMN `providerStatus` VARCHAR(32) NULL,
  ADD COLUMN `providerEventAt` DATETIME(3) NULL;

ALTER TABLE `CompanyMailConfig`
  ADD COLUMN `webhookTokenHash` VARCHAR(64) NULL;
