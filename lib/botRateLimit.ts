import { createRateLimitStore, checkRateLimit } from '@/lib/rateLimit'

/**
 * Budgets for the `/api/bot/*` surface.
 *
 * There is exactly one legitimate caller, so these are not an anti-abuse
 * measure — a leaked BOT_API_TOKEN is a rotate-the-secret problem, not a
 * rate-limit one. They exist because the Prisma pool is capped at three
 * connections (lib/prisma.ts) and a bot stuck in a retry loop would take the
 * whole site down with it. The ceiling is set well above normal traffic and
 * only bites when something is already wrong.
 */

const readStore = createRateLimitStore()
const linkStore = createRateLimitStore()

/** Shared ceiling across every read endpoint: generous, but finite. */
export function allowBotRead(): boolean {
  return checkRateLimit(readStore, 'bot:read', 240, 60_000)
}

/**
 * Cap on minting link tokens.
 *
 * Two buckets, because the per-account one alone is keyed on a value the caller
 * supplies. That is the same shape as Finding 3 in the security report — a
 * limiter whose key the caller chooses is a limiter the caller can reset, and
 * rotating `discordId` would mint unbounded DiscordLinkRequest rows. The bearer
 * token is what stands between a stranger and this endpoint; the global bucket
 * is what stands between a leaked token, or a looping bot, and the database.
 */
export function allowLinkStart(discordId: string): boolean {
  return (
    checkRateLimit(linkStore, 'bot:link:all', 60, 10 * 60_000) &&
    checkRateLimit(linkStore, `bot:link:${discordId}`, 5, 10 * 60_000)
  )
}
