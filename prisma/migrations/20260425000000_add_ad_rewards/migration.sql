-- CreateTable
CREATE TABLE "AdReward" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "tier" INTEGER NOT NULL,
    "gameRef" TEXT,
    "awardedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdReward_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AdReward_userId_type_awardedAt_idx" ON "AdReward"("userId", "type", "awardedAt");

-- CreateIndex
CREATE UNIQUE INDEX "AdReward_userId_type_gameRef_key" ON "AdReward"("userId", "type", "gameRef");

-- AddForeignKey
ALTER TABLE "AdReward" ADD CONSTRAINT "AdReward_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
