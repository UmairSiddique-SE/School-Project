ALTER TABLE "HomeworkSubmission"
  ADD COLUMN "status" TEXT NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "googleSubmissionId" TEXT;
