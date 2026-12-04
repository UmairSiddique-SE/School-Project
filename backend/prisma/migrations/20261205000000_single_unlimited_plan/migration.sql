-- SchoolOS exposes a single monthly Professional subscription.
-- Legacy plan rows are retained for historical references but are no longer selectable.
UPDATE "PlatformPlan"
SET "isActive" = false, "updatedAt" = CURRENT_TIMESTAMP
WHERE "planKey" IN ('FREE_TRIAL', 'PREMIUM');

UPDATE "PlatformPlan"
SET
  "name" = 'Professional',
  "price" = 3000,
  "currency" = 'PKR',
  "period" = 'per month',
  "maxStudents" = 999999,
  "maxTeachers" = 999999,
  "storageMb" = 10240,
  "supportTier" = 'Email + Chat',
  "features" = '["Unlimited students","Unlimited staff","Full reports","Fee management","Email + Chat support"]',
  "isActive" = true,
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "planKey" = 'PROFESSIONAL';

UPDATE "PlatformSetting"
SET "value" = 'PROFESSIONAL', "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'subscription.defaultPlan';

UPDATE "PlatformSetting"
SET "value" = '0', "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'subscription.trialDays';

UPDATE "SchoolRequest"
SET "requestedPlan" = 'PROFESSIONAL', "updatedAt" = CURRENT_TIMESTAMP
WHERE "requestedPlan" IS DISTINCT FROM 'PROFESSIONAL';

UPDATE "PendingSchoolRegistration"
SET "requestedPlan" = 'PROFESSIONAL', "updatedAt" = CURRENT_TIMESTAMP
WHERE "requestedPlan" IS DISTINCT FROM 'PROFESSIONAL';