-- Restore the three public SchoolOS plans. Existing school subscriptions,
-- payments, school records and tenant data are intentionally not modified.
INSERT INTO "PlatformPlan"
  ("id", "planKey", "name", "price", "currency", "period", "maxStudents", "maxTeachers", "storageMb", "supportTier", "features", "isActive", "createdAt", "updatedAt")
VALUES
  (gen_random_uuid()::text, 'FREE_TRIAL', 'Free', 0, 'PKR', '1 day', 20, 3, 1024, 'Community',
   '["Up to 20 students","Basic dashboard","Basic attendance","One-day free trial"]', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'PROFESSIONAL', 'Professional', 3000, 'PKR', 'per month', 500, 50, 10240, 'Email + Chat',
   '["Up to 500 students","Up to 50 teachers and staff","Complete school management","Attendance, exams and results","Fee management and reports","School website and subdomain","Email + Chat support"]', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'PREMIUM', 'Premium', 5000, 'PKR', 'per month', 999999, 999999, 51200, 'Priority',
   '["Unlimited students and staff","Everything in Professional","Advanced reports and insights","Priority support","Expanded storage","Premium onboarding assistance"]', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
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

INSERT INTO "PlatformSetting" ("id", "key", "value", "type", "label", "description", "category", "updatedAt")
VALUES
  (gen_random_uuid()::text, 'subscription.defaultPlan', 'FREE_TRIAL', 'select', 'Default Plan', 'Default registration plan.', 'subscription', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'subscription.trialDays', '1', 'number', 'Trial Duration (days)', 'Free plan duration.', 'subscription', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'subscription.autoSuspend', 'true', 'toggle', 'Auto-Suspend on Expiry', 'Suspend schools after subscription expiry.', 'subscription', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET
  "value" = EXCLUDED."value",
  "updatedAt" = CURRENT_TIMESTAMP;

-- Keep the selected plan on pending registrations/requests as entered by the applicant.
