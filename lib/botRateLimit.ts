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

/** Per-Discord-account cap on minting link tokens. */
export function allowLinkStart(discordId: string): boolean {
  return checkRateLimit(linkStore, `bot:link:${discordId}`, 5, 10 * 60_000)
}
