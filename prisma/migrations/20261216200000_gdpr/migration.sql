-- CreateEnum
CREATE TYPE "DataRequestKind" AS ENUM ('ACCESS', 'DELETE');

-- CreateEnum
CREATE TYPE "DataRequestStatus" AS ENUM ('UNVERIFIED', 'VERIFIED', 'COMPLETED', 'REJECTED');

-- AlterTable

-- CreateTable
CREATE TABLE "DataRequest" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "kind" "DataRequestKind" NOT NULL,
    "locale" TEXT NOT NULL,
    "status" "DataRequestStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "verifiedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "note" TEXT,
    "ipHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DataRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrivacySettings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "retentionEnabled" BOOLEAN NOT NULL DEFAULT false,
    "completedMonths" INTEGER NOT NULL DEFAULT 24,
    "closedMonths" INTEGER NOT NULL DEFAULT 6,
    "lastRunAt" TIMESTAMP(3),
    "lastRunAnonymized" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PrivacySettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DataRequest_tokenHash_key" ON "DataRequest"("tokenHash");

-- CreateIndex
CREATE INDEX "DataRequest_status_createdAt_idx" ON "DataRequest"("status", "createdAt");

