/** Between two codes to the same address. The server refuses a second one for 58 seconds (app/api/auth/verify-email, app/api/auth/send-verify). */
export const PAUSE_S = 60

/** How long a code to confirm an address is good for: the same routes. */
const CODE_LIFE_MS = 30 * 60 * 1000

/** Seconds until the next code can go out, when the last one was sent at `at`. */
export const pauseAfter = (at: number) => Math.min(PAUSE_S, Math.max(0, Math.ceil(PAUSE_S - (Date.now() - at) / 1000)))

/** The code in the player's mailbox, from the moment it runs out: null when there is none that still works, otherwise the pause that is left. */
export const codeOnItsWay = (expires: Date | null) => (expires && expires.getTime() > Date.now() ? pauseAfter(expires.getTime() - CODE_LIFE_MS) : null)
