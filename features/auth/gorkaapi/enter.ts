import { GORKAAPI_CHANNEL, type GorkaApiPopupMessage } from '@/lib/gorkaapi/types'

/** How long "Siema" stands there before the page comes back as the player's own. */
const HELLO_MS = 1100
/** The button that started the sign-in answers first, because it knows where the player was going. */
const AFTER_BUTTON_MS = 300
/** A guest who plays is not thrown out of the game because another tab signed in. */
const PLAYING = /^\/(guest-game|versus\/.)/

let going = false

/**
 * Signed in: into the game, by itself. It is a full load, because every number on the next page belongs to somebody else now, and nothing
 * calls it off: closing the sheet the button stood in would leave a guest's page in front of a player.
 */
export function enter(to: string) {
  if (going) return
  going = true
  window.setTimeout(() => window.location.assign(to), HELLO_MS)
}

/**
 * For a guest's page: whoever signed in, the page does not stay a guest's. The window of GorkaAPI outlives the button that opened it
 * (the sheet was closed, "Anuluj", another tab), and its verdict would reach nobody.
 */
export function onSignedIn(): () => void {
  // the browser's Back can bring this very page out of its memory, still a guest's
  const back = (e: PageTransitionEvent) => {
    if (e.persisted && going) window.location.reload()
  }
  window.addEventListener('pageshow', back)
  let channel: BroadcastChannel | null = null
  try {
    channel = new BroadcastChannel(GORKAAPI_CHANNEL)
  } catch {
    // some private modes: the button still does its part
  }
  if (channel) channel.onmessage = ({ data }: MessageEvent<Partial<GorkaApiPopupMessage> | null>) => {
    if (data?.type !== 'gorkaapi:result' || data.intent !== 'login' || data.status !== 'ok' || PLAYING.test(window.location.pathname)) return
    window.setTimeout(() => enter(window.location.pathname + window.location.search), AFTER_BUTTON_MS)
  }
  return () => {
    window.removeEventListener('pageshow', back)
    channel?.close()
  }
}
