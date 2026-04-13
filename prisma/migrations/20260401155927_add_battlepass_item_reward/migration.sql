-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_LevelReward" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "icon" TEXT NOT NULL DEFAULT '🎁',
    "requiredLevel" INTEGER NOT NULL,
    "rewardType" TEXT NOT NULL,
    "rewardValue" INTEGER NOT NULL,
    "rewardItemId" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LevelReward_rewardItemId_fkey" FOREIGN KEY ("rewardItemId") REFERENCES "ShopItem" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_LevelReward" ("createdAt", "description", "icon", "id", "isActive", "name", "requiredLevel", "rewardType", "rewardValue") SELECT "createdAt", "description", "icon", "id", "isActive", "name", "requiredLevel", "rewardType", "rewardValue" FROM "LevelReward";
DROP TABLE "LevelReward";
ALTER TABLE "new_LevelReward" RENAME TO "LevelReward";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
