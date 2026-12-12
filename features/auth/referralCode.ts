/**
 * Referral codes, the client half: what a code looks like, and the copy of it
 * the browser keeps between opening an invite link and signing up.
 *
 * A code is the referrer's username (/api/referrals lazily sets
 * `referralCode = username`). Classic usernames are `[a-zA-Z0-9_]{3,20}` and the
 * ones GorkaAPI accounts get are `[a-z0-9_]` plus a numeric suffix, so this
 * accepts that alphabet up to 32 characters and nothing else. The same check
 * runs on the server before the code goes anywhere near a cookie or a query.
 *
 * Pure module: no React, no Node, safe to import from a route handler.
 */

const CODE = /^[A-Za-z0-9_]{1,32}$/

export function isReferralCode(value: unknown): value is string {
  return typeof value === 'string' && CODE.test(value)
}

/**
 * localStorage, so an invite opened on Monday still counts when the player
 * comes back on Wednesday and signs up from /login instead of the invite page.
 * Listed on /cookies as `gg-ref`.
 */
export const REFERRAL_STORAGE_KEY = 'gg-ref'

/** A week. After that the invite is stale and a sign-up should not credit it. */
export const REFERRAL_TTL_DAYS = 7
const REFERRAL_TTL_MS = REFERRAL_TTL_DAYS * 24 * 60 * 60 * 1000

export function storeReferral(code: string): void {
  if (!isReferralCode(code)) return
  try {
    window.localStorage.setItem(REFERRAL_STORAGE_KEY, JSON.stringify({ code, at: Date.now() }))
  } catch {
    /* Storage disabled: the invite still works from the page that has it. */
  }
}

/** The stored code, or null when there is none or it has gone stale. */
export function readStoredReferral(): string | null {
  try {
    const raw = window.localStorage.getItem(REFERRAL_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { code?: unknown; at?: unknown }
    const at = typeof parsed.at === 'number' ? parsed.at : 0
    if (Date.now() - at > REFERRAL_TTL_MS || !isReferralCode(parsed.code)) {
      window.localStorage.removeItem(REFERRAL_STORAGE_KEY)
      return null
    }
    return parsed.code
  } catch {
    return null
  }
}

export function clearStoredReferral(): void {
  try {
    window.localStorage.removeItem(REFERRAL_STORAGE_KEY)
  } catch {
    /* Nothing to clear. */
  }
}
