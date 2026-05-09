import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import Navbar from '@/components/Navbar'
import MobileNav from '@/components/MobileNav'
import SessionProvider from '@/components/SessionProvider'
import VerificationBanner from '@/components/VerificationBanner'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()

  let user = { coins: 0, gems: 0, level: 1, avatarUrl: null as string | null, username: '', isAdmin: false, isModerator: false, unreadCount: 0, lastDailyClaimedAt: null as Date | null, equippedFrameId: null as number | null, emailVerified: true, createdAt: new Date() }

  if (session?.user?.id) {
    const dbUser = await prisma.user.findUnique({
      where: { id: parseInt(session.user.id) },
      select: { coins: true, gems: true, level: true, avatarUrl: true, username: true, isAdmin: true, isModerator: true, lastDailyClaimedAt: true, equippedFrameId: true, emailVerified: true, createdAt: true, _count: { select: { notifications: { where: { read: false } } } } },
    })
    if (dbUser) user = { ...dbUser, unreadCount: (dbUser._count as { notifications: number }).notifications }
  }

  const graceDaysLeft = user.emailVerified
    ? null
    : Math.max(0, 3 - Math.floor((Date.now() - user.createdAt.getTime()) / 86_400_000))

  let frameEffect: string | null = null
  if (user.equippedFrameId) {
    const frameItem = await prisma.shopItem.findUnique({ where: { id: user.equippedFrameId }, select: { frameEffect: true } })
    frameEffect = frameItem?.frameEffect ?? null
  }

  const nowUtc = new Date()
  const todayUtcMidnight = new Date(Date.UTC(nowUtc.getUTCFullYear(), nowUtc.getUTCMonth(), nowUtc.getUTCDate()))
  const dailyAvailable = !user.lastDailyClaimedAt || user.lastDailyClaimedAt < todayUtcMidnight

  return (
    <SessionProvider>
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
        isAuthenticated={!!session?.user?.id}
      />
      {graceDaysLeft !== null && (
        <VerificationBanner daysLeft={graceDaysLeft} email={session?.user?.email ?? ''} />
      )}
      <main className="flex-1 pb-16 lg:pb-0">{children}</main>
      <MobileNav dailyAvailable={dailyAvailable} isAuthenticated={!!session?.user?.id} />
    </SessionProvider>
  )
}
