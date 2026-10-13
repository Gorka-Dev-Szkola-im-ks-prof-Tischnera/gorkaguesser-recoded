import { prisma } from '@/lib/prisma'

export async function getUserCosmetics(username: string): Promise<{ displayName: string; avatarUrl: string | null; frameEffect: string | null; title: string | null; pinEffect: string | null }> {
  const blank = { displayName: username, avatarUrl: null, frameEffect: null, title: null, pinEffect: null }
  try {
    const user = await prisma.user.findUnique({
      where: { username },
      select: { displayName: true, avatarUrl: true, equippedFrameId: true, equippedTitleId: true, equippedPinId: true },
    })
    if (!user) return blank

    // Batch every item lookup into one query instead of one findUnique per slot
    const ids = [user.equippedFrameId, user.equippedTitleId, user.equippedPinId].filter((id): id is number => id != null)
    const items = ids.length
      ? await prisma.shopItem.findMany({ where: { id: { in: ids } }, select: { id: true, frameEffect: true, pinEffect: true, name: true } })
      : []
    const itemMap = new Map(items.map(i => [i.id, i]))

    return {
      displayName: user.displayName || username,
      avatarUrl: user.avatarUrl ?? null,
      frameEffect: user.equippedFrameId ? (itemMap.get(user.equippedFrameId)?.frameEffect ?? null) : null,
      title: user.equippedTitleId ? (itemMap.get(user.equippedTitleId)?.name ?? null) : null,
      /* The guess pin travels with the rest so a rival's pin shows up on the
         round-result map. It is the only cosmetic on this list that is earned
         rather than buyable at every tier, so it is worth seeing. */
      pinEffect: user.equippedPinId ? (itemMap.get(user.equippedPinId)?.pinEffect ?? null) : null,
    }
  } catch (e) {
    console.error('[getUserCosmetics] failed for', username, e)
    return blank
  }
}
