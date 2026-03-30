-- AlterTable
ALTER TABLE "Notification" ADD COLUMN "link" TEXT;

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
    "requiresItemId" INTEGER,
    "particleColor" TEXT,
    "particleImageUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_ShopItem" ("category", "createdAt", "currency", "description", "icon", "id", "imageUrl", "isActive", "isDailyFree", "itemType", "name", "onSale", "originalPrice", "price", "requiresItemId", "rotationActive", "saleEndsAt", "salePercent", "stock") SELECT "category", "createdAt", "currency", "description", "icon", "id", "imageUrl", "isActive", "isDailyFree", "itemType", "name", "onSale", "originalPrice", "price", "requiresItemId", "rotationActive", "saleEndsAt", "salePercent", "stock" FROM "ShopItem";
DROP TABLE "ShopItem";
ALTER TABLE "new_ShopItem" RENAME TO "ShopItem";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
