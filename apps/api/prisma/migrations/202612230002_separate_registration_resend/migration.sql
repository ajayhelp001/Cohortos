ALTER TABLE `RegistrationDraft`
  ADD COLUMN `studentResendAt` DATETIME(3) NULL,
  ADD COLUMN `parentResendAt` DATETIME(3) NULL;

UPDATE `RegistrationDraft`
SET `studentResendAt` = `resendAt`, `parentResendAt` = `resendAt`;
