/**
 * What the ads with a prize on /earn pay. The server decides (app/api/ads/claim, app/api/ads/status) and the page shows the same
 * numbers (features/pass/AdLadders.tsx), so they are written down once.
 */

/** Three ads a day for each currency, the first to the last. Each is opened by the one before. */
export const AD_PAYOUTS: Record<'coins' | 'gems', readonly number[]> = { coins: [50, 100, 200], gems: [10, 10, 20] }

/** The break between two ads for the same currency. */
export const AD_BREAK_MIN = 10
export const AD_BREAK_MS = AD_BREAK_MIN * 60_000
