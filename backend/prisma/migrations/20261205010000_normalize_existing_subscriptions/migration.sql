-- Normalize current subscription entitlements to SchoolOS's only public plan.
-- Payment ledger/history remains untouched; subscription status and expiry are preserved.
UPDATE "Subscription"
SET
  "plan" = 'PROFESSIONAL',
  "amount" = 3000,
  "currency" = 'PKR'
WHERE "plan" IS DISTINCT FROM 'PROFESSIONAL';
