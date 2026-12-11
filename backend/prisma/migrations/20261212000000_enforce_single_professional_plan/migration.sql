-- Final public plan catalogue: one Professional subscription only.
-- Legacy plan rows are retained (inactive) to preserve historical references.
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
  "features" = '["Unlimited students","Unlimited staff","Full reports","Fee management","School website","Email + Chat support"]',
  "isActive" = true,
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "planKey" = 'PROFESSIONAL';

UPDATE "PlatformSetting"
SET "value" = 'PROFESSIONAL', "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'subscription.defaultPlan';

UPDATE "PlatformSetting"
SET "value" = '0', "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'subscription.trialDays';

-- Normalize pending applications only. Existing active subscriptions and payments are untouched.
UPDATE "SchoolRequest"
SET "requestedPlan" = 'PROFESSIONAL', "updatedAt" = CURRENT_TIMESTAMP
WHERE "status" = 'PENDING'
  AND "requestedPlan" IS DISTINCT FROM 'PROFESSIONAL';

UPDATE "PendingSchoolRegistration"
SET "requestedPlan" = 'PROFESSIONAL', "updatedAt" = CURRENT_TIMESTAMP
WHERE "requestedPlan" IS DISTINCT FROM 'PROFESSIONAL';
