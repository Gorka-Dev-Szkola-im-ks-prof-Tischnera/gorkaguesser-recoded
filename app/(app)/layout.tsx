import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import Navbar from '@/components/Navbar'
import MobileNav from '@/components/MobileNav'
import AppDocks from '@/components/AppDocks'
import SessionProvider from '@/components/SessionProvider'
import AppStateProvider from '@/features/app-state/AppStateProvider'
import { displayStreak } from '@/lib/streak'
import VerificationBanner from '@/components/VerificationBanner'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()

  let user = {
    coins: 0, gems: 0, level: 1, avatarUrl: null as string | null, username: '', isAdmin: false, isModerator: false, unreadCount: 0, lastDailyClaimedAt: null as Date | null, equippedFrameId: null as number | null, equippedPinId: null as number | null, emailVerified: true, createdAt: new Date(),
    // Seed data for AppStateProvider — no extra query, just a wider select.
    dailyStreak: 0, streakLastDay: null as string | null, streakBest: 0, xpBoostActiveUntil: null as Date | null, xpBoostMultiplier: 1, coinsBoostActiveUntil: null as Date | null, coinsBoostMultiplier: 1,
  }

  if (session?.user?.id) {
    const dbUser = await prisma.user.findUnique({
      where: { id: parseInt(session.user.id) },
      select: {
        coins: true, gems: true, level: true, avatarUrl: true, username: true, isAdmin: true, isModerator: true, lastDailyClaimedAt: true, equippedFrameId: true, equippedPinId: true, emailVerified: true, createdAt: true,
        dailyStreak: true, streakLastDay: true, streakBest: true, xpBoostActiveUntil: true, xpBoostMultiplier: true, coinsBoostActiveUntil: true, coinsBoostMultiplier: true,
        _count: { select: { notifications: { where: { read: false } } } },
      },
    })
    if (dbUser) user = { ...dbUser, unreadCount: (dbUser._count as { notifications: number }).notifications }
  }

  const graceDaysLeft = user.emailVerified
    ? null
    : Math.max(0, 3 - Math.floor((Date.now() - user.createdAt.getTime()) / 86_400_000))

  /* The two equipped cosmetics the chrome below this layout needs by effect
     key rather than by id: the frame for the Navbar avatar, and the guess pin
     for the floor plan the game page mounts. One `findMany` for both, so the
     pin costs no query the frame was not already making. */
  let frameEffect: string | null = null
  let pinEffect: string | null = null
  const equippedIds = [user.equippedFrameId, user.equippedPinId].filter((id): id is number => id != null)
  if (equippedIds.length > 0) {
    const equipped = await prisma.shopItem.findMany({
      where: { id: { in: equippedIds } },
      select: { id: true, frameEffect: true, pinEffect: true },
    })
    const byId = new Map(equipped.map((item) => [item.id, item]))
    frameEffect = (user.equippedFrameId ? byId.get(user.equippedFrameId)?.frameEffect : null) ?? null
    pinEffect = (user.equippedPinId ? byId.get(user.equippedPinId)?.pinEffect : null) ?? null
  }

  const nowUtc = new Date()
  const todayUtcMidnight = new Date(Date.UTC(nowUtc.getUTCFullYear(), nowUtc.getUTCMonth(), nowUtc.getUTCDate()))
  const dailyAvailable = !user.lastDailyClaimedAt || user.lastDailyClaimedAt < todayUtcMidnight

  const isAuthenticated = !!session?.user?.id

  /* The streak as it should be SHOWN. `User.dailyStreak` is only reset the next
     time the player does something, so a run that broke three days ago still
     reads 30 in the column. Seeding the provider with the raw value would have
     had the navbar pill and the mascot both cheerfully reporting a streak that
     is already over. */
  const liveStreak = displayStreak(user, nowUtc)

  return (
    <SessionProvider>
      {/* Renders no DOM of its own — see the containing-block note in AppDocks. */}
      <AppStateProvider
        coins={user.coins}
        gems={user.gems}
        level={user.level}
        streak={liveStreak}
        xpBoostEndsAt={user.xpBoostActiveUntil?.getTime() ?? null}
        xpBoostMultiplier={user.xpBoostMultiplier}
        coinsBoostEndsAt={user.coinsBoostActiveUntil?.getTime() ?? null}
        coinsBoostMultiplier={user.coinsBoostMultiplier}
        isAuthenticated={isAuthenticated}
        pinEffect={pinEffect}
        serverNow={nowUtc.getTime()}
      >
        <Navbar
          coins={user.coins}
          gems={user.gems}
          level={user.level}
          avatarUrl={user.avatarUrl}
          username={user.username}
          isAdmin={user.isAdmin}
          isModerator={user.isModerator}
          unreadCount={user.unreadCount}
          dailyAvailable={dailyAvailable}
          frameEffect={frameEffect}
          isAuthenticated={isAuthenticated}
        />
        {graceDaysLeft !== null && (
          <VerificationBanner daysLeft={graceDaysLeft} email={session?.user?.email ?? ''} />
        )}
        <main id="tresc" tabIndex={-1} className="flex-1 pb-16 lg:pb-0">{children}</main>
        <MobileNav dailyAvailable={dailyAvailable} isAuthenticated={isAuthenticated} />
        <AppDocks />
      </AppStateProvider>
    </SessionProvider>
  )
}
