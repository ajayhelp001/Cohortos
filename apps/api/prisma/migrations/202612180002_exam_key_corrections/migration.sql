ALTER TABLE Paper ADD COLUMN keyRevision INTEGER NOT NULL DEFAULT 0;

CREATE TABLE PaperKeyCorrection (
  id VARCHAR(191) NOT NULL,
  paperId VARCHAR(191) NOT NULL,
  revision INTEGER NOT NULL,
  questionIndex INTEGER NOT NULL,
  previousKey JSON NOT NULL,
  newKey JSON NOT NULL,
  reason VARCHAR(500) NOT NULL,
  actorId VARCHAR(191) NOT NULL,
  actorName VARCHAR(191) NOT NULL,
  changedCount INTEGER NOT NULL,
  createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE INDEX PaperKeyCorrection_paperId_revision_key (paperId, revision),
  CONSTRAINT PaperKeyCorrection_paperId_fkey FOREIGN KEY (paperId) REFERENCES Paper (id) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
