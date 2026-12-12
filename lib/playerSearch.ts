import type { Prisma } from '@/lib/generated/prisma/client'

/**
 * The one "find a player by name" filter, shared by the navbar dropdown
 * (/api/search) and the full /search page. The page used to run its own
 * case-sensitive `username contains`, so it missed players the dropdown found:
 * anyone typed in a different case, and anyone known by their display name.
 */

/** Shorter than this matches half the school; the UI asks for 2 characters. */
export const PLAYER_SEARCH_MIN = 2
/** Longer than any username or display name, so nothing real is cut off. */
export const PLAYER_SEARCH_MAX = 80

/** Trimmed and capped, or null when it is too short to search. */
export function normalisePlayerQuery(raw: string | null | undefined): string | null {
  const q = (raw ?? '').trim().slice(0, PLAYER_SEARCH_MAX)
  return q.length >= PLAYER_SEARCH_MIN ? q : null
}

/**
 * `hide`: ids left out of the hits. A signed-in viewer passes the players
 * blocked either way (lib/friends.ts `blockedEitherWay`), so a block hides
 * them here as it does on /znajomi.
 */
export function playerSearchWhere(q: string, hide: number[] = []): Prisma.UserWhereInput {
  return {
    OR: [
      { username: { contains: q, mode: 'insensitive' } },
      { displayName: { contains: q, mode: 'insensitive' } },
    ],
    isBanned: false,
    ...(hide.length > 0 ? { id: { notIn: hide } } : {}),
  }
}
