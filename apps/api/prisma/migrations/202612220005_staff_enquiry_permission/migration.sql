ALTER TABLE `Membership` ADD COLUMN `canEnquire` BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE `Membership` SET `canEnquire` = TRUE WHERE `role` = 'STAFF';
