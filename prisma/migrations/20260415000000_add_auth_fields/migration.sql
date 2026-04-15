-- AddColumn: auth/email fields added to User table
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "passwordResetToken"   TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "passwordResetExpires" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "pendingEmail"         TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "emailChangeToken"     TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "emailChangeExpires"   TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "mutedUntil"           TIMESTAMP(3);
