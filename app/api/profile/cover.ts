/** Where a cover a player uploads is kept. */
export const coverKey = (userId: number, ext: string) => `banners/banner-${userId}-${Date.now()}.${ext}`

/**
 * "Cofnij" after a change of the cover: PATCH /api/profile takes back the one the player had a moment ago, and no other address.
 * An address alone proves nothing, also one of the player's own uploads: a moderator may have taken that picture down.
 *
 * Kept in memory like the rooms and the chat (one process, docs/plan/RAILWAY-TESTING.md): after a restart there is nothing to take
 * back. On globalThis, because every route is a bundle with modules of its own.
 */
const UNDO_MS = 10 * 60_000
const store = globalThis as unknown as { __ggLastCover?: Map<number, { url: string; at: number }> }
const lastCover = (store.__ggLastCover ??= new Map())

/** The player changes the cover themselves: the old one can come back for a while. */
export function rememberCover(userId: number, url: string | null | undefined): void {
  const now = Date.now()
  for (const [id, old] of lastCover) if (now - old.at > UNDO_MS) lastCover.delete(id)
  if (url) lastCover.set(userId, { url, at: now })
}

/** A moderator took the cover down: nothing comes back. */
export const forgetCover = (userId: number) => void lastCover.delete(userId)

export function canBringBack(userId: number, url: string): boolean {
  const old = lastCover.get(userId)
  return old !== undefined && old.url === url && Date.now() - old.at <= UNDO_MS
}
