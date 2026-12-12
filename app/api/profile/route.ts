import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { invalidateCosmetics, loadCosmetics, NO_COSMETICS } from '@/lib/cosmetics'
import { xpProgress } from '@/lib/levelUtils'
import { containsProfanity } from '@/lib/profanity'
import { toLinkView } from '@/lib/gorkaapi/accounts'
import { isGorkaApiConfigured } from '@/lib/gorkaapi/config'
import { loadProfileSocial } from '@/lib/profileSocial'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const userId = parseInt(session.user.id)
    // Touch lastActiveAt (fire-and-forget, don't await)
    prisma.user.update({ where: { id: userId }, data: { lastActiveAt: new Date() } }).catch(() => {})
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true, username: true, displayName: true, email: true, bio: true, instagram: true, discord: true,
        lastActiveAt: true,
        avatarUrl: true, bannerUrl: true, coins: true, gems: true, totalScore: true, level: true,
        experience: true, gamesPlayed: true, wins: true, versusWins: true,
        isAdmin: true, isModerator: true, createdAt: true,
        // Whether the account can be signed into with a password at all. An
        // account created by the GorkaAPI flow cannot, which is what stops the
        // profile page from offering to unlink the only way in.
        hasPassword: true,
        equippedFrameId: true, equippedThemeId: true, equippedTitleId: true, equippedFontId: true, bannerUnlocked: true, bannerBlurBg: true,
        xpBoostActiveUntil: true, xpBoostMultiplier: true,
        coinsBoostActiveUntil: true, coinsBoostMultiplier: true,
        // Bot-ladder rating. Deliberately alongside, never merged into,
        // versusWins — beating a bot is not beating a person.
        botElo: true, botPeakElo: true, botMatchesPlayed: true, botMatchesWon: true,
        inventory: {
          include: { item: { select: { id: true, name: true, icon: true, imageUrl: true, category: true, itemType: true, rarity: true, frameEffect: true, titleEffect: true, pinEffect: true, nameEffect: true, stickerId: true } } },
          orderBy: { purchasedAt: 'desc' },
        },
        gorkaApiLink: {
          select: { username: true, displayName: true, class: true, role: true, linkedAt: true, lastLoginAt: true },
        },
      },
    })
    if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    // Resolve equipped cosmetics
    const equippedIds = [user.equippedFrameId, user.equippedThemeId, user.equippedTitleId, user.equippedFontId].filter(Boolean) as number[]
    const equippedItems = equippedIds.length
      ? await prisma.shopItem.findMany({ where: { id: { in: equippedIds } }, select: { id: true, name: true, icon: true, imageUrl: true, category: true, particleColor: true, particleImageUrl: true, titleEffect: true, frameEffect: true } })
      : []
    const equippedMap = new Map(equippedItems.map((i) => [i.id, i]))
    // The whole look in the shape every chip reads (nickname style included),
    // and the social half (badges, streak, versus, pass, showcase) that the
    // public profile shows too (lib/profileSocial.ts).
    const [cosmeticsMap, social] = await Promise.all([loadCosmetics([user.id]), loadProfileSocial(user.id, user.id)])
    const cosmetics = cosmeticsMap.get(user.id) ?? NO_COSMETICS

    // The raw relation row never reaches the client: it is reshaped into the
    // view the profile page reads, so the two cannot drift apart.
    const { gorkaApiLink, ...rest } = user

    return NextResponse.json({
      ...rest,
      gorkaApi: {
        enabled: isGorkaApiConfigured(),
        link: gorkaApiLink ? toLinkView(gorkaApiLink) : null,
      },
      xpProgress: xpProgress(user.level, user.experience),
      equippedFrame: user.equippedFrameId ? equippedMap.get(user.equippedFrameId) ?? null : null,
      equippedTheme: user.equippedThemeId ? equippedMap.get(user.equippedThemeId) ?? null : null,
      equippedTitle: user.equippedTitleId ? equippedMap.get(user.equippedTitleId) ?? null : null,
      equippedFont: user.equippedFontId ? equippedMap.get(user.equippedFontId) ?? null : null,
      cosmetics,
      social,
    })
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}

const updateSchema = z.object({
  bio: z.string().max(300).optional(),
  instagram: z.string().max(50).optional(),
  discord: z.string().max(50).optional(),
  displayName: z.string().trim().min(1).max(32).regex(/^[\p{L}\p{N}\p{M}_\- ]+$/u, 'Nazwa wyświetlana zawiera niedozwolone znaki').optional(),
})

export async function PUT(request: Request) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await request.json()
    const parsed = updateSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })

    if (parsed.data.displayName && containsProfanity(parsed.data.displayName)) {
      return NextResponse.json({ error: 'Niedozwolona nazwa wyświetlana' }, { status: 400 })
    }

    const user = await prisma.user.update({
      where: { id: parseInt(session.user.id) },
      data: parsed.data,
      select: { id: true, bio: true, instagram: true, discord: true, displayName: true },
    })
    // Chips everywhere read the display name through lib/cosmetics.ts.
    invalidateCosmetics(user.id)
    return NextResponse.json(user)
  } catch {
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 })
  }
}
