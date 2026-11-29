ALTER TABLE "Teacher" ADD COLUMN IF NOT EXISTS "cnic" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "Teacher_schoolId_cnic_key" ON "Teacher"("schoolId", "cnic");
