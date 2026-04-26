-- AlterTable: add referral fields to User
ALTER TABLE "User"
  ADD COLUMN "referralCode" TEXT,
  ADD COLUMN "referredById" INTEGER,
  ADD COLUMN "referralQualified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "referralSelfRewarded" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "referralPartnerRewarded" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex: referralCode must be unique (nullable unique)
CREATE UNIQUE INDEX "User_referralCode_key" ON "User"("referralCode");

-- AddForeignKey: self-referential for referrals
ALTER TABLE "User" ADD CONSTRAINT "User_referredById_fkey"
  FOREIGN KEY ("referredById") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
