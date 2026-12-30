/**
 * The game of this tab, in sessionStorage. A phone drops a page in the background to save memory, and a player reloads one that looks
 * stuck; without this both would end the game. It is gone with the tab, and it holds nothing the browser has not shown already.
 */

type Kind = 'solo' | 'guest'

const KEY: Record<Kind, string> = { solo: 'gg-solo-game', guest: 'gg-guest-game' }
/** A round left for longer than this is not a game any more. */
const FRESH_MS = 60 * 60_000

export function keepGame(kind: Kind, game: object) {
  try {
    sessionStorage.setItem(KEY[kind], JSON.stringify({ at: Date.now(), game }))
  } catch {
    // a private window or a full store: a reload then starts a new game, as it always did
  }
}

export function savedGame<T>(kind: Kind): T | null {
  try {
    const { at, game } = JSON.parse(sessionStorage.getItem(KEY[kind]) ?? '{}') as { at?: number; game?: T }
    return game && at && Date.now() - at < FRESH_MS ? game : null
  } catch {
    return null
  }
}

export function forgetGame(kind: Kind) {
  try {
    sessionStorage.removeItem(KEY[kind])
  } catch {
    // nothing was kept then
  }
}
