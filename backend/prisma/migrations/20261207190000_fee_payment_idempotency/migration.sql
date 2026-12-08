-- Add an optional idempotency key so retried/offline fee collection requests
-- return the original receipt instead of recording duplicate payments.
ALTER TABLE "FeePayment"
ADD COLUMN "idempotencyKey" TEXT;

CREATE UNIQUE INDEX "FeePayment_idempotencyKey_key"
ON "FeePayment"("idempotencyKey");
