/**
 * Górka Guesser art manifest.
 *
 * Single source of truth for every image the design system references. Assets
 * live under `public/gg/`. The fonts and the icon set are committed; the large
 * artwork (logo, mascots, spray splotches, hero backgrounds, video loops) is
 * still being added — see DESIGN_ASSETS.md at the repo root.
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
  logo: A('/gg/assets/logo.png', { fallback: '/logo/GG_Logo_text_below.png', pending: true }),
  logoMark: A('/gg/assets/gg-mark.jpg', { fallback: '/logo/GG_Logo_Notxt_nobg.png', pending: true }),

  // ── Currency & progression ───────────────────────────────────────────────
  coin: A('/gg/assets/coin-gg.png', { fallback: '/gg/icons/ui/ui_coin.png', pending: true }),
  coinStack: A('/gg/assets/coin-stack.png', { fallback: '/gg/icons/ui/ui_coin.png', pending: true }),
  gem: A('/gg/assets/gem-premium.png', { fallback: '/icons/Diamond_Gems.png', pending: true }),
  xpOrb: A('/gg/assets/xp-orb.png', { fallback: '/gg/icons/nature/nature_star.png', pending: true }),

  // ── Hero & section backgrounds ───────────────────────────────────────────
  bannerHome: A('/gg/assets/banner-home.jpg', { fallback: '/banners/bacground_banner_main.png', pending: true }),
  bgSolo: A('/gg/assets/bg-solo.jpg', { fallback: '/banners/solo_bacground.png', pending: true }),
  bgVersus: A('/gg/assets/bg-versus.jpg', { fallback: '/banners/versus_background.png', pending: true }),
  graphBg: A('/gg/assets/graph-bg.jpg', { pending: true }),

  // ── Stickers (decorative — absent until committed) ───────────────────────
  star: A('/gg/assets/star.png'),
  butterfly: A('/gg/assets/butterfly.png', { pending: true }),
  balloon: A('/gg/assets/balloon.png', { pending: true }),
  cd: A('/gg/assets/cd.png', { pending: true }),
  sparkleWhite: A('/gg/assets/sparkle-white.png', { pending: true }),
  sparkleBlack: A('/gg/assets/sparkle-black.png', { pending: true }),
  vs: A('/gg/assets/vs.png', { pending: true }),
  crosshair: A('/gg/assets/crosshair.png', { pending: true }),

  // ── Blob mascots (decorative) ────────────────────────────────────────────
  blobIdle: A('/gg/assets/blob-idle.png', { pending: true }),
  blobLaughing: A('/gg/assets/blob-laughing.png', { pending: true }),
  blobCelebrate: A('/gg/assets/blob-celebrate.png', { pending: true }),
  blobSad: A('/gg/assets/blob-sad.png', { pending: true }),
  blobThinking: A('/gg/assets/blob-thinking.png', { pending: true }),
  blobShocked: A('/gg/assets/blob-shocked.png', { pending: true }),
  blobGhost: A('/gg/assets/blob-ghost.png', { fallback: '/gg/icons/emoji/emoji_ghost.png', pending: true }),
  blobMoney: A('/gg/assets/blob-money.png', { pending: true }),
  blobBroken: A('/gg/assets/blob-broken.png', { pending: true }),
  blobSleeping: A('/gg/assets/blob-sleeping.png', { pending: true }),
  blobNervous: A('/gg/assets/blob-nervous.png', { pending: true }),
  blobCool: A('/gg/assets/blob-cool.png', { pending: true }),

  // ── Spray splotches (decorative underlays) ───────────────────────────────
  splotchBlue: A('/gg/assets/cut-splotch-blue.png', { pending: true }),
  splotchMagenta: A('/gg/assets/cut-splotch-magenta.png', { pending: true }),
  splotchGold: A('/gg/assets/cut-splotch-gold.png', { pending: true }),
  splotchLavender: A('/gg/assets/cut-splotch-lavender.png', { pending: true }),
  splotchMint: A('/gg/assets/cut-splotch-mint.png', { pending: true }),
  splotchPink: A('/gg/assets/cut-splotch-pink.png', { pending: true }),

  // ── Map pins & stamps ────────────────────────────────────────────────────
  pinYou: A('/gg/assets/pin-you.png', { pending: true }),
  pinTarget: A('/gg/assets/pin-target.png', { pending: true }),
  pinRival: A('/gg/assets/pin-rival.png', { pending: true }),
  winStamp: A('/gg/assets/win-stamp.png', { pending: true }),
  loseStamp: A('/gg/assets/lose-stamp.png', { pending: true }),

  // ── Empty states ─────────────────────────────────────────────────────────
  emptyBag: A('/gg/assets/empty-bag.png', { fallback: '/gg/icons/ui/ui_backpack.png', pending: true }),
  emptyNoResults: A('/gg/assets/empty-nores.png', { fallback: '/gg/icons/emoji/emoji_ghost.png', pending: true }),
  empty404: A('/gg/assets/empty-404.png', { fallback: '/gg/icons/emoji/emoji_ghost.png', pending: true }),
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
