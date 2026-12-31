import { DEFAULT_FACES } from '@/lib/redesign/faces'

/**
 * The few pictures code asks for by a name or a number. The art of the game is in `public/gg/r` (3d/ renders, y2k/ stickers,
 * splash/ paint, brand/ logos, icons/ white icons) and is used straight from the style sheets in `styles/redesign` or by its address.
 * What is left in `public/gg/assets`: the panorama strips below and the pictures that rows of the shop table point at.
 */

export const GG_BOTS = ['bekier', 'mierzwa', 'wachala', 'weglarz'] as const
export type GGBot = (typeof GG_BOTS)[number]

/**
 * Folder that holds the bot portraits (`bot-<key>.png`). They are drawn after
 * real teachers, so they are not in the public repository: the deployment
 * points this at wherever it keeps them (for example the R2 bucket). Read at
 * build time (NEXT_PUBLIC_), so a change needs a rebuild.
 */
const BOT_PORTRAITS_URL = (process.env.NEXT_PUBLIC_BOT_PORTRAITS_URL ?? '').replace(/\/+$/, '')

/**
 * Portrait for one of the four bot opponents, addressed by roster key.
 * Without NEXT_PUBLIC_BOT_PORTRAITS_URL each bot gets one of the default
 * avatars instead, so a fresh clone still renders the whole bot ladder.
 */
export function ggBotAvatar(key: GGBot): string {
  if (BOT_PORTRAITS_URL) return `${BOT_PORTRAITS_URL}/bot-${key}.png`
  return DEFAULT_FACES[GG_BOTS.indexOf(key) % DEFAULT_FACES.length]
}

/** Decorative panorama strip `pano-01s` to `pano-06s`. 1-based, wraps. */
export function ggPanoStrip(n: number): string {
  const i = ((Math.trunc(n) - 1) % 6 + 6) % 6 + 1
  return `/gg/assets/pano-0${i}s.jpg`
}
