import { prisma } from './prisma'

/**
 * Notification types written by the realtime layer for a player who was
 * offline (or let a challenge run out): "X wyzwał cię na pojedynek" links to
 * X's profile, "X zaprasza cię do pokoju" to /versus?join=CODE. Both carry the
 * sender as actorId. Defined with the wire contract (lib/socket/realtimeContract.ts).
 */
export { NOTIFICATION_DUEL_CHALLENGE, NOTIFICATION_PARTY_INVITE } from './socket/realtimeContract'

/**
 * One notification for one player. `actorId` is the player whose action it is
 * about (the friend who sent a request, the gift's sender): the panel draws
 * their chip next to the text. Leave it out for system notifications.
 */
export async function createNotification(
  userId: number,
  type: string,
  title: string,
  body: string,
  link?: string,
  actorId?: number | null,
) {
  return prisma.notification.create({ data: { userId, type, title, body, link, actorId: actorId ?? null } })
}

export async function createNotificationForAll(
  type: string,
  title: string,
  body: string,
) {
  const users = await prisma.user.findMany({ select: { id: true } })
  try {
    return await prisma.notification.createMany({
      data: users.map((u) => ({ userId: u.id, type, title, body })),
    })
  } catch {
    // Fallback for adapters that don't support createMany
    await prisma.$transaction(
      users.map((u) => prisma.notification.create({ data: { userId: u.id, type, title, body } })),
    )
  }
}
