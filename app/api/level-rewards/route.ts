import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { grantsBannerUnlock } from '@/lib/unlocks'
import { currentSeason, readSeasonXp, seasonToJson } from '@/lib/season'
import { SEASON_TRACK_LENGTH, passProgress, seasonDaysLeft } from '@/lib/seasonPass'

export const dynamic = 'force-dynamic'

/*
 * Battle pass ("Karnet") rewards.
 *
 * Rows are the live season's LevelReward rows (one per level on a 100-level
 * track; prisma/seedSeasonPlanLekcji.ts and prisma/seedSummerRewards.ts) and
 * unlock by the player's pass tier: passProgress(User.seasonXp), the season
 * points earned next to every XP award (lib/seasonPass.ts). The account level
 * has its own curve and does not unlock anything here. A new season starts
 * both again and brings its own track (lib/seasonRoll.ts).
 * GET returns the season, the pass progress and the track with a
 * claimed/claimable flag per row; POST claims one.
 *
 * GET 200 {
 *   season: { key, number, name, label, startsAt, endsAt, preview, daysLeft },
 *   pass: { level, xpInLevel, xpForNext, pct, seasonXp, maxed, trackLength },
 *   userLevel,     (pass tier, the number the track compares against)
 *   accountLevel, userXP,   (account level and XP inside it)
 *   rewards: [{ id, name, description, icon, requiredLevel, rewardType,
 *     rewardValue, rewardItemId, itemCategory, frameEffect, titleEffect,
 *     pinEffect, nameEffect, stickerId, itemName, itemIcon, itemImageUrl,
 *     themeName, isMilestone, isMajor, claimed, claimable }],
 * }
 *
 * Idempotency: ClaimedReward has a unique (userId, rewardId) key and is written
 * in the same transaction as the payout. The findUnique check below is only a
 * friendly early 409; if two claims race, the second insert hits the unique key,
 * the whole transaction rolls back, and the player is paid once.
 */

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const userId = parseInt(session.user.id)
    const season = await currentSeason()
    const [user, rewards, claimed, seasonXp] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { level: true, experience: true } }),
      prisma.levelReward.findMany({ where: { isActive: true, season: season.key }, orderBy: { requiredLevel: 'asc' } }),
      prisma.claimedReward.findMany({ where: { userId }, select: { rewardId: true } }),
      readSeasonXp(userId, season),
    ])

    if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    const pass = passProgress(seasonXp)

    const claimedIds = new Set(claimed.map((c) => c.rewardId))

    // Pull cosmetic metadata for item rewards so the battle pass can render the
    // real thing instead of an emoji: the same <ItemArt> the shop shelf uses,
    // which needs the item's own name, art, frame effect and title effect.
    const itemIds = rewards.map((r) => r.rewardItemId).filter((id): id is number => id != null)
    const items = itemIds.length
      ? await prisma.shopItem.findMany({
          where: { id: { in: itemIds } },
          select: {
            id: true, category: true, frameEffect: true, titleEffect: true, pinEffect: true, nameEffect: true, stickerId: true,
            name: true, icon: true, imageUrl: true,
          },
        })
      : []
    const itemById = new Map(items.map((it) => [it.id, it]))

    return NextResponse.json({
      season: { ...seasonToJson(season), daysLeft: seasonDaysLeft(season.endsAt) },
      pass: { ...pass, trackLength: SEASON_TRACK_LENGTH },
      userLevel: pass.level,
      accountLevel: user.level,
      userXP: user.experience,
      rewards: rewards.map((r) => {
        const item = r.rewardItemId != null ? itemById.get(r.rewardItemId) : undefined
        return {
          id: r.id,
          name: r.name,
          description: r.description,
          icon: r.icon,
          requiredLevel: r.requiredLevel,
          rewardType: r.rewardType,
          rewardValue: r.rewardValue,
          rewardItemId: r.rewardItemId ?? null,
          itemCategory: item?.category ?? null,
          frameEffect: item?.frameEffect ?? null,
          titleEffect: item?.titleEffect ?? null,
          pinEffect: item?.pinEffect ?? null,
          nameEffect: item?.nameEffect ?? null,
          stickerId: item?.stickerId ?? null,
          /* The item's OWN name and art, not the reward row's. A reward is
             called "Font Cinzel" while the item is "Cinzel", and <ItemArt>
             renders a font by setting its name in that typeface, so handing it
             the reward's name would print the wrong word in the right font. */
          itemName: item?.name ?? null,
          itemIcon: item?.icon ?? null,
          itemImageUrl: item?.imageUrl ?? null,
          themeName: item?.category === 'profile_theme' ? (item?.name ?? null) : null,
          isMilestone: r.requiredLevel % 5 === 0,
          isMajor: r.requiredLevel % 10 === 0,
          claimed: claimedIds.has(r.id),
          claimable: !claimedIds.has(r.id) && pass.level >= r.requiredLevel,
        }
      }),
    })
  } catch (err) {
    console.error('[level rewards]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

const claimSchema = z.object({ rewardId: z.int32().positive() })

export async function POST(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const parsed = claimSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return NextResponse.json({ error: 'Bad request' }, { status: 400 })

    const userId = parseInt(session.user.id)
    const season = await currentSeason()
    const [user, reward, alreadyClaimed] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { isBanned: true } }),
      prisma.levelReward.findUnique({ where: { id: parsed.data.rewardId } }),
      prisma.claimedReward.findUnique({ where: { userId_rewardId: { userId, rewardId: parsed.data.rewardId } } }),
    ])

    if (!user || !reward) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (user.isBanned) return NextResponse.json({ error: 'Konto zablokowane' }, { status: 403 })
    // Retired rows stay in the table as isActive:false (retireReward in
    // prisma/seasonTrack.ts keeps claim history), and GET never lists them,
    // but a claim by id used to pay them out anyway.
    if (!reward.isActive) return NextResponse.json({ error: 'Ta nagroda nie jest już dostępna' }, { status: 410 })
    // Only the live season's track pays out: a past season's unclaimed rows
    // close with it, and a future season's cannot be claimed early.
    if (reward.season !== season.key) return NextResponse.json({ error: 'Ta nagroda jest z innego sezonu' }, { status: 410 })
    if (alreadyClaimed) return NextResponse.json({ error: 'Nagroda już odebrana' }, { status: 409 })
    const passLevel = passProgress(await readSeasonXp(userId, season)).level
    if (passLevel < reward.requiredLevel) return NextResponse.json({ error: 'Za niski poziom karnetu' }, { status: 403 })

    if (reward.rewardType === 'item') {
      if (!reward.rewardItemId) return NextResponse.json({ error: 'Brak przedmiotu' }, { status: 500 })
      const shopItem = await prisma.shopItem.findUnique({ where: { id: reward.rewardItemId } })
      await prisma.$transaction([
        prisma.claimedReward.create({ data: { userId, rewardId: reward.id } }),
        /* A consumable has to stack. The empty `update: {}` this replaces meant a
           player who already owned "XP Boost x2 (24h)" claimed the level-16
           reward and received nothing at all: the upsert found the row and did
           nothing to it. Cosmetics are owned once, so they keep the no-op.
           Same rule the shop uses (app/api/shop/buy/route.ts) and the same
           increment chest drops use (app/api/chests/collect/route.ts). */
        prisma.userInventory.upsert({
          where: { userId_itemId: { userId, itemId: reward.rewardItemId } },
          create: { userId, itemId: reward.rewardItemId },
          update:
            shopItem?.category === 'boost' || shopItem?.itemType === 'consumable'
              ? { quantity: { increment: 1 } }
              : {},
        }),
        // Only "Odblokowanie banera" flips the banner flag (lib/unlocks.ts).
        ...(grantsBannerUnlock(shopItem)
          ? [prisma.user.update({ where: { id: userId }, data: { bannerUnlocked: true } })]
          : []),
      ])
    } else {
      const update = reward.rewardType === 'coins'
        ? { coins: { increment: reward.rewardValue } }
        : { gems: { increment: reward.rewardValue } }
      await prisma.$transaction([
        prisma.user.update({ where: { id: userId }, data: update }),
        prisma.claimedReward.create({ data: { userId, rewardId: reward.id } }),
      ])
    }

    return NextResponse.json({
      success: true,
      reward: { type: reward.rewardType, value: reward.rewardValue, name: reward.name },
    })
  } catch (err) {
    // Two claims raced past the early check; the unique key let one through.
    if ((err as { code?: string } | null)?.code === 'P2002') {
      return NextResponse.json({ error: 'Nagroda już odebrana' }, { status: 409 })
    }
    console.error('[level reward claim]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
