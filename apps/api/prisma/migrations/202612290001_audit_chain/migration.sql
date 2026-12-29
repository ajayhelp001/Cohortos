-- Deploy with API writes paused. Historical rows are chained in creation order before
-- insert triggers are enabled. The chain head is serialized per academy.
ALTER TABLE `AuditEvent`
  ADD COLUMN `prevHash` CHAR(64) NULL,
  ADD COLUMN `hash` CHAR(64) NULL,
  ADD COLUMN `ordinal` BIGINT NULL,
  ADD COLUMN `oldValue` LONGTEXT NULL,
  ADD COLUMN `newValue` LONGTEXT NULL;
ALTER TABLE `CompanyAuditEvent`
  ADD COLUMN `prevHash` CHAR(64) NULL,
  ADD COLUMN `hash` CHAR(64) NULL,
  ADD COLUMN `ordinal` BIGINT NULL,
  ADD COLUMN `oldValue` LONGTEXT NULL,
  ADD COLUMN `newValue` LONGTEXT NULL;
CREATE TABLE `AuditChainHead` (
  `scope` VARCHAR(191) NOT NULL,
  `lastHash` CHAR(64) NOT NULL,
  `lastOrdinal` BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (`scope`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE TABLE `AuditIntegrityRun` (
  `id` VARCHAR(191) NOT NULL,
  `startedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `finishedAt` DATETIME(3) NULL,
  `status` VARCHAR(16) NOT NULL,
  `checkedCount` INTEGER NOT NULL DEFAULT 0,
  `failureScope` VARCHAR(191) NULL,
  `failureRowId` VARCHAR(191) NULL,
  INDEX `AuditIntegrityRun_startedAt_idx`(`startedAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE PROCEDURE `backfill_academy_audit`()
BEGIN
  DECLARE finished INTEGER DEFAULT 0;
  DECLARE row_id VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE row_scope VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE row_actor VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE row_action VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE row_time DATETIME(3);
  DECLARE prior CHAR(64) DEFAULT REPEAT('0',64);
  DECLARE next_hash CHAR(64);
  DECLARE row_ordinal BIGINT DEFAULT 0;
  DECLARE last_scope VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT '';
  DECLARE rows_cursor CURSOR FOR SELECT `id`,`tenantId`,`actorId`,`action`,`createdAt` FROM `AuditEvent` ORDER BY `tenantId`,`createdAt`,`id`;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET finished = 1;
  OPEN rows_cursor;
  read_rows: LOOP
    FETCH rows_cursor INTO row_id,row_scope,row_actor,row_action,row_time;
    IF finished = 1 THEN LEAVE read_rows; END IF;
    IF last_scope <> row_scope THEN SET prior = REPEAT('0',64); SET row_ordinal = 0; SET last_scope = row_scope; END IF;
    SET row_ordinal = row_ordinal + 1;
    SET next_hash = SHA2(CONCAT(prior,'|',HEX(row_id),'|',HEX(row_scope),'|',HEX(row_actor),'|',HEX(row_action),'|',HEX(DATE_FORMAT(row_time,'%Y-%m-%dT%H:%i:%s.%f')),'|~|~'),256);
    UPDATE `AuditEvent` SET `prevHash`=prior,`hash`=next_hash,`ordinal`=row_ordinal WHERE `id`=row_id;
    INSERT INTO `AuditChainHead` (`scope`,`lastHash`,`lastOrdinal`) VALUES (row_scope,next_hash,row_ordinal)
      ON DUPLICATE KEY UPDATE `lastHash`=VALUES(`lastHash`),`lastOrdinal`=VALUES(`lastOrdinal`);
    SET prior = next_hash;
  END LOOP;
  CLOSE rows_cursor;
END;
CALL `backfill_academy_audit`();
DROP PROCEDURE `backfill_academy_audit`;

CREATE PROCEDURE `backfill_company_audit`()
BEGIN
  DECLARE finished INTEGER DEFAULT 0;
  DECLARE row_id VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE row_actor VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE row_action VARCHAR(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  DECLARE row_time DATETIME(3);
  DECLARE prior CHAR(64) DEFAULT REPEAT('0',64);
  DECLARE next_hash CHAR(64);
  DECLARE row_ordinal BIGINT DEFAULT 0;
  DECLARE rows_cursor CURSOR FOR SELECT `id`,`actorId`,`action`,`createdAt` FROM `CompanyAuditEvent` ORDER BY `createdAt`,`id`;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET finished = 1;
  OPEN rows_cursor;
  read_rows: LOOP
    FETCH rows_cursor INTO row_id,row_actor,row_action,row_time;
    IF finished = 1 THEN LEAVE read_rows; END IF;
    SET row_ordinal = row_ordinal + 1;
    SET next_hash = SHA2(CONCAT(prior,'|',HEX(row_id),'|',HEX('#COMPANY'),'|',HEX(row_actor),'|',HEX(row_action),'|',HEX(DATE_FORMAT(row_time,'%Y-%m-%dT%H:%i:%s.%f')),'|~|~'),256);
    UPDATE `CompanyAuditEvent` SET `prevHash`=prior,`hash`=next_hash,`ordinal`=row_ordinal WHERE `id`=row_id;
    INSERT INTO `AuditChainHead` (`scope`,`lastHash`,`lastOrdinal`) VALUES ('#COMPANY',next_hash,row_ordinal)
      ON DUPLICATE KEY UPDATE `lastHash`=VALUES(`lastHash`),`lastOrdinal`=VALUES(`lastOrdinal`);
    SET prior = next_hash;
  END LOOP;
  CLOSE rows_cursor;
END;
CALL `backfill_company_audit`();
DROP PROCEDURE `backfill_company_audit`;

CREATE TRIGGER `audit_event_chain_insert` BEFORE INSERT ON `AuditEvent` FOR EACH ROW
BEGIN
  DECLARE prior CHAR(64);
  DECLARE last_ordinal BIGINT;
  INSERT IGNORE INTO `AuditChainHead` (`scope`,`lastHash`,`lastOrdinal`) VALUES (NEW.`tenantId`,REPEAT('0',64),0);
  SELECT `lastHash`,`lastOrdinal` INTO prior,last_ordinal FROM `AuditChainHead` WHERE `scope`=NEW.`tenantId` FOR UPDATE;
  SET NEW.`prevHash` = prior;
  SET NEW.`ordinal` = last_ordinal + 1;
  SET NEW.`hash` = SHA2(CONCAT(prior,'|',HEX(NEW.`id`),'|',HEX(NEW.`tenantId`),'|',HEX(NEW.`actorId`),'|',HEX(NEW.`action`),'|',HEX(DATE_FORMAT(NEW.`createdAt`,'%Y-%m-%dT%H:%i:%s.%f')),'|',COALESCE(HEX(NEW.`oldValue`),'~'),'|',COALESCE(HEX(NEW.`newValue`),'~')),256);
  UPDATE `AuditChainHead` SET `lastHash`=NEW.`hash`,`lastOrdinal`=NEW.`ordinal` WHERE `scope`=NEW.`tenantId`;
END;

CREATE TRIGGER `company_audit_chain_insert` BEFORE INSERT ON `CompanyAuditEvent` FOR EACH ROW
BEGIN
  DECLARE prior CHAR(64);
  DECLARE last_ordinal BIGINT;
  INSERT IGNORE INTO `AuditChainHead` (`scope`,`lastHash`,`lastOrdinal`) VALUES ('#COMPANY',REPEAT('0',64),0);
  SELECT `lastHash`,`lastOrdinal` INTO prior,last_ordinal FROM `AuditChainHead` WHERE `scope`='#COMPANY' FOR UPDATE;
  SET NEW.`prevHash` = prior;
  SET NEW.`ordinal` = last_ordinal + 1;
  SET NEW.`hash` = SHA2(CONCAT(prior,'|',HEX(NEW.`id`),'|',HEX('#COMPANY'),'|',HEX(NEW.`actorId`),'|',HEX(NEW.`action`),'|',HEX(DATE_FORMAT(NEW.`createdAt`,'%Y-%m-%dT%H:%i:%s.%f')),'|',COALESCE(HEX(NEW.`oldValue`),'~'),'|',COALESCE(HEX(NEW.`newValue`),'~')),256);
  UPDATE `AuditChainHead` SET `lastHash`=NEW.`hash`,`lastOrdinal`=NEW.`ordinal` WHERE `scope`='#COMPANY';
END;

CREATE UNIQUE INDEX `AuditEvent_tenantId_ordinal_key` ON `AuditEvent` (`tenantId`,`ordinal`);
CREATE UNIQUE INDEX `CompanyAuditEvent_ordinal_key` ON `CompanyAuditEvent` (`ordinal`);

CREATE TRIGGER `audit_event_no_update` BEFORE UPDATE ON `AuditEvent` FOR EACH ROW
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Audit events are append-only';
CREATE TRIGGER `audit_event_no_delete` BEFORE DELETE ON `AuditEvent` FOR EACH ROW
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Audit events are append-only';
CREATE TRIGGER `company_audit_no_update` BEFORE UPDATE ON `CompanyAuditEvent` FOR EACH ROW
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Audit events are append-only';
CREATE TRIGGER `company_audit_no_delete` BEFORE DELETE ON `CompanyAuditEvent` FOR EACH ROW
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Audit events are append-only';
