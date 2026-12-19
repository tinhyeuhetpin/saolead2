CREATE TABLE "OpenDirectoryPlace" (
    "id" TEXT NOT NULL,
    "businessName" TEXT NOT NULL,
    "nameNormalized" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "areaMatch" TEXT NOT NULL,
    "industry" TEXT NOT NULL,
    "address" TEXT,
    "phone" TEXT,
    "phoneSearch" TEXT,
    "hasPhone" BOOLEAN NOT NULL DEFAULT false,
    "websiteUrl" TEXT,
    "confidence" DOUBLE PRECISION,
    "sourceRelease" TEXT NOT NULL,
    "sourceProviders" TEXT NOT NULL,
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OpenDirectoryPlace_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "OpenDirectoryPlace_area_industry_hasPhone_idx" ON "OpenDirectoryPlace"("area", "industry", "hasPhone");
CREATE INDEX "OpenDirectoryPlace_industry_hasPhone_idx" ON "OpenDirectoryPlace"("industry", "hasPhone");
CREATE INDEX "OpenDirectoryPlace_nameNormalized_idx" ON "OpenDirectoryPlace"("nameNormalized");
