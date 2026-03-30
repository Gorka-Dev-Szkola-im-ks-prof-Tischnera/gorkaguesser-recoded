import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import Navbar from '@/components/Navbar'
import MobileNav from '@/components/MobileNav'
import SessionProvider from '@/components/SessionProvider'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()

  let user = { coins: 0, gems: 0, level: 1, avatarUrl: null as string | null, username: '', isAdmin: false, isModerator: false, unreadCount: 0, lastDailyClaimedAt: null as Date | null, equippedFrameId: null as number | null }

  if (session?.user?.id) {
    const dbUser = await prisma.user.findUnique({
      where: { id: parseInt(session.user.id) },
      select: { coins: true, gems: true, level: true, avatarUrl: true, username: true, isAdmin: true, isModerator: true, lastDailyClaimedAt: true, equippedFrameId: true, _count: { select: { notifications: { where: { read: false } } } } },
    })
    if (dbUser) user = { ...dbUser, unreadCount: (dbUser._count as { notifications: number }).notifications }
  }

  let frameImageUrl: string | null = null
  if (user.equippedFrameId) {
    const frameItem = await prisma.shopItem.findUnique({ where: { id: user.equippedFrameId }, select: { imageUrl: true } })
    frameImageUrl = frameItem?.imageUrl ?? null
  }

  const dailyAvailable = !user.lastDailyClaimedAt || (Date.now() - user.lastDailyClaimedAt.getTime()) >= 24 * 60 * 60 * 1000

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
        frameImageUrl={frameImageUrl}
      />
      <main className="flex-1 pb-16 lg:pb-0">{children}</main>
      <MobileNav dailyAvailable={dailyAvailable} />
    </SessionProvider>
  )
}
