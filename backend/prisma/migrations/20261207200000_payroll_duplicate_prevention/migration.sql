-- Fail safely instead of deleting or rewriting existing payroll records.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "Payroll"
    WHERE "teacherId" IS NOT NULL
    GROUP BY "schoolId", "teacherId", "month", "year"
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate teacher payroll rows exist. Reconcile them before applying payroll uniqueness.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM "Payroll"
    WHERE "staffId" IS NOT NULL
    GROUP BY "schoolId", "staffId", "month", "year"
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate staff payroll rows exist. Reconcile them before applying payroll uniqueness.';
  END IF;
END $$;

-- Nullable unique keys preserve existing non-payroll account entries.
ALTER TABLE "AccountEntry"
ADD COLUMN "payrollId" TEXT;

CREATE UNIQUE INDEX "AccountEntry_payrollId_key"
ON "AccountEntry"("payrollId");

ALTER TABLE "AccountEntry"
ADD CONSTRAINT "AccountEntry_payrollId_fkey"
FOREIGN KEY ("payrollId") REFERENCES "Payroll"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

CREATE UNIQUE INDEX "Payroll_schoolId_teacherId_month_year_key"
ON "Payroll"("schoolId", "teacherId", "month", "year");

CREATE UNIQUE INDEX "Payroll_schoolId_staffId_month_year_key"
ON "Payroll"("schoolId", "staffId", "month", "year");
