/**
 * The shapes both sides of the GorkaAPI login agree on.
 *
 * This module is imported by client components (the login button, the popup
 * hook, the done page), so it must stay free of `node:` imports, of Prisma
 * types and of anything that would drag the server bundle into the browser.
 * Everything else under `lib/gorkaapi/` is server code and may import this;
 * nothing here may import them.
 */

/**
 * Every way the flow can end badly, as a stable machine-readable code.
 *
 * The codes travel in a query string to the done page and in the popup message,
 * so they are part of the contract between the route handlers and the UI. The
 * Polish copy for each one lives in `features/auth/gorkaapi/messages.ts`: no
 * message text ever crosses this boundary, only the code, which keeps the
 * wording changeable without touching the server.
 */
export type GorkaApiErrorCode =
  | 'disabled' | 'provider_down' | 'no_flow' | 'expired' | 'state_mismatch'
  | 'access_denied' | 'token_exchange_failed' | 'userinfo_failed'
  | 'missing_claims' | 'email_taken' | 'sub_taken' | 'already_linked'
  | 'session_mismatch' | 'banned' | 'ticket_invalid' | 'rate_limited'
  | 'popup_blocked' | 'timeout' | 'unknown'

/** Signing in versus attaching GorkaAPI to an account that already exists. */
export type GorkaApiIntent = 'login' | 'link'

/** Whether the flow runs in a popup or takes over the current tab. */
export type GorkaApiDisplay = 'popup' | 'redirect'

/**
 * How the popup tells the opener it is done.
 *
 * Not `window.opener.postMessage`: GorkaAPI serves
 * `Cross-Origin-Opener-Policy: same-origin`, which severs the opener
 * relationship the moment the browser navigates to the provider. By the time
 * the popup lands back on our done page `window.opener` is null, so the result
 * goes out over a BroadcastChannel with a localStorage write as the fallback
 * for browsers without one.
 */
export const GORKAAPI_CHANNEL = 'gg-gorkaapi'
export const GORKAAPI_STORAGE_KEY = 'gg-gorkaapi:result'

/** Where the provider sends the browser once the callback has done its work. */
export const DONE_PATH = '/gorkaapi/done'

/**
 * The message the done page broadcasts. `run` is the id the opener generated
 * before opening the popup, so a stale tab from an earlier attempt cannot
 * resolve the current one.
 */
export interface GorkaApiPopupMessage {
  type: 'gorkaapi:result'
  intent: GorkaApiIntent
  status: 'ok' | 'error'
  code?: GorkaApiErrorCode
  run: string
}

/**
 * The same message, left in localStorage for an opener that was not awake to
 * hear it. A backgrounded tab, which is every opener on a phone, can be frozen
 * for the whole flow and miss both the channel message and the storage event,
 * so the value stays put until that tab reads it or `at` makes it too old to
 * act on.
 */
export interface GorkaApiStoredResult extends GorkaApiPopupMessage {
  /** `Date.now()` on the done page, written by the browser that will read it. */
  at: number
}

/** The linked identity as the profile page is allowed to see it. */
export interface GorkaApiLinkView {
  username: string
  displayName: string
  class: string | null
  role: string
  linkedAt: string
  lastLoginAt: string | null
}
