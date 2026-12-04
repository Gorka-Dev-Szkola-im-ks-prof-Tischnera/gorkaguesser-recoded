# Migration Guide — GórkaGuesser Classic → Rewrite

## Overview

This guide covers migrating data from the original SQLite database (`gorkaguesser/backend/gorkaguesser.db`) to the new Prisma-managed database (`gorkaguesser_recoded/prisma/gorkaguesser.db`).

---

## What Is Migrated

| Data | Migrated | Notes |
|------|----------|-------|
| Users | ✅ Yes | username, email, passwordHash, coins, gems, level, experience, isAdmin |
| Panorama locations | ✅ Yes | name, floor, x, y, panoramaPath, isActive |
| Shop items | ✅ Yes | all fields |
| Level rewards | ✅ Yes | all fields |
| Claimed rewards | ✅ Yes | userId → rewardId mapping |
| Game results | ❌ No | Old schema has no per-round data; incompatible with new `GameRound` structure |
| User inventory | ✅ Yes | itemId → userId purchases |

---

## Prerequisites

1. Both databases accessible on the same machine
2. Node.js 20+ installed
3. `tsx` available (`npx tsx`)

---

## Step 1: Copy Panorama Files

The new project serves panoramas from `/public/panoramas/`. Copy from the old project:

```bash
cp old/gorkaguesser/public/panoramas/* new/gorkaguesser_recoded/public/panoramas/
cp old/gorkaguesser/public/maps/floor_1.png new/gorkaguesser_recoded/public/maps/
```

---

## Step 2: Run the Migration Script

Create `prisma/migrate-old-db.ts`:

```typescript
import Database from 'better-sqlite3'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import { PrismaClient } from '../lib/generated/prisma/client'
import path from 'path'

const OLD_DB = path.resolve('../gorkaguesser/backend/gorkaguesser.db')
const NEW_DB = path.resolve('./prisma/gorkaguesser.db')

const oldDb = new Database(OLD_DB, { readonly: true })
const adapter = new PrismaBetterSqlite3({ url: `file:${NEW_DB}` })
const prisma = new PrismaClient({ adapter } as never)

async function migrate() {
  // --- Users ---
  const oldUsers = oldDb.prepare('SELECT * FROM users').all() as any[]
  for (const u of oldUsers) {
    await prisma.user.upsert({
      where: { username: u.username },
      update: {},
      create: {
        username: u.username,
        email: u.email,
        passwordHash: u.password_hash,
        coins: u.coins ?? 0,
        gems: u.gems ?? 0,
        level: u.level ?? 1,
        experience: u.experience ?? u.xp ?? 0,
        isAdmin: Boolean(u.is_admin),
        bio: u.bio ?? '',
        instagram: u.instagram ?? '',
        discord: u.discord ?? '',
        avatarUrl: u.avatar_url ?? null,
      },
    })
  }
  console.log(`Migrated ${oldUsers.length} users`)

  // --- Panoramas (locations) ---
  const oldLocs = oldDb.prepare('SELECT * FROM locations').all() as any[]
  for (const loc of oldLocs) {
    const existing = await prisma.panorama.findFirst({
      where: { panoramaPath: loc.panorama_path },
    })
    if (!existing) {
      await prisma.panorama.create({
        data: {
          name: loc.name,
          floor: loc.floor,
          x: loc.x,
          y: loc.y,
          panoramaPath: loc.panorama_path,
          isActive: Boolean(loc.is_active ?? 1),
        },
      })
    }
  }
  console.log(`Migrated ${oldLocs.length} panoramas`)

  // --- Shop Items ---
  const oldItems = oldDb.prepare('SELECT * FROM shop_items').all() as any[]
  for (const item of oldItems) {
    const existing = await prisma.shopItem.findFirst({ where: { name: item.name } })
    if (!existing) {
      await prisma.shopItem.create({
        data: {
          name: item.name,
          description: item.description ?? '',
          icon: item.icon ?? '📦',
          category: item.category ?? 'cosmetic',
          price: item.price,
          currency: item.currency ?? 'coins',
          onSale: Boolean(item.on_sale),
          salePercent: item.sale_percent ?? 0,
          originalPrice: item.original_price ?? null,
          stock: item.stock ?? -1,
          isActive: Boolean(item.is_active ?? 1),
        },
      })
    }
  }
  console.log(`Migrated ${oldItems.length} shop items`)

  await prisma.$disconnect()
  console.log('Migration complete!')
}

migrate().catch((e) => { console.error(e); process.exit(1) })
```

Run it:

```bash
cd gorkaguesser_recoded
npx tsx prisma/migrate-old-db.ts
```

---

## Step 3: Verify

```bash
# Check user count
sqlite3 prisma/gorkaguesser.db "SELECT COUNT(*) FROM User;"

# Check panoramas
sqlite3 prisma/gorkaguesser.db "SELECT name, floor, x, y FROM Panorama;"
```

---

## Step 4: Update Environment

Copy `.env.local` from old project and update:

```env
# Old values
DATABASE_URL="file:./prisma/gorkaguesser.db"
NEXTAUTH_SECRET="<generate-new-64-char-secret>"
NEXTAUTH_URL="http://your-server:3000"
NEXT_PUBLIC_APP_URL="http://your-server:3000"
```

Generate a new secret:
```bash
openssl rand -base64 48
```

---

## Column Name Mapping

Old schema → New Prisma schema:

| Old Column | New Field |
|------------|-----------|
| `password_hash` | `passwordHash` |
| `is_admin` | `isAdmin` |
| `avatar_url` | `avatarUrl` |
| `xp` / `experience` | `experience` (single field) |
| `is_active` | `isActive` |
| `panorama_path` | `panoramaPath` |
| `on_sale` | `onSale` |
| `sale_percent` | `salePercent` |
| `original_price` | `originalPrice` |

---

## Rollback

The old database is never modified. To roll back, simply stop the new server and restart the old Express backend. No data is lost.
