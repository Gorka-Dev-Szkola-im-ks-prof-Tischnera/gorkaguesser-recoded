/**
 * Górka Guesser art manifest.
 *
 * Single source of truth for every image the design system references. Every
 * asset listed here is committed under `public/gg/` — imported from the Claude
 * Design project at
 *
 *   https://claude.ai/design/p/4b95fbd3-4ee6-458d-884b-e56d1084b8de
 *
 * `ggArt()` therefore always resolves. The `pending`/`fallback` escape hatch
 * from the first import pass is gone: nothing is missing any more.
 *
 * TO ADD AN ASSET: drop the file under `public/gg/assets/` and add one line.
 */

export interface GGAsset {
  /** Path under /public. */
  path: string
}

const A = (path: string): GGAsset => ({ path })

export const GG_ART = {
  // ── Brand ────────────────────────────────────────────────────────────────
  logo: A('/gg/assets/logo.png'),
  // Same wordmark, trimmed to the ink and down to 460px. Transactional mail
  // has to inline an absolute URL and cannot resize on the client, so it links
  // this rather than making every recipient pull the 2000px master.
  logoEmail: A('/gg/assets/logo-email.png'),
  logoMark: A('/gg/assets/gg-mark.jpg'),
  gorkaChrome: A('/gg/assets/gorka-chrome.png'),
  // Not ours: GorkaAPI's own mark, worn by the school-login button. Copied in
  // rather than hotlinked from gorkaapi.pl so the button still draws when the
  // provider is down — which is exactly when someone stares at it wondering why.
  gorkaApiMark: A('/gg/assets/gorkaapi-mark.png'),
  titleAbout: A('/gg/assets/title-about.png'),
  titleRules: A('/gg/assets/title-rules.png'),

  // ── Currency & progression ───────────────────────────────────────────────
  // `coin` and `gem` are the canonical currency glyphs: the header pills, the
  // home tiles, the shop, GGCurrencyIcon and the reward pips all resolve
  // through these two keys, so reskinning the economy is a change here and
  // nowhere else. The older single-coin and single-gem art stays available
  // below as `coinG` / `gemV2` for surfaces that want one stone rather than a
  // pile.
  coin: A('/gg/assets/coin-stack-v2.png'),
  coinStack: A('/gg/assets/coin-stack.png'),
  gem: A('/gg/assets/shard-group.png'),
  xpOrb: A('/gg/assets/xp-orb.png'),

  // ── Hero & section backgrounds ───────────────────────────────────────────
  bannerHome: A('/gg/assets/banner-home.jpg'),
  bannerSpray: A('/gg/assets/banner-spray.png'),
  bannerUrban: A('/gg/assets/banner-urban.png'),
  bannerY2k: A('/gg/assets/banner-y2k.png'),
  bgSolo: A('/gg/assets/bg-solo.jpg'),
  bgVersus: A('/gg/assets/bg-versus.jpg'),
  bgA: A('/gg/assets/bg-a.jpg'),
  bgB: A('/gg/assets/bg-b.jpg'),
  bgC: A('/gg/assets/bg-c.jpg'),
  graphBg: A('/gg/assets/graph-bg.jpg'),
  paperTeal: A('/gg/assets/paper-teal.png'),

  // ── Stickers ─────────────────────────────────────────────────────────────
  star: A('/gg/assets/star.png'),
  butterfly: A('/gg/assets/butterfly.png'),
  balloon: A('/gg/assets/balloon.png'),
  cd: A('/gg/assets/cd.png'),
  knot: A('/gg/assets/knot.png'),
  hand: A('/gg/assets/hand.png'),
  lollipop: A('/gg/assets/lollipop.png'),
  flipphone: A('/gg/assets/flipphone.png'),
  smileyRed: A('/gg/assets/smiley-red.png'),
  pixelHeart: A('/gg/assets/pixel-heart.png'),
  checkerHeart: A('/gg/assets/checker-heart.png'),
  planetBlack: A('/gg/assets/planet-black.png'),
  planetWhite: A('/gg/assets/planet-white.png'),
  sparkleWhite: A('/gg/assets/sparkle-white.png'),
  sparkleBlack: A('/gg/assets/sparkle-black.png'),
  flowerSpray: A('/gg/assets/flower-spray.png'),
  cutFlowerSpray: A('/gg/assets/cut-flower-spray.png'),
  clashBoom: A('/gg/assets/clash-boom.png'),
  vs: A('/gg/assets/vs.png'),
  crosshair: A('/gg/assets/crosshair.png'),

  // ── Blob mascots ─────────────────────────────────────────────────────────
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

  // 256px copies of the poses above, for GorekDock. The full-size art is ~1 MB
  // each, which is fine for a sticker a page shows once and wrong for a dock
  // that renders one at 52-78px on every route. Regenerate with
  // `node scripts/blob-sm.mjs`.
  blobIdleSm: A('/gg/assets/blob-idle-sm.png'),
  blobLaughingSm: A('/gg/assets/blob-laughing-sm.png'),
  blobCelebrateSm: A('/gg/assets/blob-celebrate-sm.png'),
  blobSadSm: A('/gg/assets/blob-sad-sm.png'),
  blobThinkingSm: A('/gg/assets/blob-thinking-sm.png'),
  blobShockedSm: A('/gg/assets/blob-shocked-sm.png'),
  blobGhostSm: A('/gg/assets/blob-ghost-sm.png'),
  blobMoneySm: A('/gg/assets/blob-money-sm.png'),
  blobBrokenSm: A('/gg/assets/blob-broken-sm.png'),
  blobSleepingSm: A('/gg/assets/blob-sleeping-sm.png'),
  blobNervousSm: A('/gg/assets/blob-nervous-sm.png'),
  blobCoolSm: A('/gg/assets/blob-cool-sm.png'),

  // ── Spray splotches (die-cut underlays / CSS masks) ──────────────────────
  splotchBlue: A('/gg/assets/cut-splotch-blue.png'),
  splotchMagenta: A('/gg/assets/cut-splotch-magenta.png'),
  splotchGold: A('/gg/assets/cut-splotch-gold.png'),
  splotchLavender: A('/gg/assets/cut-splotch-lavender.png'),
  splotchMint: A('/gg/assets/cut-splotch-mint.png'),
  splotchPink: A('/gg/assets/cut-splotch-pink.png'),

  // ── Map pins & stamps ────────────────────────────────────────────────────
  pinYou: A('/gg/assets/pin-you.png'),
  pinTarget: A('/gg/assets/pin-target.png'),
  pinRival: A('/gg/assets/pin-rival.png'),
  winStamp: A('/gg/assets/win-stamp.png'),
  loseStamp: A('/gg/assets/lose-stamp.png'),
  stampHot: A('/gg/assets/stamp-hot.png'),
  stampNew: A('/gg/assets/stamp-new.png'),
  stampSold: A('/gg/assets/stamp-sold.png'),

  // ── Empty states ─────────────────────────────────────────────────────────
  emptyBag: A('/gg/assets/empty-bag.png'),
  emptyNoResults: A('/gg/assets/empty-nores.png'),
  empty404: A('/gg/assets/empty-404.png'),

  // ── Reward chests ────────────────────────────────────────────────────────
  chestWoodClosed: A('/gg/assets/chest-wood-closed.png'),
  chestWoodClosedAlt: A('/gg/assets/chest-wood-closed-alt.png'),
  chestWoodIdle: A('/gg/assets/chest-wood-idle.png'),
  chestWoodCracked: A('/gg/assets/chest-wood-cracked.png'),
  chestWoodOpen: A('/gg/assets/chest-wood-open.png'),
  chestSilverClosed: A('/gg/assets/chest-silver-closed.png'),
  chestGoldClosed: A('/gg/assets/chest-gold-closed.png'),
  chestGoldBurst: A('/gg/assets/chest-gold-burst.png'),
  chestOpen: A('/gg/assets/chest-open.png'),
  chestOpenLight: A('/gg/assets/chest-open-light.png'),
  chestGem: A('/gg/assets/chest-gem.png'),
  chestDebris: A('/gg/assets/chest-debris.png'),

  // ── Locks & keys ─────────────────────────────────────────────────────────
  lockClosed: A('/gg/assets/lock-closed.png'),
  lockBroken: A('/gg/assets/lock-broken.png'),
  keyGold: A('/gg/assets/key-gold.png'),

  // ── Daily streak ─────────────────────────────────────────────────────────
  streakFlameSmall: A('/gg/assets/streak-flame-small.png'),
  streakFlameBig: A('/gg/assets/streak-flame-big.png'),
  streakFlameBlue: A('/gg/assets/streak-flame-blue.png'),
  streakFlameOut: A('/gg/assets/streak-flame-out.png'),
  streakFreeze: A('/gg/assets/streak-freeze.png'),
  streakCalendar: A('/gg/assets/streak-calendar.png'),

  // ── Puzzle pieces ────────────────────────────────────────────────────────
  puzzlePiece: A('/gg/assets/puzzle-piece.png'),
  puzzleScattered: A('/gg/assets/puzzle-scattered.png'),
  puzzleGrid: A('/gg/assets/puzzle-grid.png'),
  puzzleTileGlow: A('/gg/assets/puzzle-tile-glow.png'),

  // ── Exploration (school, floors, wayfinding) ─────────────────────────────
  explorePin: A('/gg/assets/explore-pin.png'),
  explorePinUnknown: A('/gg/assets/explore-pin-unknown.png'),
  explorePinStar: A('/gg/assets/explore-pin-star.png'),
  exploreCompass: A('/gg/assets/explore-compass.png'),
  exploreDoor: A('/gg/assets/explore-door.png'),
  exploreSchool: A('/gg/assets/explore-school.png'),
  exploreFloors: A('/gg/assets/explore-floors.png'),
  exploreFlag: A('/gg/assets/explore-flag.png'),
  explorePath: A('/gg/assets/explore-path.png'),
  exploreSign: A('/gg/assets/explore-sign.png'),

  // ── Currency drops, piles & shards ───────────────────────────────────────
  coinG: A('/gg/assets/coin-g.png'),
  coinPair: A('/gg/assets/coin-pair.png'),
  coinStackV2: A('/gg/assets/coin-stack-v2.png'),
  coinBurst: A('/gg/assets/coin-burst.png'),
  coinSpill: A('/gg/assets/coin-spill.png'),
  gemV2: A('/gg/assets/gem-v2.png'),
  gemTokens: A('/gg/assets/gem-tokens.png'),
  gemCracked: A('/gg/assets/gem-cracked.png'),
  shard: A('/gg/assets/shard.png'),
  shardGroup: A('/gg/assets/shard-group.png'),

  // ── Boosts & multipliers ─────────────────────────────────────────────────
  boostPotion: A('/gg/assets/boost-potion.png'),
  boostPotionCoins: A('/gg/assets/boost-potion-coins.png'),
  boostBottleEmpty: A('/gg/assets/boost-bottle-empty.png'),
  boostOrb: A('/gg/assets/boost-orb.png'),
  boostRing: A('/gg/assets/boost-ring.png'),
  boostBadge: A('/gg/assets/boost-badge.png'),

  // ── Podium medals ────────────────────────────────────────────────────────
  medalGold: A('/gg/assets/medal-gold.png'),
  medalSilver: A('/gg/assets/medal-silver.png'),
  medalBronze: A('/gg/assets/medal-bronze.png'),

  // ── Decorative frames & share art ────────────────────────────────────────
  // NOT avatar frames: those are SVG decor in components/avatarFrames.tsx.
  frameGold: A('/gg/assets/frame-gold.png'),
  frameSilver: A('/gg/assets/frame-silver.png'),
  frameBronze: A('/gg/assets/frame-bronze.png'),
  framePicture: A('/gg/assets/frame-picture.png'),
  shareCard: A('/gg/assets/share-card.png'),

  // ── UI furniture ─────────────────────────────────────────────────────────
  podium: A('/gg/assets/podium.png'),
  sparkleStar: A('/gg/assets/sparkle-star.png'),
  confetti: A('/gg/assets/confetti.png'),
  shield: A('/gg/assets/shield.png'),
  barFull: A('/gg/assets/bar-full.png'),
  barEmpty: A('/gg/assets/bar-empty.png'),
  stopwatch: A('/gg/assets/stopwatch.png'),
  hourglass: A('/gg/assets/hourglass.png'),
  ticket: A('/gg/assets/ticket.png'),
} as const satisfies Record<string, GGAsset>

export type GGArtKey = keyof typeof GG_ART

/** Resolve an art key to its `/public` path. */
export function ggArt(key: GGArtKey): string {
  return GG_ART[key].path
}

/* ── Indexed art families ─────────────────────────────────────────────────
   Avatars, ranks, bot portraits, panorama strips and the video loops are
   addressed by index or name rather than by a manifest key, so they get small
   builders instead of more entries above. (Avatar frames are not images at
   all: they are SVG decor in components/avatarFrames.tsx.)
   ─────────────────────────────────────────────────────────────────────────── */

/** Default avatars `av-01` … `av-06`. 1-based, wraps. */
export function ggAvatar(n: number): string {
  const i = ((Math.trunc(n) - 1) % 6 + 6) % 6 + 1
  return `/gg/assets/av-0${i}.png`
}

/**
 * Rank medal art, low tier to high. Only the top three tiers ship
 * (`rank-4` Platinum, `rank-5` Diamond, `rank-6` Master), because the
 * leaderboard podium is the only place that draws a medal. Anything lower
 * clamps to tier 4.
 */
export function ggRank(tier: number): string {
  const i = Math.min(6, Math.max(4, Math.trunc(tier)))
  return `/gg/assets/rank-${i}.png`
}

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
  return ggAvatar(GG_BOTS.indexOf(key) + 1)
}

/**
 * Stylised floor-plan illustration (floor 2), used as decoration on the
 * landing page. It is art, not a playable map: the plans the game measures
 * guesses on are `public/maps/gg_floor_N.png` (see FLOOR_MAP_IMAGES in
 * lib/constants.ts).
 */
export const GG_FLOOR_ART = '/gg/assets/floor-2.jpg'

/** Decorative panorama strip `pano-01s` … `pano-06s`. 1-based, wraps. */
export function ggPanoStrip(n: number): string {
  const i = ((Math.trunc(n) - 1) % 6 + 6) % 6 + 1
  return `/gg/assets/pano-0${i}s.jpg`
}

export const GG_VIDEOS = ['chrome', 'foil'] as const
export type GGVideo = (typeof GG_VIDEOS)[number]

/** Looping texture video: a chrome sweep or a holographic foil shimmer. */
export function ggVideo(name: GGVideo): string {
  return `/gg/assets/vid-${name}.mp4`
}

/* ── Icons ────────────────────────────────────────────────────────────────
   The 105-piece icon set from the design project, plus the 10 line SVGs.
   ─────────────────────────────────────────────────────────────────────────── */
export type GGIconGroup = 'emoji' | 'fun' | 'hexbtn' | 'logo' | 'nature' | 'object' | 'ui'

export function ggIcon(group: GGIconGroup, name: string): string {
  return `/gg/icons/${group}/${group}_${name}.png`
}

export const ggSvg = (name: string): string => `/gg/icons/svg/${name}.svg`
