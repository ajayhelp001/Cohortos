ALTER TABLE Tenant ADD COLUMN testsEnabled BOOLEAN NOT NULL DEFAULT false;
UPDATE Tenant SET testsEnabled = examsEnabled;
