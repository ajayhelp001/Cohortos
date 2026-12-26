-- Existing mail rows were created by local development before provider activation.
-- Preserve them for review, but never send them after a database copy to production.
ALTER TABLE `MailOutbox`
  ADD COLUMN `deliveryScope` VARCHAR(20) NOT NULL DEFAULT 'LOCAL_PREVIEW';
