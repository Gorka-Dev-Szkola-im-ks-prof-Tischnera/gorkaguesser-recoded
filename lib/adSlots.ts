/**
 * AdSense slot IDs, and the rule that a slot which is not configured shows
 * nothing at all.
 *
 * Every ad unit in the repo used to carry a placeholder string —
 * `slot="HOME_LEADERBOARD_SLOT"`, `REWARDED_SLOT_ID`. AdSense's `data-ad-slot`
 * takes the *numeric* ID minted in the dashboard for that specific unit, so
 * those placeholders could never fill: the request goes out malformed and the
 * `<ins>` sits empty forever, with nothing in the UI to say why.
 *
 * The IDs live in the environment rather than in the code because they differ
 * per property and are not secret but are deployment-specific. An unset slot
 * resolves to `null` and `AdBanner` renders nothing, which is also exactly the
 * behaviour you want in development and in preview builds.
 *
 * Next inlines `process.env.NEXT_PUBLIC_*` at build time only for *literal*
 * references, so each one has to be written out in full below — you cannot
 * index into `process.env` with a variable here.
 */

/** The publisher account. Matches the `client=` on the loader in app/layout.tsx. */
export const AD_CLIENT = 'ca-pub-1822577494437935'

export type AdSlotName =
  /** Signed-in /home, under the mode cards. */
  | 'homeDashboard'
  /** /leaderboard, between the podium and the paginated rows. */
  | 'leaderboard'
  /** /shop, after the rotation block. */
  | 'shop'
  /** /profile/<username>, under the stats. */
  | 'publicProfile'
  /** The end-of-game summary, under the reward tiles. */
  | 'gameSummary'
  /** The rewarded (opt-in) unit behind the multiplier button and the earn page. */
  | 'rewarded'

const RAW: Record<AdSlotName, string | undefined> = {
  homeDashboard: process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME,
  leaderboard: process.env.NEXT_PUBLIC_ADSENSE_SLOT_LEADERBOARD,
  shop: process.env.NEXT_PUBLIC_ADSENSE_SLOT_SHOP,
  publicProfile: process.env.NEXT_PUBLIC_ADSENSE_SLOT_PROFILE,
  gameSummary: process.env.NEXT_PUBLIC_ADSENSE_SLOT_SUMMARY,
  rewarded: process.env.NEXT_PUBLIC_ADSENSE_SLOT_REWARDED,
}

/**
 * A real slot ID is all digits. This is what rejects the old placeholder
 * strings, so a half-migrated call site fails closed instead of shipping a
 * broken ad request.
 */
export function isRealAdSlot(value: string | null | undefined): value is string {
  return typeof value === 'string' && /^\d{6,}$/.test(value.trim())
}

/** The configured slot ID, or `null` when it is unset or not a real ID. */
export function adSlot(name: AdSlotName): string | null {
  const raw = RAW[name]
  return isRealAdSlot(raw) ? raw.trim() : null
}
