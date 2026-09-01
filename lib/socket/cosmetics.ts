import { prisma } from '@/lib/prisma'

export async function getUserCosmetics(username: string): Promise<{ displayName: string; avatarUrl: string | null; frameEffect: string | null; title: string | null }> {
  try {
    const user = await prisma.user.findUnique({
      where: { username },
      select: { displayName: true, avatarUrl: true, equippedFrameId: true, equippedTitleId: true },
    })
    if (!user) return { displayName: username, avatarUrl: null, frameEffect: null, title: null }

    // Batch both item lookups into one query instead of two sequential findUnique calls
    const ids = [user.equippedFrameId, user.equippedTitleId].filter((id): id is number => id != null)
    const items = ids.length
      ? await prisma.shopItem.findMany({ where: { id: { in: ids } }, select: { id: true, frameEffect: true, name: true } })
      : []
    const itemMap = new Map(items.map(i => [i.id, i]))

    return {
      displayName: user.displayName || username,
      avatarUrl: user.avatarUrl ?? null,
      frameEffect: user.equippedFrameId ? ((itemMap.get(user.equippedFrameId) as { frameEffect: string | null } | undefined)?.frameEffect ?? null) : null,
      title: user.equippedTitleId ? (itemMap.get(user.equippedTitleId)?.name ?? null) : null,
    }
  } catch (e) {
    console.error('[getUserCosmetics] failed for', username, e)
    return { displayName: username, avatarUrl: null, frameEffect: null, title: null }
  }
}
