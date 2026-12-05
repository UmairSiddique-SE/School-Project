-- Additive, backward-compatible migration for persistent Communication, WhatsApp, Question Paper, and QR Attendance modules

CREATE TABLE IF NOT EXISTS "CommunicationThread" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "parentUserId" TEXT NOT NULL,
    "teacherUserId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CommunicationThread_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "CommunicationMessage" (
    "id" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "senderRole" TEXT NOT NULL,
    "senderName" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "attachmentUrl" TEXT,
    "attachmentSizeBytes" INTEGER,
    "attachmentMimeType" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CommunicationMessage_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "WhatsAppConfig" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "phoneNumberId" TEXT,
    "accessToken" TEXT,
    "isEnabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "WhatsAppConfig_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "WhatsAppDeliveryLog" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "recipientPhone" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "templateName" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "errorMessage" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WhatsAppDeliveryLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "QuestionBankItem" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "chapter" TEXT NOT NULL,
    "topic" TEXT,
    "type" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL,
    "marks" INTEGER NOT NULL,
    "prompt" TEXT NOT NULL,
    "options" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "answerKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "QuestionBankItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "QuestionPaper" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "durationMinutes" INTEGER NOT NULL DEFAULT 60,
    "totalMarks" INTEGER NOT NULL,
    "instructions" TEXT NOT NULL DEFAULT 'Attempt all questions.',
    "questionIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "QuestionPaper_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "QrAttendanceCredential" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "QrAttendanceCredential_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "QrAttendanceScan" (
    "id" TEXT NOT NULL,
    "schoolId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "scannedBy" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'CLASSROOM',
    "scanDate" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "QrAttendanceScan_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "WhatsAppConfig_schoolId_key" ON "WhatsAppConfig"("schoolId");
CREATE UNIQUE INDEX IF NOT EXISTS "QrAttendanceCredential_tokenHash_key" ON "QrAttendanceCredential"("tokenHash");
CREATE UNIQUE INDEX IF NOT EXISTS "QrAttendanceScan_schoolId_studentId_mode_scanDate_key" ON "QrAttendanceScan"("schoolId", "studentId", "mode", "scanDate");

DO $$ BEGIN
  ALTER TABLE "CommunicationMessage" ADD CONSTRAINT "CommunicationMessage_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "CommunicationThread"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;

-- Query indexes declared by the Prisma schema.
CREATE INDEX IF NOT EXISTS "CommunicationThread_schoolId_parentUserId_idx" ON "CommunicationThread"("schoolId", "parentUserId");
CREATE INDEX IF NOT EXISTS "CommunicationThread_schoolId_teacherUserId_idx" ON "CommunicationThread"("schoolId", "teacherUserId");
CREATE INDEX IF NOT EXISTS "CommunicationThread_schoolId_studentId_idx" ON "CommunicationThread"("schoolId", "studentId");
CREATE INDEX IF NOT EXISTS "CommunicationMessage_threadId_createdAt_idx" ON "CommunicationMessage"("threadId", "createdAt");
CREATE INDEX IF NOT EXISTS "WhatsAppDeliveryLog_schoolId_createdAt_idx" ON "WhatsAppDeliveryLog"("schoolId", "createdAt");
CREATE INDEX IF NOT EXISTS "QuestionBankItem_schoolId_classId_subjectId_idx" ON "QuestionBankItem"("schoolId", "classId", "subjectId");
CREATE INDEX IF NOT EXISTS "QuestionPaper_schoolId_classId_subjectId_idx" ON "QuestionPaper"("schoolId", "classId", "subjectId");
CREATE INDEX IF NOT EXISTS "QrAttendanceCredential_schoolId_studentId_isActive_idx" ON "QrAttendanceCredential"("schoolId", "studentId", "isActive");
CREATE INDEX IF NOT EXISTS "QrAttendanceScan_schoolId_scanDate_idx" ON "QrAttendanceScan"("schoolId", "scanDate");
