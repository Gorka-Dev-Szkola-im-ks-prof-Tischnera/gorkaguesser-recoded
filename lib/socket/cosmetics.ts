import { prisma } from '@/lib/prisma'
import { normalizeTeam } from '@/lib/versusModes'
import { loadPlayerCardsByUsername, seatCosmetics } from '@/lib/cosmetics'

/**
 * What a versus seat shows of its player. The cosmetics come from
 * lib/cosmetics.ts, the one loader every surface shares; this adds the
 * school class the socket server needs for `class_teams`.
 *
 * The fields are flat because they are spread straight onto PlayerState
 * (lib/socket/types.ts) and from there onto VersusPlayer, the chat payload
 * and the final results. cosmeticsFromSeat() in lib/playerCosmetics.ts folds
 * them back into the shape PlayerName and PlayerTag take.
 */
export interface SeatProfile {
  displayName: string
  avatarUrl: string | null
  frameEffect: string | null
  /** The equipped title's text (ShopItem.name), drawn as a tag. */
  title: string | null
  titleIcon: string | null
  /** ShopItem.titleEffect: which tag style draws `title`. */
  titleEffect: string | null
  /** lib/nameStyles.ts id of the equipped nickname style. */
  nameEffect: string | null
  /** ShopItem.name of the equipped font (lib/shopFonts.ts FONT_FAMILIES). */
  fontName: string | null
  /** Equipped guess pin, so a rival's pin shows on the round-result map. */
  pinEffect: string | null
  /**
   * The account's school class for `class_teams`: GorkaAPI's `class` when the
   * account is linked, else the class clan it signed up to, as normalizeTeam
   * writes it. Null when neither names a class. Server-side only.
   */
  schoolClass: string | null
}

export async function getUserCosmetics(username: string): Promise<SeatProfile> {
  const blank: SeatProfile = {
    displayName: username, avatarUrl: null, ...seatCosmetics(null), schoolClass: null,
  }
  try {
    // Sequential on purpose: callers already run this next to other reads,
    // and the pool holds three connections.
    const card = (await loadPlayerCardsByUsername([username])).get(username)
    if (!card) return blank
    const link = await prisma.user.findUnique({
      where: { id: card.id },
      select: {
        gorkaApiLink: { select: { class: true } },
        clanMembership: { select: { clan: { select: { name: true } } } },
      },
    })
    return {
      displayName: card.displayName || username,
      avatarUrl: card.avatarUrl,
      ...seatCosmetics(card.cosmetics),
      schoolClass: normalizeTeam(link?.gorkaApiLink?.class) ?? normalizeTeam(link?.clanMembership?.clan.name),
    }
  } catch (e) {
    console.error('[getUserCosmetics] failed for', username, e)
    return blank
  }
}
