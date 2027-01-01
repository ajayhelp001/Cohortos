ALTER TABLE `PlanVersion` ADD COLUMN `monthlyRatePaise` INTEGER NULL;
ALTER TABLE `PlanVersion` ADD CONSTRAINT `PlanVersion_monthlyRatePaise_check`
  CHECK (`monthlyRatePaise` IS NULL OR (`monthlyRatePaise` >= 1 AND `monthlyRatePaise` <= 100000000));
