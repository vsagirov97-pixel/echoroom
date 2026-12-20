-- AlterTable

-- CreateTable
CREATE TABLE "Integration" (
    "id" TEXT NOT NULL,
    "refreshTokenEnc" TEXT,
    "accountEmail" TEXT,
    "calendarId" TEXT NOT NULL DEFAULT 'primary',
    "connectedAt" TIMESTAMP(3),
    "busyCache" JSONB,
    "busyCacheFrom" TIMESTAMP(3),
    "busyCacheTo" TIMESTAMP(3),
    "busyCachedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "lastErrorAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Integration_pkey" PRIMARY KEY ("id")
);

