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
 * Two rules shape everything below.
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
 */

/** Six minutes: long enough for a first login with a password reset in it. */
const TIMEOUT_MS = 6 * 60 * 1000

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
}

export interface GorkaApiPopupHandle {
  /** The id this attempt tagged its start URL with. */
  run: string
  /**
   * Settles exactly once: with a result when the popup reports back, with
   * `{ status: 'error', code: 'timeout' }` after six minutes, or with null when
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

function startUrl(args: {
  intent: GorkaApiIntent
  returnTo: string
  display: GorkaApiDisplay
  run: string
}): string {
  const params = new URLSearchParams({
    intent: args.intent,
    returnTo: args.returnTo,
    display: args.display,
    run: args.run,
  })
  return `/api/auth/gorkaapi/start?${params.toString()}`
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
 * student who leaves the GorkaAPI login page open past the cookie's ten minute
 * life produces, the run id died with the cookie and the done page can only
 * report an empty one. Discarding that message would leave the button spinning
 * for the full six minute timeout after a failure we already know about, so an
 * empty run is accepted, but only ever for a failure. A success has to name its
 * run, because acting on the wrong one would navigate the player somewhere they
 * did not ask to go. The message can only come from a page on this origin, so
 * the worst an empty run can do is end another tab's pending attempt early with
 * an accurate error.
 */
function resultFor(run: string, data: unknown): GorkaApiPopupResult | null {
  if (typeof data !== 'object' || data === null) return null
  const message = data as Record<string, unknown>
  if (message.type !== 'gorkaapi:result') return null
  if (message.status !== 'ok' && message.status !== 'error') return null
  if (message.run !== run && !(message.status === 'error' && message.run === '')) return null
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

  const popup = window.open(
    startUrl({ ...options, display: 'popup', run }),
    'gorkaapi-login',
    popupFeatures(),
  )

  if (!popup) {
    // No popup means no channel to listen on, so the flow takes over this tab
    // and comes back through the done page's redirect branch.
    window.location.assign(startUrl({ ...options, display: 'redirect', run }))
    return null
  }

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

  // The fallback for browsers without BroadcastChannel. The done page writes
  // the key and removes it immediately, and a removal arrives with a null
  // `newValue`, which is why an empty value is ignored rather than treated as a
  // malformed message.
  function onStorage(event: StorageEvent) {
    if (event.key !== GORKAAPI_STORAGE_KEY || !event.newValue) return
    try {
      const value = resultFor(run, JSON.parse(event.newValue))
      if (value) finish(value)
    } catch {
      /* Someone else's key collision, or a half-written value. Ignore it. */
    }
  }

  try {
    channel = new BroadcastChannel(GORKAAPI_CHANNEL)
    channel.onmessage = onMessage
  } catch {
    // Some privacy modes throw on the constructor rather than omitting it.
    channel = null
  }

  window.addEventListener('storage', onStorage)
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
