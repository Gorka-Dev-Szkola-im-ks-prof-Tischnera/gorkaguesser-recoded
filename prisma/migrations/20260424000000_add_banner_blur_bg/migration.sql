-- AddColumn: banner blur background preference
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "bannerBlurBg" BOOLEAN NOT NULL DEFAULT false;
