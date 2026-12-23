-- Requests sent through the Telegram bot: answers go to the client's chat, an email is not required there.
ALTER TABLE "Booking" ALTER COLUMN "email" DROP NOT NULL;
ALTER TABLE "Booking" ADD COLUMN "telegramChatId" TEXT;
CREATE INDEX "Booking_telegramChatId_idx" ON "Booking"("telegramChatId");

ALTER TABLE "TelegramBot" ADD COLUMN "look" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "TelegramDraft" (
    "chatId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TelegramDraft_pkey" PRIMARY KEY ("chatId")
);
CREATE INDEX "TelegramDraft_updatedAt_idx" ON "TelegramDraft"("updatedAt");
