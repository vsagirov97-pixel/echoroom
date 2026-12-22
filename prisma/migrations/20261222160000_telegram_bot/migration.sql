-- CreateTable
CREATE TABLE "TelegramBot" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "username" TEXT,
    "enabledAt" TIMESTAMP(3),
    "ownerChatId" TEXT,
    "ownerName" TEXT,
    "linkCodeHash" TEXT,
    "linkExpiresAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TelegramBot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TelegramChat" (
    "id" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TelegramChat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TelegramRelay" (
    "ownerChatId" TEXT NOT NULL,
    "messageId" INTEGER NOT NULL,
    "chatId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TelegramRelay_pkey" PRIMARY KEY ("ownerChatId","messageId")
);

-- CreateIndex
CREATE INDEX "TelegramChat_updatedAt_idx" ON "TelegramChat"("updatedAt");

-- CreateIndex
CREATE INDEX "TelegramRelay_createdAt_idx" ON "TelegramRelay"("createdAt");
