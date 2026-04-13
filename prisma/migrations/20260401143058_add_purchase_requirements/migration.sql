-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ShopItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "icon" TEXT NOT NULL DEFAULT '📦',
    "imageUrl" TEXT,
    "category" TEXT NOT NULL,
    "itemType" TEXT NOT NULL DEFAULT 'cosmetic',
    "rarity" TEXT NOT NULL DEFAULT 'common',
    "isPermanent" BOOLEAN NOT NULL DEFAULT false,
    "price" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "onSale" BOOLEAN NOT NULL DEFAULT false,
    "salePercent" INTEGER NOT NULL DEFAULT 0,
    "originalPrice" INTEGER,
    "saleEndsAt" DATETIME,
    "stock" INTEGER NOT NULL DEFAULT -1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDailyFree" BOOLEAN NOT NULL DEFAULT false,
    "rotationActive" BOOLEAN NOT NULL DEFAULT true,
    "isLimitedEdition" BOOLEAN NOT NULL DEFAULT false,
    "limitedUntil" DATETIME,
    "requiresItemId" INTEGER,
    "requiredLevel" INTEGER NOT NULL DEFAULT 0,
    "requiredGamesPlayed" INTEGER NOT NULL DEFAULT 0,
    "requiredTotalScore" INTEGER NOT NULL DEFAULT 0,
    "requiredDailyStreak" INTEGER NOT NULL DEFAULT 0,
    "particleColor" TEXT,
    "particleImageUrl" TEXT,
    "titleEffect" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_ShopItem" ("category", "createdAt", "currency", "description", "icon", "id", "imageUrl", "isActive", "isDailyFree", "isLimitedEdition", "isPermanent", "itemType", "limitedUntil", "name", "onSale", "originalPrice", "particleColor", "particleImageUrl", "price", "rarity", "requiresItemId", "rotationActive", "saleEndsAt", "salePercent", "stock", "titleEffect") SELECT "category", "createdAt", "currency", "description", "icon", "id", "imageUrl", "isActive", "isDailyFree", "isLimitedEdition", "isPermanent", "itemType", "limitedUntil", "name", "onSale", "originalPrice", "particleColor", "particleImageUrl", "price", "rarity", "requiresItemId", "rotationActive", "saleEndsAt", "salePercent", "stock", "titleEffect" FROM "ShopItem";
DROP TABLE "ShopItem";
ALTER TABLE "new_ShopItem" RENAME TO "ShopItem";
CREATE TABLE "new_User" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "username" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "bio" TEXT NOT NULL DEFAULT '',
    "instagram" TEXT NOT NULL DEFAULT '',
    "discord" TEXT NOT NULL DEFAULT '',
    "avatarUrl" TEXT,
    "bannerUrl" TEXT,
    "coins" INTEGER NOT NULL DEFAULT 0,
    "gems" INTEGER NOT NULL DEFAULT 0,
    "totalScore" INTEGER NOT NULL DEFAULT 0,
    "level" INTEGER NOT NULL DEFAULT 1,
    "experience" INTEGER NOT NULL DEFAULT 0,
    "gamesPlayed" INTEGER NOT NULL DEFAULT 0,
    "wins" INTEGER NOT NULL DEFAULT 0,
    "versusWins" INTEGER NOT NULL DEFAULT 0,
    "isAdmin" BOOLEAN NOT NULL DEFAULT false,
    "isModerator" BOOLEAN NOT NULL DEFAULT false,
    "warnCount" INTEGER NOT NULL DEFAULT 0,
    "isBanned" BOOLEAN NOT NULL DEFAULT false,
    "banReason" TEXT,
    "lastDailyClaimedAt" DATETIME,
    "dailyStreak" INTEGER NOT NULL DEFAULT 0,
    "lastWeeklyClaimedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "equippedFrameId" INTEGER,
    "equippedThemeId" INTEGER,
    "equippedTitleId" INTEGER,
    "bannerUnlocked" BOOLEAN NOT NULL DEFAULT false,
    "totalPlaytimeMs" BIGINT NOT NULL DEFAULT 0
);
INSERT INTO "new_User" ("avatarUrl", "banReason", "bannerUnlocked", "bannerUrl", "bio", "coins", "createdAt", "dailyStreak", "discord", "email", "equippedFrameId", "equippedThemeId", "equippedTitleId", "experience", "gamesPlayed", "gems", "id", "instagram", "isAdmin", "isBanned", "isModerator", "lastDailyClaimedAt", "lastWeeklyClaimedAt", "level", "passwordHash", "totalScore", "username", "versusWins", "warnCount", "wins") SELECT "avatarUrl", "banReason", "bannerUnlocked", "bannerUrl", "bio", "coins", "createdAt", "dailyStreak", "discord", "email", "equippedFrameId", "equippedThemeId", "equippedTitleId", "experience", "gamesPlayed", "gems", "id", "instagram", "isAdmin", "isBanned", "isModerator", "lastDailyClaimedAt", "lastWeeklyClaimedAt", "level", "passwordHash", "totalScore", "username", "versusWins", "warnCount", "wins" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
