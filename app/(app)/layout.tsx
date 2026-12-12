import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import AppDocks from '@/components/AppDocks'
import SessionProvider from '@/components/SessionProvider'
import AppStateProvider from '@/features/app-state/AppStateProvider'
import { displayStreak } from '@/lib/streak'
import VerificationBanner from '@/components/VerificationBanner'
import GameHud from '@/components/shell/GameHud'
import { currentSeasonSafe } from '@/lib/season'
import { loadPlayerCards } from '@/lib/cosmetics'
import GameDock from '@/components/shell/GameDock'
import ShellOverlays from '@/components/shell/ShellOverlays'
import RealtimeProvider from '@/components/realtime/RealtimeProvider'

/**
 * The game shell around every (app) screen:
 *
 *   GameHud        sticky top: avatar + level ring, coins | gems, streak, bell,
 *                  "Ustawienia" and "Więcej"
 *   banners        VerificationBanner, and any other account-wide strip, go
 *                  right here, between the HUD and <main>
 *   <main #tresc>  the page, inside app/(app)/template.tsx's ViewTransition
 *   GameDock       fixed bottom: Dziś · Karnet · GRAJ · Sklep · Profil
 *   AppDocks       the fixed overlay layers (Gorek, versus dock, ceremony, flight)
 *   ShellOverlays  the "Ustawienia" and "Więcej" sheets
 *   RealtimeProvider  signed-in only: presence, duel challenges, party invites
 *                  (the toast stack and the "Online" sheet; components/realtime)
 *
 * Guests reach this layout on /home (opened in proxy.ts) and on the other
 * guest-browsable routes; with no session the user below stays at its
 * defaults and the HUD and dock switch to their guest variants.
 *
 * A game screen that needs the whole viewport renders `<HideShellChrome dock />`
 * (or `hud dock`) from components/shell; see that file.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()

  let user = {
    coins: 0, gems: 0, level: 1, experience: 0, avatarUrl: null as string | null, username: '', isAdmin: false, isModerator: false, unreadCount: 0, lastDailyClaimedAt: null as Date | null, equippedFrameId: null as number | null, equippedPinId: null as number | null, emailVerified: true, createdAt: new Date(),
    // Seed data for AppStateProvider: no extra query, just a wider select.
    dailyStreak: 0, streakLastDay: null as string | null, streakBest: 0, xpBoostActiveUntil: null as Date | null, xpBoostMultiplier: 1, coinsBoostActiveUntil: null as Date | null, coinsBoostMultiplier: 1,
  }

  if (session?.user?.id) {
    const dbUser = await prisma.user.findUnique({
      where: { id: parseInt(session.user.id) },
      select: {
        coins: true, gems: true, level: true, experience: true, avatarUrl: true, username: true, isAdmin: true, isModerator: true, lastDailyClaimedAt: true, equippedFrameId: true, equippedPinId: true, emailVerified: true, createdAt: true,
        dailyStreak: true, streakLastDay: true, streakBest: true, xpBoostActiveUntil: true, xpBoostMultiplier: true, coinsBoostActiveUntil: true, coinsBoostMultiplier: true,
        _count: { select: { notifications: { where: { read: false } } } },
      },
    })
    if (dbUser) user = { ...dbUser, unreadCount: (dbUser._count as { notifications: number }).notifications }
  }

  const nowUtc = new Date()
  const graceDaysLeft = user.emailVerified
    ? null
    : Math.max(0, 3 - Math.floor((nowUtc.getTime() - user.createdAt.getTime()) / 86_400_000))

  /* What the chrome below this layout needs of the player's look: the frame,
     nickname style, font and display name for the HUD, and the guess pin for
     the floor plan the game page mounts. One query through lib/cosmetics.ts,
     the loader every other chip uses, so the HUD never disagrees with them. */
  const myId = session?.user?.id ? parseInt(session.user.id) : NaN
  const me = Number.isInteger(myId) && user.username
    ? (await loadPlayerCards([myId])).get(myId) ?? null
    : null
  const frameEffect = me?.cosmetics.frameEffect ?? null
  const pinEffect = me?.cosmetics.pinEffect ?? null

  const todayUtcMidnight = new Date(Date.UTC(nowUtc.getUTCFullYear(), nowUtc.getUTCMonth(), nowUtc.getUTCDate()))
  const dailyAvailable = !user.lastDailyClaimedAt || user.lastDailyClaimedAt < todayUtcMidnight

  const isAuthenticated = !!session?.user?.id

  /* The streak as it should be SHOWN. `User.dailyStreak` is only reset the next
     time the player does something, so a run that broke three days ago still
     reads 30 in the column. Seeding the provider with the raw value would have
     had the HUD and the mascot both cheerfully reporting a streak that is
     already over. */
  const liveStreak = displayStreak(user, nowUtc)

  const viewer = { isAuthenticated, isAdmin: user.isAdmin, isModerator: user.isModerator }
  // The HUD's season chip, from the Season table (cached for a minute).
  const season = await currentSeasonSafe()

  return (
    <SessionProvider>
      {/* Renders no DOM of its own; see the containing-block note in AppDocks. */}
      <AppStateProvider
        coins={user.coins}
        gems={user.gems}
        level={user.level}
        experience={user.experience}
        streak={liveStreak}
        xpBoostEndsAt={user.xpBoostActiveUntil?.getTime() ?? null}
        xpBoostMultiplier={user.xpBoostMultiplier}
        coinsBoostEndsAt={user.coinsBoostActiveUntil?.getTime() ?? null}
        coinsBoostMultiplier={user.coinsBoostMultiplier}
        isAuthenticated={isAuthenticated}
        pinEffect={pinEffect}
        serverNow={nowUtc.getTime()}
      >
        <GameHud
          isAuthenticated={isAuthenticated}
          username={user.username}
          avatarUrl={user.avatarUrl}
          frameEffect={frameEffect}
          displayName={me?.displayName ?? null}
          nameEffect={me?.cosmetics.nameEffect ?? null}
          fontName={me?.cosmetics.fontName ?? null}
          coins={user.coins}
          gems={user.gems}
          level={user.level}
          experience={user.experience}
          streak={liveStreak}
          unreadCount={user.unreadCount}
          isAdmin={user.isAdmin}
          isModerator={user.isModerator}
          seasonLabel={season?.label ?? null}
        />
        {/* Banner slot: account-wide strips sit here, under the HUD. */}
        {graceDaysLeft !== null && (
          <VerificationBanner daysLeft={graceDaysLeft} email={session?.user?.email ?? ''} />
        )}
        <main id="tresc" tabIndex={-1} className="gg-shell-main flex-1">
          {children}
        </main>
        <GameDock isAuthenticated={isAuthenticated} dailyAvailable={dailyAvailable} />
        <AppDocks />
        {/* One socket per signed-in tab; guests never open one for this. */}
        {isAuthenticated && <RealtimeProvider />}
        <ShellOverlays viewer={viewer} />
      </AppStateProvider>
    </SessionProvider>
  )
}
