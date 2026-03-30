import { prisma } from './prisma'

export async function createNotification(
  userId: number,
  type: string,
  title: string,
  body: string,
  link?: string,
) {
  return prisma.notification.create({ data: { userId, type, title, body, link } })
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
