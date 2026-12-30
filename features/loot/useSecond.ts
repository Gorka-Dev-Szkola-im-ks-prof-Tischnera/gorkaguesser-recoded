import { useSyncExternalStore } from 'react'

const tick = (tell: () => void) => {
  const t = window.setInterval(tell, 500)
  return () => window.clearInterval(t)
}
const second = () => Math.floor(Date.now() / 1000)

/** The time in whole seconds, once a second. 0 on the server, which cannot know the player's clock. */
export const useSecond = () => useSyncExternalStore(tick, second, () => 0)

/** Seconds from `now` to `end`, both as useSecond() and the server give them. */
export const secondsTo = (end: number | string | null, now: number) => (end === null ? 0 : Math.max(0, Math.ceil(new Date(end).getTime() / 1000 - now)))
