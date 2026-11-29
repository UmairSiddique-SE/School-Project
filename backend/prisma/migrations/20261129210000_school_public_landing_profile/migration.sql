ALTER TABLE "School"
ADD COLUMN "heroImageUrl" TEXT,
ADD COLUMN "mission" TEXT,
ADD COLUMN "vision" TEXT,
ADD COLUMN "principalName" TEXT,
ADD COLUMN "principalMessage" TEXT,
ADD COLUMN "galleryUrls" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
