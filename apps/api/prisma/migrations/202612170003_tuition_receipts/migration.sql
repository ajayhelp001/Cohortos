-- Keep the existing payment IDs, references and amounts unchanged.
ALTER TABLE Tenant ADD COLUMN receiptCounter INTEGER NOT NULL DEFAULT 0;
ALTER TABLE TuitionPayment
 ADD COLUMN receiptNumber INTEGER NULL,
 ADD COLUMN issuer VARCHAR(191) NULL,
 ADD COLUMN studentName VARCHAR(191) NULL,
 ADD COLUMN studentCode VARCHAR(191) NULL,
 ADD COLUMN dueAtPayment VARCHAR(10) NULL,
 ADD COLUMN scheduledPaise INTEGER NULL,
 ADD COLUMN remainingPaise INTEGER NULL;

-- Legacy receipts use the earliest subsequent revision to reconstruct their original installment.
UPDATE TuitionPayment p
JOIN (
 SELECT t.id, t.tenantId,
 ROW_NUMBER() OVER (PARTITION BY t.tenantId ORDER BY t.createdAt,t.id) AS seq,
 SUM(t.paise) OVER (PARTITION BY t.tenantId,t.installmentId ORDER BY t.createdAt,t.id ROWS UNBOUNDED PRECEDING) AS collected
 FROM TuitionPayment t
) x ON x.id=p.id AND x.tenantId=p.tenantId
JOIN Tenant a ON a.id=p.tenantId
JOIN Installment i ON i.tenantId=p.tenantId AND i.id=p.installmentId
JOIN Student s ON s.tenantId=i.tenantId AND s.id=i.studentId
JOIN Membership m ON m.tenantId=s.tenantId AND m.id=s.memberId
JOIN User u ON u.id=m.userId
LEFT JOIN PublicIdentity pi ON pi.tenantId=s.tenantId AND pi.memberId=m.id AND pi.kind='EID'
LEFT JOIN InstallmentRevision r ON r.id=(
 SELECT rev.id FROM InstallmentRevision rev
 WHERE rev.tenantId=p.tenantId AND rev.installmentId=p.installmentId AND rev.createdAt>p.createdAt
 ORDER BY rev.version LIMIT 1
)
SET p.receiptNumber=x.seq,p.issuer=a.name,p.studentName=u.name,p.studentCode=COALESCE(pi.code,s.enrollment),
 p.dueAtPayment=COALESCE(r.previousDue,i.due),p.scheduledPaise=COALESCE(r.previousPaise,i.paise),
 p.remainingPaise=COALESCE(r.previousPaise,i.paise)-x.collected;

UPDATE Tenant a SET receiptCounter=(SELECT COUNT(*) FROM TuitionPayment p WHERE p.tenantId=a.id);
ALTER TABLE TuitionPayment
 MODIFY receiptNumber INTEGER NOT NULL,
 MODIFY issuer VARCHAR(191) NOT NULL,
 MODIFY studentName VARCHAR(191) NOT NULL,
 MODIFY studentCode VARCHAR(191) NOT NULL,
 MODIFY dueAtPayment VARCHAR(10) NOT NULL,
 MODIFY scheduledPaise INTEGER NOT NULL,
 MODIFY remainingPaise INTEGER NOT NULL,
 ADD UNIQUE INDEX TuitionPayment_tenantId_receiptNumber_key (tenantId,receiptNumber);
