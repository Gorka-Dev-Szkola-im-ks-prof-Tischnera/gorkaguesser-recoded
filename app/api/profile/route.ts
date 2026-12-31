/**
 * GET /api/profile: everything the signed-in player's own profile shows, with
 * the private half (e-mail, coins, boosts, the backpack, the school account).
 * PATCH /api/profile: name, description, socials and the cover, any part of it.
 *
 * What it has in common with somebody else's profile comes from
 * lib/profileSocial.ts. The shapes are in lib/profileSocialTypes.ts.
 */
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { BIO_MAX, BIO_STYLES } from '@/lib/apiTypes'
import { auth } from '@/lib/auth'
import { readBioFacts, readBioStyle } from '@/lib/bio'
import { invalidateCosmetics } from '@/lib/cosmetics'
import { toLinkView } from '@/lib/gorkaapi/accounts'
import { isGorkaApiConfigured } from '@/lib/gorkaapi/config'
import { requireSameOrigin } from '@/lib/originCheck'
import { prisma } from '@/lib/prisma'
import { containsProfanity } from '@/lib/profanity'
import { loadProfileBase, PROFILE_ITEM_SELECT, PROFILE_SELECT, toProfileItem } from '@/lib/profileSocial'
import type { OwnProfileAnswer, SavedProfile } from '@/lib/profileSocialTypes'
import { currentSeasonSafe } from '@/lib/season'
import { loadSeasonIndex } from '@/lib/seasonItems'
import { grantsBannerUnlock, hasBannerUnlock } from '@/lib/unlocks'
import { canBringBack, rememberCover } from './cover'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const userId = parseInt(session.user.id)
    // Touch lastActiveAt (fire-and-forget, don't await)
    prisma.user.update({ where: { id: userId }, data: { lastActiveAt: new Date() } }).catch(() => {})
    // Whoever asks first in a new season starts it, levels included. So this
    // comes before the account is read, or the first answer has the old level.
    await currentSeasonSafe()
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        ...PROFILE_SELECT,
        email: true, coins: true, gems: true, versusWins: true, lastActiveAt: true,
        // Whether the account can be signed into with a password at all. An
        // account created by the GorkaAPI flow cannot, which is what stops the
        // profile page from offering to unlink the only way in.
        hasPassword: true,
        xpBoostActiveUntil: true, xpBoostMultiplier: true,
        coinsBoostActiveUntil: true, coinsBoostMultiplier: true,
        inventory: {
          select: {
            id: true, itemId: true, quantity: true, purchasedAt: true,
            item: {
              select: {
                ...PROFILE_ITEM_SELECT,
                itemType: true, boostKind: true, boostMultiplier: true, boostDurationMs: true, chestTierKey: true,
              },
            },
          },
          orderBy: { purchasedAt: 'desc' },
        },
        gorkaApiLink: {
          select: { id: true, username: true, displayName: true, class: true, role: true, linkedAt: true, lastLoginAt: true },
        },
      },
    })
    const base = user && (await loadProfileBase(user, userId))
    if (!base) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    const seasons = await loadSeasonIndex()
    // The User columns say what is worn (the equip routes write them), not UserInventory.isEquipped.
    const worn = new Set([
      user.equippedFrameId, user.equippedThemeId, user.equippedTitleId, user.equippedFontId, user.equippedNameStyleId, user.equippedPinId,
    ])

    return NextResponse.json({
      ...base,
      // A chest or a class reward hands out the unlock without setting the flag.
      bannerUnlocked: base.bannerUnlocked || user.inventory.some((row) => grantsBannerUnlock(row.item)),
      email: user.email,
      coins: user.coins,
      gems: user.gems,
      experience: user.experience,
      versusWins: user.versusWins,
      lastActiveAt: user.lastActiveAt?.toISOString() ?? null,
      hasPassword: user.hasPassword,
      // The raw relation row never reaches the client: it is reshaped into the
      // view the profile page reads, so the two cannot drift apart.
      gorkaApi: { enabled: isGorkaApiConfigured(), link: user.gorkaApiLink ? toLinkView(user.gorkaApiLink) : null },
      xpBoostActiveUntil: user.xpBoostActiveUntil?.toISOString() ?? null,
      xpBoostMultiplier: user.xpBoostMultiplier,
      coinsBoostActiveUntil: user.coinsBoostActiveUntil?.toISOString() ?? null,
      coinsBoostMultiplier: user.coinsBoostMultiplier,
      equippedFrameId: user.equippedFrameId,
      equippedThemeId: user.equippedThemeId,
      equippedTitleId: user.equippedTitleId,
      equippedFontId: user.equippedFontId,
      equippedNameStyleId: user.equippedNameStyleId,
      equippedPinId: user.equippedPinId,
      inventory: user.inventory.map(({ id, itemId, quantity, purchasedAt, item }) => ({
        inventoryId: id,
        itemId,
        quantity,
        isEquipped: worn.has(itemId),
        purchasedAt: purchasedAt.toISOString(),
        item: {
          ...toProfileItem(item, seasons),
          itemType: item.itemType,
          boostKind: item.boostKind,
          boostMultiplier: item.boostMultiplier,
          boostDurationMs: item.boostDurationMs,
          chestTierKey: item.chestTierKey,
        },
      })),
    } satisfies OwnProfileAnswer)
  } catch (err) {
    console.error('[profile]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

/** What a player types, without control characters (Postgres refuses NUL) and without spaces around it. The description keeps its lines. */
const clean = (text: string) => text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim()
const typed = (max: number, long: string) => z.string().max(max, long).transform(clean)

const changeSchema = z.object({
  displayName: z.string().trim().min(1, 'Podaj nazwę').max(32, 'Nazwa może mieć najwyżej 32 znaki')
    .regex(/^[\p{L}\p{N}\p{M}_\- ]+$/u, 'Nazwa wyświetlana zawiera niedozwolone znaki').optional(),
  bio: typed(BIO_MAX, `Opis może mieć najwyżej ${BIO_MAX} znaków`).optional(),
  bioStyle: z.enum(BIO_STYLES, { message: 'Nie ma takiego wyglądu opisu' }).optional(),
  bioFacts: z.record(z.string(), z.unknown()).transform(readBioFacts).optional(),
  instagram: typed(50, 'Instagram może mieć najwyżej 50 znaków').optional(),
  discord: typed(50, 'Discord może mieć najwyżej 50 znaków').optional(),
  bannerUrl: z.string().nullable().optional(),
  bannerY: z.number().min(0, 'Tło nie może być aż tak wysoko').max(100, 'Tło nie może być aż tak nisko').transform(Math.round).optional(),
  bannerBlurBg: z.boolean().optional(),
})

export async function PATCH(request: Request) {
  const forbidden = requireSameOrigin(request)
  if (forbidden) return forbidden
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const userId = parseInt(session.user.id)
    const parsed = changeSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      const [issue] = parsed.error.issues
      return NextResponse.json({ error: issue.code === 'invalid_type' ? 'Nieprawidłowe dane' : issue.message }, { status: 400 })
    }
    const change = parsed.data

    if (change.displayName && containsProfanity(change.displayName)) {
      return NextResponse.json({ error: 'Niedozwolona nazwa wyświetlana' }, { status: 400 })
    }
    // The editors send the text and the cover along when only their look changes. What is stored already is no news and passes:
    // a description can be older than the filter, a cover can have an address from before the pictures moved.
    const stored = change.bio || change.bannerUrl !== undefined ? await prisma.user.findUnique({ where: { id: userId }, select: { bio: true, bannerUrl: true } }) : null
    if (change.bio && change.bio !== clean(stored?.bio ?? '')) {
      // Word by word, and saying which one: the filter also finds its words inside harmless ones.
      const badWord = change.bio.split(/\s+/).find(containsProfanity)
      if (badWord) return NextResponse.json({ error: `W opisie jest słowo, którego nie puszczamy: „${badWord}”` }, { status: 400 })
    }

    if (typeof change.bannerUrl === 'string' && change.bannerUrl !== stored?.bannerUrl) {
      if (!canBringBack(userId, change.bannerUrl)) return NextResponse.json({ error: 'Nie znamy tego obrazka' }, { status: 400 })
      if (!(await hasBannerUnlock(userId))) {
        return NextResponse.json({ error: 'Najpierw odblokuj baner: przedmiot "Odblokowanie banera" w sklepie' }, { status: 403 })
      }
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: { ...change, bioFacts: change.bioFacts && { ...change.bioFacts } },
      select: {
        id: true, displayName: true, bio: true, bioStyle: true, bioFacts: true, instagram: true, discord: true,
        bannerUrl: true, bannerY: true, bannerBlurBg: true,
      },
    })
    if (change.bannerUrl !== undefined && change.bannerUrl !== stored?.bannerUrl) rememberCover(userId, stored?.bannerUrl)
    // Chips everywhere read the display name through lib/cosmetics.ts.
    invalidateCosmetics(user.id)
    return NextResponse.json({ ...user, bioStyle: readBioStyle(user.bioStyle), bioFacts: readBioFacts(user.bioFacts) } satisfies SavedProfile)
  } catch (err) {
    console.error('[profile save]', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

export { PATCH as PUT }
