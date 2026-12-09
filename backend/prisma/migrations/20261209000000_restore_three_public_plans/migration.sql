-- Re-enable the three public SchoolOS subscription plans without deleting
-- historical plan rows or changing existing subscriptions and payment records.
INSERT INTO "PlatformPlan" (
  "id", "planKey", "name", "price", "currency", "period",
  "maxStudents", "maxTeachers", "storageMb", "supportTier",
  "features", "isActive", "createdAt", "updatedAt"
) VALUES
  ('schoolos-plan-free-trial', 'FREE_TRIAL', 'Free Trial', 0, 'PKR', '1 day',
   100, 15, 1024, 'Email',
   '["Up to 100 students","Up to 15 staff","1 campus","1-day trial","Basic reports","Email support"]',
   true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('schoolos-plan-professional', 'PROFESSIONAL', 'Professional', 3000, 'PKR', 'per month',
   500, 999999, 10240, 'Email + Chat',
   '["Up to 500 students","Unlimited staff","Full reports","Fee management","School website","Email + Chat support"]',
   true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('schoolos-plan-premium', 'PREMIUM', 'Premium', 5000, 'PKR', 'per month',
   1000, 999999, 51200, 'Priority',
   '["Up to 1,000 students","Unlimited staff","All school modules","Advanced reports","Fee management","School website","Priority support"]',
   true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("planKey") DO UPDATE SET
  "name" = EXCLUDED."name",
  "price" = EXCLUDED."price",
  "currency" = EXCLUDED."currency",
  "period" = EXCLUDED."period",
  "maxStudents" = EXCLUDED."maxStudents",
  "maxTeachers" = EXCLUDED."maxTeachers",
  "storageMb" = EXCLUDED."storageMb",
  "supportTier" = EXCLUDED."supportTier",
  "features" = EXCLUDED."features",
  "isActive" = true,
  "updatedAt" = CURRENT_TIMESTAMP;

UPDATE "PlatformSetting"
SET "value" = '1', "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" = 'subscription.trialDays';
