/**
 * Badges on screen. The registry and rules are lib/badges.ts; the server
 * loaders and grants are lib/badgesServer.ts.
 *
 *   BadgeArt     one badge's sticker art (48 x 48 box, any size)
 *   BadgeRow     a compact row for list rows and PlayerChip (one per family)
 *   BadgeShelf   the profile's shelf, with "how to earn" and progress
 */
export { BadgeArt, type BadgeArtProps } from './BadgeArt'
export { BadgeRow } from './BadgeRow'
export { BadgeShelf, type BadgeShelfItem, type BadgeProgress } from './BadgeShelf'
