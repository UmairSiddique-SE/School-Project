CREATE TABLE "GoogleClassroomConnection" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "googleEmail" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "accessToken" TEXT NOT NULL,
  "refreshToken" TEXT,
  "tokenExpiresAt" TIMESTAMP(3),
  "scopes" TEXT,
  "connectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GoogleClassroomConnection_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "GoogleClassroomCourse" (
  "id" TEXT NOT NULL,
  "schoolId" TEXT NOT NULL,
  "sectionId" TEXT NOT NULL,
  "googleCourseId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "sectionName" TEXT,
  "alternateLink" TEXT,
  "syncStatus" TEXT NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GoogleClassroomCourse_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "GoogleClassroomConnection_schoolId_userId_key" ON "GoogleClassroomConnection"("schoolId", "userId");
CREATE INDEX "GoogleClassroomConnection_schoolId_role_idx" ON "GoogleClassroomConnection"("schoolId", "role");
CREATE UNIQUE INDEX "GoogleClassroomCourse_sectionId_key" ON "GoogleClassroomCourse"("sectionId");
CREATE UNIQUE INDEX "GoogleClassroomCourse_googleCourseId_key" ON "GoogleClassroomCourse"("googleCourseId");
CREATE INDEX "GoogleClassroomCourse_schoolId_idx" ON "GoogleClassroomCourse"("schoolId");
ALTER TABLE "GoogleClassroomConnection" ADD CONSTRAINT "GoogleClassroomConnection_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GoogleClassroomConnection" ADD CONSTRAINT "GoogleClassroomConnection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GoogleClassroomCourse" ADD CONSTRAINT "GoogleClassroomCourse_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "School"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GoogleClassroomCourse" ADD CONSTRAINT "GoogleClassroomCourse_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "Section"("id") ON DELETE CASCADE ON UPDATE CASCADE;
