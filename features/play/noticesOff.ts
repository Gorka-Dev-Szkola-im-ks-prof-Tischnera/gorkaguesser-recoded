import { LINK_BANNER_DISMISS_DAYS, LINK_BANNER_DISMISS_KEY } from '@/features/auth/linkBannerKey'

/** The notices over the play screen, the most urgent first. */
export const NOTICE_IDS = ['mail', 'api', 'class'] as const
export type NoticeId = (typeof NOTICE_IDS)[number]

/** "Później" on the address lasts as long as the tab, on the other two a week in this browser: the key then holds the time until which it is quiet. */
const MAIL_KEY = 'verifyBannerDismissed'
const CLASS_KEY = 'gg-class-nag'
const WEEK_MS = LINK_BANNER_DISMISS_DAYS * 86_400_000

/** What this copy of the app has seen off: for a browser that keeps nothing, and while the page still shows the account as it was. */
const gone = new Set<NoticeId>()
const listeners = new Set<() => void>()

function isOff(id: NoticeId): boolean {
  if (gone.has(id)) return true
  try {
    return id === 'mail' ? sessionStorage.getItem(MAIL_KEY) === '1' : Number(localStorage.getItem(id === 'api' ? LINK_BANNER_DISMISS_KEY : CLASS_KEY)) > Date.now()
  } catch {
    return false
  }
}

/** For useSyncExternalStore, in one string: how many have been seen off here, then the ids that are off. On the server all of them are, so nothing flashes before the browser has been asked. */
export const offNow = () => [gone.size, ...NOTICE_IDS.filter(isOff)].join()
export const offOnServer = () => [0, ...NOTICE_IDS].join()

export function onOff(changed: () => void): () => void {
  listeners.add(changed)
  window.addEventListener('storage', changed)
  return () => {
    listeners.delete(changed)
    window.removeEventListener('storage', changed)
  }
}

/** Off for as long as this copy of the app is open. `later`, for what has only been put away, also writes down until when. */
export function putOff(id: NoticeId, later: boolean): void {
  gone.add(id)
  if (later) {
    try {
      if (id === 'mail') sessionStorage.setItem(MAIL_KEY, '1')
      else localStorage.setItem(id === 'api' ? LINK_BANNER_DISMISS_KEY : CLASS_KEY, String(Date.now() + WEEK_MS))
    } catch {
      // nothing is kept here: it comes back with the next visit
    }
  }
  for (const changed of listeners) changed()
}
