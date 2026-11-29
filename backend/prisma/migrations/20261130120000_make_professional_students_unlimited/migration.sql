-- Align the active Professional subscription with the published unlimited-student offer.
UPDATE "PlatformPlan"
SET
  "maxStudents" = 999999,
  "features" = '["Unlimited students","Unlimited staff","Full reports","Fee management","Email + Chat support"]',
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "planKey" = 'PROFESSIONAL';
