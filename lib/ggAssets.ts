/**
 * Górka Guesser art manifest.
 *
 * Single source of truth for every image the design system references. Assets
 * live under `public/gg/`. The fonts, icon set, and most of the large artwork
 * are committed; only the die-cut spray splotch cutouts and the light-mode
 * sparkle are still missing — see DESIGN_ASSETS.md at the repo root.
 *
 * An entry marked `pending` is not in the repo yet:
 *   - if it has a `fallback`, that existing asset is used instead;
 *   - if it does not, `ggArt()` returns null and <GGSticker> renders nothing,
 *     so a missing file never shows up as a broken image.
 *
 * TO ADD AN ASSET: drop the file at the entry's `path`, then delete the
 * `pending: true` from that one line. Nothing else changes.
 */

export interface GGAsset {
  /** Path under /public once the file is committed. */
  path: string
  /** Shown while `pending`. Omit for purely decorative art. */
  fallback?: string
  /** True while the file is not yet in the repo. */
  pending?: boolean
}

const A = (path: string, opts: Omit<GGAsset, 'path'> = {}): GGAsset => ({ path, ...opts })

export const GG_ART = {
  // ── Brand ────────────────────────────────────────────────────────────────
  logo: A('/gg/assets/logo.png'),
  logoMark: A('/gg/assets/gg-mark.jpg'),

  // ── Currency & progression ───────────────────────────────────────────────
  coin: A('/gg/assets/coin-gg.png'),
  coinStack: A('/gg/assets/coin-stack.png'),
  gem: A('/gg/assets/gem-premium.png'),
  xpOrb: A('/gg/assets/xp-orb.png'),

  // ── Hero & section backgrounds ───────────────────────────────────────────
  bannerHome: A('/gg/assets/banner-home.jpg'),
  bgSolo: A('/gg/assets/bg-solo.jpg'),
  bgVersus: A('/gg/assets/bg-versus.jpg'),
  graphBg: A('/gg/assets/graph-bg.jpg'),

  // ── Stickers (decorative — absent until committed) ───────────────────────
  star: A('/gg/assets/star.png'),
  butterfly: A('/gg/assets/butterfly.png'),
  balloon: A('/gg/assets/balloon.png'),
  cd: A('/gg/assets/cd.png'),
  sparkleWhite: A('/gg/assets/sparkle-white.png', { pending: true }),
  sparkleBlack: A('/gg/assets/sparkle-black.png'),
  vs: A('/gg/assets/vs.png'),
  crosshair: A('/gg/assets/crosshair.png'),

  // ── Blob mascots (decorative) ────────────────────────────────────────────
  blobIdle: A('/gg/assets/blob-idle.png'),
  blobLaughing: A('/gg/assets/blob-laughing.png'),
  blobCelebrate: A('/gg/assets/blob-celebrate.png'),
  blobSad: A('/gg/assets/blob-sad.png'),
  blobThinking: A('/gg/assets/blob-thinking.png'),
  blobShocked: A('/gg/assets/blob-shocked.png'),
  blobGhost: A('/gg/assets/blob-ghost.png'),
  blobMoney: A('/gg/assets/blob-money.png'),
  blobBroken: A('/gg/assets/blob-broken.png'),
  blobSleeping: A('/gg/assets/blob-sleeping.png'),
  blobNervous: A('/gg/assets/blob-nervous.png'),
  blobCool: A('/gg/assets/blob-cool.png'),

  // ── Spray splotches (decorative underlays) ───────────────────────────────
  splotchBlue: A('/gg/assets/cut-splotch-blue.png', { pending: true }),
  splotchMagenta: A('/gg/assets/cut-splotch-magenta.png', { pending: true }),
  splotchGold: A('/gg/assets/cut-splotch-gold.png', { pending: true }),
  splotchLavender: A('/gg/assets/cut-splotch-lavender.png', { pending: true }),
  splotchMint: A('/gg/assets/cut-splotch-mint.png', { pending: true }),
  splotchPink: A('/gg/assets/cut-splotch-pink.png', { pending: true }),

  // ── Map pins & stamps ────────────────────────────────────────────────────
  pinYou: A('/gg/assets/pin-you.png'),
  pinTarget: A('/gg/assets/pin-target.png'),
  pinRival: A('/gg/assets/pin-rival.png'),
  winStamp: A('/gg/assets/win-stamp.png'),
  loseStamp: A('/gg/assets/lose-stamp.png'),

  // ── Empty states ─────────────────────────────────────────────────────────
  emptyBag: A('/gg/assets/empty-bag.png'),
  emptyNoResults: A('/gg/assets/empty-nores.png'),
  empty404: A('/gg/assets/empty-404.png'),
} as const satisfies Record<string, GGAsset>

export type GGArtKey = keyof typeof GG_ART

/**
 * Resolve an art key to a usable src, or null when there is nothing to show.
 * Decorative art returns null while pending so nothing renders at all.
 */
export function ggArt(key: GGArtKey): string | null {
  const entry = GG_ART[key] as GGAsset
  if (!entry.pending) return entry.path
  return entry.fallback ?? null
}

/** True once the design's own artwork (not a fallback) is in the repo. */
export function ggArtReady(key: GGArtKey): boolean {
  return !(GG_ART[key] as GGAsset).pending
}

/* ── Icons ────────────────────────────────────────────────────────────────
   The 105-piece icon set from the design project. These are committed, so
   they resolve directly.
   ─────────────────────────────────────────────────────────────────────────── */
export type GGIconGroup = 'emoji' | 'fun' | 'hexbtn' | 'nature' | 'object' | 'ui'

export function ggIcon(group: GGIconGroup, name: string): string {
  return `/gg/icons/${group}/${group}_${name}.png`
}

export const ggSvg = (name: string): string => `/gg/icons/svg/${name}.svg`
