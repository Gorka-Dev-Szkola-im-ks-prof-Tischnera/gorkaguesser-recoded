import {
  GORKAAPI_CHANNEL,
  GORKAAPI_STORAGE_KEY,
  type GorkaApiDisplay,
  type GorkaApiErrorCode,
  type GorkaApiIntent,
} from '@/lib/gorkaapi/types'

/**
 * Opening the GorkaAPI flow in a popup and waiting for its verdict.
 *
 * Three rules shape everything below.
 *
 * First, `window.open` has to run synchronously inside the click handler.
 * Browsers only honour a popup while the user gesture is still on the stack, so
 * a single `await` before it turns the login button into a silently blocked
 * one. Nothing in `openGorkaApiPopup` awaits before the window is opened.
 *
 * Second, the popup cannot talk back through `window.opener`. GorkaAPI serves
 * `Cross-Origin-Opener-Policy: same-origin`, which severs the opener link the
 * moment the browser navigates to the provider, so by the time the popup lands
 * on our done page `window.opener` is null. Worse, the handle we hold here
 * reports `closed === true` from that point on even though the window is still
 * on screen, which is why `popup.closed` is never consulted as a failure
 * signal. The result comes back over a BroadcastChannel, with a localStorage
 * write as the fallback for browsers that have no BroadcastChannel.
 *
 * Third, none of that holds on a phone. A phone has no popups: `window.open`
 * makes a tab, this one goes to the background, and a backgrounded tab is
 * frozen and often discarded outright, so the message it was waiting for is
 * delivered to nobody. The player came back from the provider to a page still
 * saying "czekam na GorkaAPI" and nothing ever happened. So on a phone the flow
 * takes over the tab it was started from and comes back through a redirect,
 * with no second window and nothing to deliver: `display=redirect` was already
 * the fallback for a blocked popup, and it is now the normal path there.
 *
 * The popup path is also read back rather than only listened for. The done page
 * leaves its verdict in localStorage, and a live listener plus a re-read every
 * time this tab is looked at again both settle the attempt, so a tab that was
 * asleep for the one message that mattered still finishes.
 */

/**
 * Half an hour: the same life as the flow cookie, which is in turn the life of
 * an authorization request on GorkaAPI. Past that the popup cannot succeed at
 * all, and before it the popup can, so giving up any earlier only means
 * telling the player the attempt failed while the popup is showing them
 * "Gotowe".
 *
 * It was six minutes, which covered a login with a password reset in it. What
 * it did not cover is a student with no school account yet, who creates one in
 * the popup: a verification mail, a six digit code out of the school webmail,
 * then a username and a password. Nobody sits watching a spinner for half an
 * hour either way, because Anuluj is on screen next to it the whole time.
 */
const TIMEOUT_MS = 30 * 60 * 1000

const POPUP_WIDTH = 520
const POPUP_HEIGHT = 680

export interface GorkaApiPopupResult {
  status: 'ok' | 'error'
  code?: GorkaApiErrorCode
}

export interface GorkaApiPopupOptions {
  intent: GorkaApiIntent
  /** Where the full-page fallback should land once the flow succeeds. */
  returnTo: string
  /** `register` opens GorkaAPI on its sign-up screen. Login intent only. */
  screen?: 'register'
  /**
   * A referral code for the start route to park in an httpOnly cookie, so the
   * callback can credit it if this login creates the account. Login only.
   */
  referralCode?: string | null
}

export interface GorkaApiPopupHandle {
  /** The id this attempt tagged its start URL with. */
  run: string
  /**
   * Settles exactly once: with a result when the popup reports back, with
   * `{ status: 'error', code: 'timeout' }` after half an hour, or with null when
   * the caller cancels or unmounts.
   */
  result: Promise<GorkaApiPopupResult | null>
  cancel(): void
}

/**
 * The run id only has to be unique enough to tell this attempt apart from a
 * tab the player left open earlier, so the insecure-context fallback costs us
 * nothing: `crypto.randomUUID` is missing on plain-http origins, which is
 * exactly the LAN address the game gets tested from before a deploy.
 */
function createRunId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function startUrl(args: GorkaApiPopupOptions & { display: GorkaApiDisplay; run: string }): string {
  const params = new URLSearchParams({
    intent: args.intent,
    returnTo: args.returnTo,
    display: args.display,
    run: args.run,
  })
  if (args.intent === 'login') {
    if (args.screen) params.set('screen', args.screen)
    if (args.referralCode) params.set('ref', args.referralCode)
  }
  return `/api/auth/gorkaapi/start?${params.toString()}`
}

/**
 * Whether this device should give the whole tab to the flow.
 *
 * `userAgentData.mobile` is the browser answering the question outright, but it
 * only answers it on Chromium and only on a secure origin, and it says no on a
 * tablet, where `window.open` still makes a tab and still puts this one to
 * sleep. So a coarse pointer counts as a yes on its own: a device driven by a
 * finger has no popups, and its background tabs are frozen or discarded rather
 * than left listening. A touchscreen laptop answering coarse gets the redirect
 * flow too, which costs it nothing: the full-page path works everywhere, it is
 * only less pretty.
 */
function prefersFullPage(): boolean {
  const data = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData
  if (data?.mobile === true) return true
  try {
    return window.matchMedia('(pointer: coarse)').matches
  } catch {
    return false
  }
}

/** Centred on the window the player is actually looking at, not on screen 0. */
function popupFeatures(): string {
  const left = Math.max(0, window.screenX + (window.outerWidth - POPUP_WIDTH) / 2)
  const top = Math.max(0, window.screenY + (window.outerHeight - POPUP_HEIGHT) / 3)
  return `popup=yes,width=${POPUP_WIDTH},height=${POPUP_HEIGHT},left=${Math.round(left)},top=${Math.round(top)}`
}

/**
 * Whether an arbitrary message off the channel is this run's verdict.
 *
 * The run id normally does the matching, but there is one verdict that cannot
 * carry it. When the callback finds no readable flow cookie, which is what a
 * student who leaves the GorkaAPI login page open past the cookie's half hour
 * produces, the run id died with the cookie and the done page can only
 * report an empty one. Discarding that message would leave the button spinning
 * for the full half hour timeout after a failure we already know about, so an
 * empty run is accepted, but only ever for a failure. A success has to name its
 * run, because acting on the wrong one would navigate the player somewhere they
 * did not ask to go. The message can only come from a page on this origin, so
 * the worst an empty run can do is end another tab's pending attempt early with
 * an accurate error.
 *
 * That allowance is for a message arriving live, during an attempt. A verdict
 * read back out of storage has to name its run exactly (`exact`), because it
 * may have been sitting there since a run this tab knows nothing about.
 */
function resultFor(run: string, data: unknown, exact = false): GorkaApiPopupResult | null {
  if (typeof data !== 'object' || data === null) return null
  const message = data as Record<string, unknown>
  if (message.type !== 'gorkaapi:result') return null
  if (message.status !== 'ok' && message.status !== 'error') return null
  if (message.run !== run && (exact || !(message.status === 'error' && message.run === ''))) {
    return null
  }
  return {
    status: message.status,
    code: typeof message.code === 'string' ? (message.code as GorkaApiErrorCode) : undefined,
  }
}

/**
 * Must be called straight from a click handler. Returns null when the popup was
 * blocked and the whole page has been sent to the provider instead, in which
 * case this document is on its way out and the caller has nothing left to wait
 * for.
 */
export function openGorkaApiPopup(options: GorkaApiPopupOptions): GorkaApiPopupHandle | null {
  const run = createRunId()

  const fullPage = (): null => {
    // Nothing to listen for: this document is on its way out, and the done page
    // brings the browser back where the player was going.
    window.location.assign(startUrl({ ...options, display: 'redirect', run }))
    return null
  }

  // On a phone there is no second window to talk to, only a second tab that
  // sends this one to sleep, so the flow takes this tab from the start.
  if (prefersFullPage()) return fullPage()

  const popup = window.open(
    startUrl({ ...options, display: 'popup', run }),
    'gorkaapi-login',
    popupFeatures(),
  )

  // A blocked popup is the same story with a different cause.
  if (!popup) return fullPage()

  // Declared up front so `finish` can tear all three down from one place; they
  // are filled in a few lines below, before any listener can fire.
  let channel: BroadcastChannel | null = null
  let timer = 0
  let settle: ((result: GorkaApiPopupResult | null) => void) | null = null

  const result = new Promise<GorkaApiPopupResult | null>((resolve) => {
    settle = resolve
  })

  // Every exit path runs this, so the channel, the listener and the timer
  // cannot outlive the attempt that created them, and the promise settles once.
  function finish(value: GorkaApiPopupResult | null) {
    if (!settle) return
    const resolve = settle
    settle = null

    window.clearTimeout(timer)
    window.removeEventListener('storage', onStorage)
    window.removeEventListener('pageshow', onWake)
    document.removeEventListener('visibilitychange', onWake)
    try {
      channel?.close()
    } catch {
      /* Closing twice, or after the document froze, is not worth reporting. */
    }
    resolve(value)
  }

  function onMessage(event: MessageEvent) {
    const value = resultFor(run, event.data)
    if (value) finish(value)
  }

  // The fallback for browsers without BroadcastChannel, and for one that had it
  // but was not awake to hear it.
  function onStorage(event: StorageEvent) {
    if (event.key !== GORKAAPI_STORAGE_KEY || !event.newValue) return
    try {
      const value = resultFor(run, JSON.parse(event.newValue))
      if (value) finish(value)
    } catch {
      /* Someone else's key collision, or a half-written value. Ignore it. */
    }
  }

  /**
   * The same verdict, read rather than heard.
   *
   * A `storage` event only reaches a tab that was awake for it, and the tab
   * that started this attempt spends the whole flow in the background, where a
   * browser is free to freeze it. So the done page leaves its verdict behind
   * instead of clearing it, and this reads it the moment the player looks at
   * this tab again. Consumed on the way out, so the next attempt starts clean,
   * and anything stale is dropped rather than acted on.
   */
  function storedResult(): GorkaApiPopupResult | null {
    try {
      const raw = window.localStorage.getItem(GORKAAPI_STORAGE_KEY)
      if (!raw) return null

      const parsed = JSON.parse(raw) as { at?: unknown }
      const at = typeof parsed.at === 'number' ? parsed.at : 0
      if (Date.now() - at > TIMEOUT_MS) {
        window.localStorage.removeItem(GORKAAPI_STORAGE_KEY)
        return null
      }

      const value = resultFor(run, parsed, true)
      if (value) window.localStorage.removeItem(GORKAAPI_STORAGE_KEY)
      return value
    } catch {
      return null
    }
  }

  function onWake() {
    if (document.visibilityState === 'hidden') return
    const value = storedResult()
    if (value) finish(value)
  }

  try {
    channel = new BroadcastChannel(GORKAAPI_CHANNEL)
    channel.onmessage = onMessage
  } catch {
    // Some privacy modes throw on the constructor rather than omitting it.
    channel = null
  }

  window.addEventListener('storage', onStorage)
  window.addEventListener('pageshow', onWake)
  document.addEventListener('visibilitychange', onWake)
  timer = window.setTimeout(() => finish({ status: 'error', code: 'timeout' }), TIMEOUT_MS)

  return {
    run,
    result,
    cancel() {
      finish(null)
      try {
        // A best effort tidy-up. Under COOP this handle is disconnected and the
        // call does nothing, which is fine: the player closes the window.
        popup.close()
      } catch {
        /* Cross-origin handles refuse this. Nothing to do about it. */
      }
    },
  }
}
