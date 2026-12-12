#!/usr/bin/env node
/**
 * Art intake: Codex renders in incoming-art/ -> die-cut -> public/, in one go.
 *
 *   node scripts/intakeArt.mjs              process incoming-art/
 *   node scripts/intakeArt.mjs --dry        do the whole cut in a temp folder,
 *                                           report, write nothing to the repo
 *   node scripts/intakeArt.mjs --in <dir>   read renders from another folder
 *   node scripts/intakeArt.mjs --force      overwrite art that is already delivered
 *   node scripts/intakeArt.mjs --list       the inventory, with what is delivered
 *   node scripts/intakeArt.mjs --check-doc  every id has a prompt in
 *                                           docs/design/codex-reference.md, and back
 *
 * What it does with each file:
 *
 *   1. Matches the file name to an inventory id below (case-insensitive,
 *      Polish letters folded, spaces and underscores read as hyphens, and
 *      Codex suffixes such as "_1", " (1)", "-copy" or a timestamp dropped).
 *   2. Refuses to touch an id that is already delivered unless --force.
 *   3. Cuts it: scripts/diecut.mjs (dieCut) for the transparent kinds, then the
 *      white die-cut halo, a square canvas where the app draws the art in a
 *      square box, and the final size. Opaque kinds (link cards, banners) are
 *      cover-cropped to their size instead.
 *   4. Runs the diecut audit (audit) over everything it produced, and fails a
 *      file that came out opaque or empty instead of copying it.
 *   5. Copies the results to their targets, and for a chat sticker flips
 *      `delivered: true` in lib/chatStickers.ts with a targeted text edit.
 *   6. Prints a table of matched, unmatched and failed files, then the wiring
 *      steps for art that code still has to point at.
 *
 * Why the halo is added here and not asked of Codex: the app's stickers carry
 * a white die-cut rim, and a white rim drawn on a white backdrop is exactly
 * what the flood fill removes. So Codex draws the subject without a rim, and
 * the rim is rebuilt from the cut's own silhouette: same thickness on every
 * sticker, every time.
 *
 * diecut.mjs is used as is. Nothing here changes how it cuts.
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import sharp from 'sharp'
import { audit, dieCut } from './diecut.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/')
const abs = (p) => path.join(ROOT, p)

const STICKER_SOURCE = 'lib/chatStickers.ts'
const REFERENCE_DOC = 'docs/design/codex-reference.md'
const DEFAULT_IN = 'incoming-art'
const IMAGE_EXT = /\.(png|jpe?g|webp)$/i

/* ── Kinds ───────────────────────────────────────────────────────────────────
   How each kind of art is cut and sized. `halo` is the white die-cut rim as a
   share of the art's longer side (the delivered Gorek poses measure 2.4 %).
   `square` pads the art onto a square canvas, because chat and the shop draw
   stickers into a fixed square <img> without object-contain.
   ─────────────────────────────────────────────────────────────────────────── */

export const KINDS = {
  sticker: { cut: true, halo: 0.024, square: true, size: 512, codex: '1024x1024' },
  mascot: { cut: true, halo: 0.024, square: true, size: 768, small: 256, codex: '1024x1024' },
  icon: { cut: true, halo: 0.03, square: true, size: 256, codex: '1024x1024' },
  item: { cut: true, halo: 0, square: false, size: 512, codex: '1024x1024' },
  emblem: { cut: true, halo: 0.024, square: true, size: 1024, codex: '1024x1024' },
  og: { cut: false, width: 1200, height: 630, logo: true, codex: '1536x1024' },
  banner: { cut: false, width: 1536, height: 512, logo: false, codex: '1536x1024' },
}

export const BATCHES = {
  1: 'Chat stickers',
  2: 'Gorek poses',
  3: 'Icons: notifications, power-ups, modes',
  4: 'Link cards (Open Graph)',
  5: 'Season "Plan lekcji" key art',
  6: 'Puzzle and bot ladder',
}

/* ── Inventory ───────────────────────────────────────────────────────────────
   Every piece of art the app is waiting for. `id` is the file name Codex must
   use (`<id>.png`) and the base name of the output. `usedAt` is where the
   stand-in sits today; `wire` is what code still has to change once the file
   lands (stickers need nothing: the intake flips their flag).
   The chat stickers are not listed here: they are read from lib/chatStickers.ts
   so a new sticker there shows up in the intake without touching this file.
   ─────────────────────────────────────────────────────────────────────────── */

const ASSETS = 'public/gg/assets'

/** @type {Array<{id:string,batch:number,kind:string,target:string,size?:number,tol?:number,holes?:boolean,usedAt:string[],wire:string}>} */
const ITEMS = [
  // ── Batch 2: Gorek poses ──────────────────────────────────────────────────
  {
    id: 'blob-friends', batch: 2, kind: 'mascot', target: `${ASSETS}/blob-friends.png`,
    usedAt: ['app/(app)/znajomi/FriendsHub.tsx:279 banner (blobLaughingSm)', 'app/(app)/znajomi/loading.tsx:8'],
    wire: "GG_ART blobFriends + blobFriendsSm; swap blobLaughingSm in FriendsHub.tsx:279 and znajomi/loading.tsx (add 'blobFriendsSm' to GGLoadingBlob)",
  },
  {
    id: 'blob-duel', batch: 2, kind: 'mascot', target: `${ASSETS}/blob-duel.png`,
    usedAt: ['components/realtime/ToastStack.tsx:162 "Wyzwanie na pojedynek" (no mascot)', 'components/realtime/ToastStack.tsx:235 "Pojedynek czeka"'],
    wire: 'GG_ART blobDuel + blobDuelSm; show blobDuelSm in the challenge toast and the "Pojedynek czeka" card',
  },
  {
    id: 'blob-invite', batch: 2, kind: 'mascot', target: `${ASSETS}/blob-invite.png`,
    usedAt: ['components/realtime/ToastStack.tsx:203 "Zaproszenie do gry" (no mascot)'],
    wire: 'GG_ART blobInvite + blobInviteSm; show blobInviteSm in the party invite toast',
  },
  {
    id: 'blob-arrived', batch: 2, kind: 'mascot', target: `${ASSETS}/blob-arrived.png`,
    usedAt: ['features/explore/RouteBanner.tsx:49 "Jesteś na miejscu" (no art)'],
    wire: 'GG_ART blobArrived + blobArrivedSm; add it to the arrived state of RouteBanner',
  },
  {
    id: 'blob-badge', batch: 2, kind: 'mascot', target: `${ASSETS}/blob-badge.png`,
    usedAt: ['components/badges/BadgeShelf.tsx (no mascot)', 'features/notifications/NotificationPanel.tsx:35 badge_granted'],
    wire: 'GG_ART blobBadge + blobBadgeSm; use on the badge shelf and wherever a new badge is announced',
  },
  {
    id: 'blob-levelup', batch: 2, kind: 'mascot', target: `${ASSETS}/blob-levelup.png`,
    usedAt: ["app/(app)/level-rewards/page.tsx:782 pass banner (blobMoney)", "features/game/GameSummary.tsx:313 level-up strip (fun 'rocket' icon)"],
    wire: 'GG_ART blobLevelup + blobLevelupSm; swap blobMoney in the pass banner, rocket in the level-up strip',
  },
  {
    id: 'blob-empty', batch: 2, kind: 'mascot', target: `${ASSETS}/blob-empty.png`,
    usedAt: ["app/(app)/level-rewards/page.tsx:1031 'pusto tu' (emoji ghost)", "features/game/GameSummary.tsx:406 (emoji ghost)", 'app/(app)/znajomi/FriendsHub.tsx:344 GGEmptyState (fist-bump)'],
    wire: 'GG_ART blobEmpty + blobEmptySm; pass <img> of blobEmptySm as GGEmptyState icon on empty lists',
  },
  {
    id: 'blob-loading', batch: 2, kind: 'mascot', target: `${ASSETS}/blob-loading.png`,
    usedAt: ["app/(app)/loading.tsx:10 GGLoadingScreen blob='blobIdleSm' (and every segment loading.tsx)"],
    wire: "GG_ART blobLoading + blobLoadingSm; add 'blobLoadingSm' to GGLoadingBlob and use it in app/(app)/loading.tsx",
  },
  {
    id: 'blob-wave', batch: 2, kind: 'mascot', target: `${ASSETS}/blob-wave.png`,
    usedAt: ["lib/mascot.ts:78 firstVisit -> 'blobIdleSm'"],
    wire: "GG_ART blobWave + blobWaveSm; BUCKET_ART.firstVisit = 'blobWaveSm' in lib/mascot.ts",
  },
  {
    id: 'blob-fire', batch: 2, kind: 'mascot', target: `${ASSETS}/blob-fire.png`,
    usedAt: ["lib/mascot.ts:80 streakMilestone -> 'blobCelebrateSm'"],
    wire: "GG_ART blobFire + blobFireSm; BUCKET_ART.streakMilestone = 'blobFireSm' in lib/mascot.ts",
  },
  {
    id: 'blob-chest', batch: 2, kind: 'mascot', target: `${ASSETS}/blob-chest.png`,
    usedAt: ["lib/mascot.ts:83 postChest -> 'blobMoneySm'"],
    wire: "GG_ART blobChest + blobChestSm; BUCKET_ART.postChest = 'blobChestSm' in lib/mascot.ts",
  },

  // ── Batch 3: icons ────────────────────────────────────────────────────────
  {
    id: 'icon-duel', batch: 3, kind: 'icon', target: `${ASSETS}/icon-duel.png`,
    usedAt: ["features/notifications/NotificationPanel.tsx:33 duel_challenge (fun 'target')", 'components/realtime/ToastStack.tsx:162, 235, 406'],
    wire: "GG_ART iconDuel; replace ggIcon('fun', 'target') at those four places",
  },
  {
    id: 'icon-party', batch: 3, kind: 'icon', target: `${ASSETS}/icon-party.png`,
    usedAt: ["features/notifications/NotificationPanel.tsx:34 party_invite (fun 'balloon')", "components/realtime/ToastStack.tsx:203, 406 (fun 'flag')"],
    wire: "GG_ART iconParty; replace the balloon and flag icons there",
  },
  {
    id: 'icon-badge', batch: 3, kind: 'icon', target: `${ASSETS}/icon-badge.png`,
    usedAt: ["features/notifications/NotificationPanel.tsx:35 badge_granted (fun 'trophy')"],
    wire: "GG_ART iconBadge; TYPE_ART.badge_granted = ggArt('iconBadge')",
  },
  {
    id: 'pu-extra-time', batch: 3, kind: 'icon', target: `${ASSETS}/pu-extra-time.png`,
    usedAt: ["lib/versusPowerUps.ts:69 extra_time (fun 'hourglass')"],
    wire: "GG_ART puExtraTime; POWER_UPS.extra_time.icon = ggArt('puExtraTime')",
  },
  {
    id: 'pu-floor-hint', batch: 3, kind: 'icon', target: `${ASSETS}/pu-floor-hint.png`,
    usedAt: ["lib/versusPowerUps.ts:78 floor_hint (ui 'arrow-up')"],
    wire: "GG_ART puFloorHint; POWER_UPS.floor_hint.icon = ggArt('puFloorHint')",
  },
  {
    id: 'pu-narrow', batch: 3, kind: 'icon', target: `${ASSETS}/pu-narrow.png`,
    usedAt: ["lib/versusPowerUps.ts:87 narrow (fun 'target')"],
    wire: "GG_ART puNarrow; POWER_UPS.narrow.icon = ggArt('puNarrow')",
  },
  {
    id: 'pu-shield', batch: 3, kind: 'icon', target: `${ASSETS}/pu-shield.png`,
    usedAt: ["lib/versusPowerUps.ts:96 shield (ui 'shield')"],
    wire: "GG_ART puShield; POWER_UPS.shield.icon = ggArt('puShield')",
  },
  {
    id: 'pu-clear-view', batch: 3, kind: 'icon', target: `${ASSETS}/pu-clear-view.png`,
    usedAt: ["lib/versusPowerUps.ts:105 clear_view (nature 'sun')"],
    wire: "GG_ART puClearView; POWER_UPS.clear_view.icon = ggArt('puClearView')",
  },
  {
    id: 'mode-blitz', batch: 3, kind: 'icon', target: `${ASSETS}/mode-blitz.png`,
    usedAt: ["features/versus/versusMeta.tsx:58 blitz (nature 'lightning')"],
    wire: "GG_ART modeBlitz; MODE_LOOK.blitz.icon = ggArt('modeBlitz')",
  },
  {
    id: 'mode-class-teams', batch: 3, kind: 'icon', target: `${ASSETS}/mode-class-teams.png`,
    usedAt: ["features/versus/versusMeta.tsx:59 class_teams (fun 'flag')"],
    wire: "GG_ART modeClassTeams; MODE_LOOK.class_teams.icon = ggArt('modeClassTeams')",
  },
  {
    id: 'mode-coop', batch: 3, kind: 'icon', target: `${ASSETS}/mode-coop.png`,
    usedAt: ["features/versus/versusMeta.tsx:60 coop (emoji 'fist-bump')"],
    wire: "GG_ART modeCoop; MODE_LOOK.coop.icon = ggArt('modeCoop')",
  },
  {
    id: 'mode-sudden-death', batch: 3, kind: 'icon', target: `${ASSETS}/mode-sudden-death.png`,
    usedAt: ["features/versus/versusMeta.tsx:61 sudden_death (emoji 'skull', also the ban notification)"],
    wire: "GG_ART modeSuddenDeath; MODE_LOOK.sudden_death.icon = ggArt('modeSuddenDeath')",
  },

  // ── Batch 4: link cards ───────────────────────────────────────────────────
  {
    id: 'og-home', batch: 4, kind: 'og', target: 'public/opengraph/og-home.jpg',
    usedAt: ['app/(app)/home/page.tsx:22 sitePageMetadata (shared gg-og.jpg, components/site/metadata.ts:19)'],
    wire: 'give sitePageMetadata an image option (components/site/metadata.ts) and pass /opengraph/og-home.jpg',
  },
  {
    id: 'og-lern-map', batch: 4, kind: 'og', target: 'public/opengraph/og-lern-map.jpg',
    usedAt: ['app/lern-map/layout.tsx:22 sitePageMetadata (shared gg-og.jpg)'],
    wire: 'pass /opengraph/og-lern-map.jpg through the new sitePageMetadata image option',
  },
  {
    id: 'og-leaderboard', batch: 4, kind: 'og', target: 'public/opengraph/og-leaderboard.jpg',
    usedAt: ['app/(app)/leaderboard/page.tsx:6 sitePageMetadata (shared gg-og.jpg)'],
    wire: 'pass /opengraph/og-leaderboard.jpg through the new sitePageMetadata image option',
  },
  {
    id: 'og-shop', batch: 4, kind: 'og', target: 'public/opengraph/og-shop.jpg',
    usedAt: ['app/(app)/shop/layout.tsx:6 sitePageMetadata (shared gg-og.jpg)'],
    wire: 'pass /opengraph/og-shop.jpg through the new sitePageMetadata image option',
  },
  {
    id: 'og-guest-game', batch: 4, kind: 'og', target: 'public/opengraph/og-guest-game.jpg',
    usedAt: ['app/(public)/guest-game/layout.tsx:6 sitePageMetadata (shared gg-og.jpg)'],
    wire: 'pass /opengraph/og-guest-game.jpg through the new sitePageMetadata image option',
  },

  // ── Batch 5: season key art ───────────────────────────────────────────────
  {
    id: 'season-plan-lekcji-emblem', batch: 5, kind: 'emblem', target: `${ASSETS}/season-plan-lekcji-emblem.png`,
    usedAt: ['app/(app)/level-rewards/page.tsx:782 pass banner (blobMoney)', 'features/shop/ShopFront.tsx:60 season line (text only)'],
    wire: 'GG_ART seasonPlanLekcjiEmblem; show it in the pass banner and next to the shop season line while season key is plan-lekcji',
  },
  {
    id: 'season-plan-lekcji-banner', batch: 5, kind: 'banner', target: `${ASSETS}/season-plan-lekcji-banner.jpg`,
    usedAt: ['app/(app)/level-rewards/page.tsx:778 pass banner background (GGGrain shader + chrome video)'],
    wire: 'GG_ART seasonPlanLekcjiBanner; lay it under the GGGrain in the pass banner (keep the dark scrim for text)',
  },

  // ── Batch 6: puzzle and bot ladder ────────────────────────────────────────
  {
    id: 'puzzle-solved-stamp', batch: 6, kind: 'sticker', target: `${ASSETS}/puzzle-solved-stamp.png`,
    usedAt: ["app/(app)/puzzle/page.tsx:410 result art (puzzleGrid)"],
    wire: "GG_ART puzzleSolvedStamp; use it for the solved result at puzzle/page.tsx:410",
  },
  {
    id: 'puzzle-failed-stamp', batch: 6, kind: 'sticker', target: `${ASSETS}/puzzle-failed-stamp.png`,
    usedAt: ["app/(app)/puzzle/page.tsx:410 result art (blobThinking)"],
    wire: "GG_ART puzzleFailedStamp; use it for the failed result at puzzle/page.tsx:410",
  },
  {
    id: 'puzzle-perfect', batch: 6, kind: 'item', target: `${ASSETS}/puzzle-perfect.png`,
    usedAt: ["app/(app)/puzzle/page.tsx:410 (puzzleGrid, also for a perfect solve)"],
    wire: 'GG_ART puzzlePerfect; show it instead of the solved stamp on a first-try solve',
  },
  {
    id: 'puzzle-attempt-pip', batch: 6, kind: 'item', target: `${ASSETS}/puzzle-attempt-pip.png`, size: 256,
    usedAt: ['app/(app)/puzzle/page.tsx:339 "Strzały: N" (plain text)'],
    wire: 'GG_ART puzzleAttemptPip; draw one pip per guess left next to the text',
  },
  {
    id: 'puzzle-attempt-pip-spent', batch: 6, kind: 'item', target: `${ASSETS}/puzzle-attempt-pip-spent.png`, size: 256,
    usedAt: ['app/(app)/puzzle/page.tsx:339 "Strzały: N" (plain text)'],
    wire: 'GG_ART puzzleAttemptPipSpent; draw one per guess used',
  },
  ...[1, 2, 3, 4, 5].map((n) => ({
    id: `elo-chevron-${n}`, batch: 6, kind: 'item', target: `${ASSETS}/elo-chevron-${n}.png`, size: 128,
    usedAt: ["features/versus/BotEloCard.tsx:57 (sparkleStar repeated 1 to 5 times)"],
    wire: `GG_ART eloChevron${n}; draw the one chevron for eloChevron(botElo) instead of repeated stars`,
  })),
]

/* ── Chat stickers, read from lib/chatStickers.ts ────────────────────────── */

function readStickerSource() {
  const file = abs(STICKER_SOURCE)
  const src = fs.readFileSync(file, 'utf8')
  const ids = src.match(/CHAT_STICKER_IDS\s*=\s*\[([\s\S]*?)\]\s*as const/)
  if (!ids) throw new Error(`${STICKER_SOURCE}: CHAT_STICKER_IDS not found`)
  const list = [...ids[1].matchAll(/'([a-z0-9_]+)'/g)].map((m) => m[1])
  // The public path is `file: \`/gg/stickers/sticker-${id}.png\`` today; read it
  // rather than assume it, so a moved folder moves the intake with it.
  const fileTpl = src.match(/file:\s*`([^`$]*)\$\{id\}([^`]*)`/)
  if (!fileTpl) throw new Error(`${STICKER_SOURCE}: the sticker file template was not found`)
  return { src, list, prefix: fileTpl[1], suffix: fileTpl[2] }
}

/** The ENTRIES entry of one sticker, as offsets into the source. */
function stickerEntry(src, stickerId) {
  const start = src.indexOf('const ENTRIES')
  if (start < 0) throw new Error(`${STICKER_SOURCE}: const ENTRIES not found`)
  const head = new RegExp(`\\n  ${stickerId}: \\{\\n`, 'g')
  head.lastIndex = start
  const m = head.exec(src)
  if (!m) throw new Error(`${STICKER_SOURCE}: no ENTRIES entry for '${stickerId}'`)
  const bodyStart = m.index + m[0].length
  const bodyEnd = src.indexOf('\n  },', bodyStart)
  if (bodyEnd < 0) throw new Error(`${STICKER_SOURCE}: entry '${stickerId}' is not closed`)
  return { bodyStart, bodyEnd, body: src.slice(bodyStart, bodyEnd) }
}

function stickerDelivered(src, stickerId) {
  return /^\s*delivered:\s*true\s*,?\s*$/m.test(stickerEntry(src, stickerId).body)
}

/** The targeted edit: `delivered: true` in one ENTRIES entry, nothing else. */
export function flipDelivered(src, stickerId) {
  const { bodyStart, body } = stickerEntry(src, stickerId)
  if (/^\s*delivered:\s*true\s*,?\s*$/m.test(body)) return { src, changed: false }
  let next
  if (/^\s*delivered:\s*false\s*,?\s*$/m.test(body)) {
    const local = body.replace(/^(\s*delivered:\s*)false/m, '$1true')
    next = src.slice(0, bodyStart) + local + src.slice(bodyStart + body.length)
  } else {
    next = src.slice(0, bodyStart) + '    delivered: true,\n' + src.slice(bodyStart)
  }
  if (!stickerDelivered(next, stickerId)) throw new Error(`${STICKER_SOURCE}: the edit for '${stickerId}' did not take`)
  return { src: next, changed: true }
}

export function inventory() {
  const { src, list, prefix, suffix } = readStickerSource()
  const stickers = list.map((sid) => ({
    id: `sticker-${sid}`,
    batch: 1,
    kind: 'sticker',
    sticker: sid,
    target: `public${prefix}${sid}${suffix}`,
    usedAt: [
      `lib/chatStickers.ts chatStickerSrc(): placeholder SVG while delivered is false`,
      'features/versus/ChatPanel.tsx:531 (88 px line), :671 picker, :473 (30 px)',
      'features/shop/ShopItemArt.tsx:98, features/shop/TryOn.tsx:80, components/ItemArt.tsx:126, app/(app)/level-rewards/page.tsx:352',
    ],
    wire: 'nothing: the intake sets delivered: true in lib/chatStickers.ts',
  }))
  return { items: [...stickers, ...ITEMS], stickerSrc: src }
}

/** Every file an item writes: the main target, plus the -sm copy for a pose. */
function outputsOf(item) {
  const kind = KINDS[item.kind]
  const out = [item.target]
  if (kind.small) out.push(item.target.replace(/\.png$/, '-sm.png'))
  return out
}

/* ── Name matching ─────────────────────────────────────────────────────────── */

/** Lower case, Polish letters folded, separators as single hyphens. */
export function canon(name) {
  let s = name
  while (IMAGE_EXT.test(s)) s = s.replace(IMAGE_EXT, '')
  return s
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[\s_.()[\]]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

/** Trailing tokens Codex or a download adds: "_1", " (2)", "-copy", "-v2", a timestamp. */
const SUFFIX = /-(\d+|copy|kopia|final|v\d+)$/

/**
 * The inventory id a file name means, and how sure we are: 0 is an exact
 * name, n is n stripped suffixes, 100 is a whole-token substring match.
 */
export function matchName(fileName, ids) {
  const set = new Set(ids)
  let s = canon(fileName)
  for (let stripped = 0; s; stripped++) {
    if (set.has(s)) return { id: s, quality: stripped }
    const next = s.replace(SUFFIX, '')
    if (next === s) break
    s = next
  }
  // Last resort: an id that sits inside the name as whole hyphen tokens, such
  // as "codex-sticker-gg-v3". Longest wins when one id contains another.
  const name = `-${canon(fileName)}-`
  const hits = ids.filter((id) => name.includes(`-${id}-`)).sort((a, b) => b.length - a.length)
  if (hits.length && hits.every((h) => hits[0].includes(h))) return { id: hits[0], quality: 100 }
  if (hits.length > 1) return { id: null, ambiguous: hits }
  return { id: null }
}

/* ── Image helpers ─────────────────────────────────────────────────────────── */

/** 1-D squared Euclidean distance transform (Felzenszwalb and Huttenlocher). */
function edt1d(f, n, d, v, z) {
  let k = 0
  v[0] = 0
  z[0] = -Infinity
  z[1] = Infinity
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
    while (s <= z[k]) {
      k--
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
    }
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = Infinity
  }
  k = 0
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]
  }
}

/** Distance from every pixel to the nearest `inside` pixel. */
function distanceField(inside, w, h) {
  const INF = 1e20
  const grid = new Float64Array(w * h)
  for (let i = 0; i < w * h; i++) grid[i] = inside[i] ? 0 : INF
  const n = Math.max(w, h)
  const f = new Float64Array(n), d = new Float64Array(n), z = new Float64Array(n + 1)
  const v = new Int32Array(n)
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x]
    edt1d(f, h, d, v, z)
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y]
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = grid[y * w + x]
    edt1d(f, w, d, v, z)
    for (let x = 0; x < w; x++) grid[y * w + x] = Math.sqrt(d[x])
  }
  return grid
}

/**
 * The white die-cut rim: the art's silhouette grown by `frac` of its longer
 * side, painted white under the art. Anti-aliased over one pixel, otherwise a
 * hard edge, like the delivered blob-*.png.
 */
async function addHalo(png, frac) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const w0 = info.width, h0 = info.height
  const r = Math.max(3, Math.round(frac * Math.max(w0, h0)))
  const pad = r + 2
  const w = w0 + pad * 2, h = h0 + pad * 2
  const inside = new Uint8Array(w * h)
  for (let y = 0; y < h0; y++) {
    for (let x = 0; x < w0; x++) inside[(y + pad) * w + x + pad] = data[(y * w0 + x) * 4 + 3] >= 128 ? 1 : 0
  }
  const dist = distanceField(inside, w, h)
  const out = Buffer.alloc(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const haloA = Math.min(1, Math.max(0, r + 0.5 - dist[i]))
      const ax = x - pad, ay = y - pad
      let ar = 0, ag = 0, ab = 0, aa = 0
      if (ax >= 0 && ay >= 0 && ax < w0 && ay < h0) {
        const o = (ay * w0 + ax) * 4
        ar = data[o]; ag = data[o + 1]; ab = data[o + 2]; aa = data[o + 3] / 255
      }
      // The art over a white layer: straight-alpha "over".
      const a = aa + haloA * (1 - aa)
      const o = i * 4
      if (a <= 0) continue
      out[o] = Math.round((ar * aa + 255 * haloA * (1 - aa)) / a)
      out[o + 1] = Math.round((ag * aa + 255 * haloA * (1 - aa)) / a)
      out[o + 2] = Math.round((ab * aa + 255 * haloA * (1 - aa)) / a)
      out[o + 3] = Math.round(a * 255)
    }
  }
  return sharp(out, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer()
}

/** Centre the art on a transparent square, so a fixed square <img> never stretches it. */
async function padSquare(png) {
  const m = await sharp(png).metadata()
  const side = Math.max(m.width ?? 0, m.height ?? 0)
  return sharp({ create: { width: side, height: side, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: png, gravity: 'center' }])
    .png()
    .toBuffer()
}

/**
 * How flat the backdrop is: the share of the border ring within diecut's
 * default tolerance of its median colour, and whether the border is already
 * see-through (Codex sometimes ignores "white" and ships alpha).
 */
async function backdrop(src) {
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const w = info.width, h = info.height
  const idx = []
  for (let x = 0; x < w; x++) idx.push(x, (h - 1) * w + x)
  for (let y = 0; y < h; y++) idx.push(y * w, y * w + w - 1)
  const med = [0, 1, 2].map((c) => {
    const vals = idx.map((i) => data[i * 4 + c]).sort((a, b) => a - b)
    return vals[vals.length >> 1]
  })
  let flat = 0, clear = 0
  for (const i of idx) {
    const o = i * 4
    if (data[o + 3] < 16) clear++
    if (Math.abs(data[o] - med[0]) <= 14 && Math.abs(data[o + 1] - med[1]) <= 14 && Math.abs(data[o + 2] - med[2]) <= 14) flat++
  }
  return {
    width: w,
    height: h,
    flatPct: Math.round((100 * flat) / idx.length),
    clearPct: Math.round((100 * clear) / idx.length),
    colour: `rgb(${med.join(',')})`,
    white: med.every((c) => c >= 235),
  }
}

/** The brand mark for link cards, with a soft dark pool behind it. */
async function logoOverlay(width, height) {
  const logoW = Math.round(width * 0.2)
  const logo = await sharp(abs('public/gg/assets/logo-email.png')).resize({ width: logoW }).png().toBuffer()
  const pool = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
      `<defs><radialGradient id="g" cx="0.14" cy="0.2" r="0.42">` +
      `<stop offset="0" stop-color="#0f0a17" stop-opacity="0.72"/>` +
      `<stop offset="1" stop-color="#0f0a17" stop-opacity="0"/></radialGradient></defs>` +
      `<rect width="100%" height="100%" fill="url(#g)"/></svg>`,
  )
  return [
    { input: pool, left: 0, top: 0 },
    { input: logo, left: Math.round(width * 0.04), top: Math.round(height * 0.06) },
  ]
}

/* ── One file ──────────────────────────────────────────────────────────────── */

async function processOne(job, tmp, stage) {
  const { item, file } = job
  const kind = KINDS[item.kind]
  const notes = []
  const bd = await backdrop(file)
  let src = file

  if (kind.cut) {
    if (bd.clearPct > 50) {
      // Real transparency: put it on white so the cut sees the backdrop it
      // was built for, rather than whatever colour the clear pixels hold.
      src = path.join(tmp, 'flat', `${item.id}.png`)
      fs.mkdirSync(path.dirname(src), { recursive: true })
      await sharp(file).flatten({ background: '#ffffff' }).png().toFile(src)
      notes.push('had a transparent backdrop, put on white first')
    } else {
      // Below 60 % the flood fill cannot find the backdrop at all: a gradient,
      // a vignette, a scene. Regenerating is the only fix, so fail it here.
      if (bd.flatPct < 60) throw new Error(`backdrop is not flat (${bd.flatPct}% of the border matches): regenerate on plain flat white`)
      if (bd.flatPct < 90) notes.push(`backdrop not quite flat (${bd.flatPct}% of the border matches)`)
      if (!bd.white) notes.push(`backdrop ${bd.colour}, not white`)
    }
    const cutFile = path.join(tmp, 'cut', `${item.id}.png`)
    const cut = await dieCut(src, cutFile, { tol: item.tol ?? 14, holes: item.holes ?? false, blur: 2, width: 1024 })
    let png = fs.readFileSync(cutFile)
    const cutMeta = await sharp(png).metadata()
    if (kind.halo) png = await addHalo(png, kind.halo)
    if (kind.square) png = await padSquare(png)
    const size = item.size ?? kind.size
    const longSide = Math.max(cutMeta.width ?? 0, cutMeta.height ?? 0)
    if (longSide < size * 0.8) notes.push(`upscaled: the cut is only ${longSide} px`)
    const final = kind.square
      ? await sharp(png).resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ compressionLevel: 9, effort: 10 }).toBuffer()
      : await sharp(png).resize({ width: size }).png({ compressionLevel: 9, effort: 10 }).toBuffer()
    const written = [{ to: item.target, buf: final }]
    if (kind.small) {
      // Same recipe as scripts/blob-sm.mjs: no palette, it drops the alpha.
      const sm = await sharp(final).resize({ width: kind.small }).png({ compressionLevel: 9 }).toBuffer()
      written.push({ to: item.target.replace(/\.png$/, '-sm.png'), buf: sm })
    }
    for (const w of written) {
      const p = path.join(stage, w.to)
      fs.mkdirSync(path.dirname(p), { recursive: true })
      fs.writeFileSync(p, w.buf)
    }
    return { written, notes, cut }
  }

  // Opaque kinds: cover-crop to the exact size, as a JPEG.
  const want = kind.width / kind.height
  const have = bd.width / bd.height
  const lost = have > want ? 1 - want / have : 1 - have / want
  if (lost > 0.3) notes.push(`cropped ${Math.round(lost * 100)}% away: render at ${kind.codex}`)
  let pipe = sharp(file).flatten({ background: '#0f0a17' }).resize(kind.width, kind.height, { fit: 'cover', position: 'centre' })
  if (kind.logo) pipe = sharp(await pipe.png().toBuffer()).composite(await logoOverlay(kind.width, kind.height))
  const buf = await pipe.jpeg({ quality: 84, mozjpeg: true }).toBuffer()
  const p = path.join(stage, item.target)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, buf)
  return { written: [{ to: item.target, buf }], notes }
}

/* ── Table output ──────────────────────────────────────────────────────────── */

function table(rows, cols) {
  const width = cols.map((c) => Math.min(c.max ?? 60, Math.max(c.title.length, ...rows.map((r) => String(r[c.key] ?? '').length))))
  const fmt = (vals) => vals.map((v, i) => String(v ?? '').slice(0, width[i]).padEnd(width[i])).join('  ').trimEnd()
  console.log(fmt(cols.map((c) => c.title)))
  console.log(fmt(width.map((n) => '-'.repeat(n))))
  for (const r of rows) console.log(fmt(cols.map((c) => r[c.key])))
}

function arg(flag) {
  const i = process.argv.indexOf(flag)
  return i === -1 ? undefined : process.argv[i + 1]
}

function walk(dir) {
  const out = []
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue
    const p = path.join(dir, e.name)
    if (e.isDirectory()) out.push(...walk(p))
    else out.push(p)
  }
  return out
}

/** Delivered means every output exists, and for a sticker the flag is on. */
function deliveredState(item, stickerSrc) {
  const files = outputsOf(item).map((t) => fs.existsSync(abs(t)))
  const filesThere = files.every(Boolean)
  if (item.sticker) {
    const flag = stickerDelivered(stickerSrc, item.sticker)
    if (flag && filesThere) return { delivered: true, label: 'delivered' }
    if (flag) return { delivered: true, label: 'FLAG ON, FILE MISSING' }
    if (filesThere) return { delivered: true, label: 'file there, flag off' }
    return { delivered: false, label: 'missing' }
  }
  if (filesThere) return { delivered: true, label: 'delivered' }
  if (files.some(Boolean)) return { delivered: true, label: 'partly there' }
  return { delivered: false, label: 'missing' }
}

/* ── Commands ──────────────────────────────────────────────────────────────── */

function cmdList() {
  const { items, stickerSrc } = inventory()
  for (const [b, title] of Object.entries(BATCHES)) {
    const rows = items
      .filter((i) => i.batch === Number(b))
      .map((i) => {
        const k = KINDS[i.kind]
        const size = k.cut ? `${i.size ?? k.size}${k.square ? ` sq` : ' w'}` : `${k.width}x${k.height}`
        return { file: `${i.id}.png`, kind: i.kind, size, target: i.target, state: deliveredState(i, stickerSrc).label }
      })
    console.log(`\nBatch ${b} · ${title} (${rows.length})`)
    table(rows, [
      { key: 'file', title: 'codex file' },
      { key: 'kind', title: 'kind' },
      { key: 'size', title: 'out' },
      { key: 'target', title: 'target', max: 52 },
      { key: 'state', title: 'state' },
    ])
  }
  const missing = items.filter((i) => !deliveredState(i, stickerSrc).delivered).length
  console.log(`\n${items.length} items, ${missing} still missing.`)
}

function cmdCheckDoc() {
  const { items } = inventory()
  const doc = fs.readFileSync(abs(REFERENCE_DOC), 'utf8')
  // Prompt headings read "### 12. `sticker-gg.png`".
  const inDoc = [...doc.matchAll(/^#{2,4}\s+\d+\.\s+`([a-z0-9-]+)\.png`/gm)].map((m) => m[1])
  const ids = new Set(items.map((i) => i.id))
  const docSet = new Set(inDoc)
  const missing = [...ids].filter((id) => !docSet.has(id))
  const extra = [...docSet].filter((id) => !ids.has(id))
  const dupes = inDoc.filter((id, i) => inDoc.indexOf(id) !== i)
  if (missing.length) console.log(`No prompt in ${REFERENCE_DOC} for: ${missing.join(', ')}`)
  if (extra.length) console.log(`Prompts with no inventory id: ${extra.join(', ')}`)
  if (dupes.length) console.log(`Prompted twice: ${[...new Set(dupes)].join(', ')}`)
  if (missing.length || extra.length || dupes.length) {
    process.exitCode = 1
    return
  }
  console.log(`OK: ${ids.size} inventory ids, ${inDoc.length} prompts, one each.`)
}

async function cmdIntake() {
  const dry = process.argv.includes('--dry')
  const force = process.argv.includes('--force')
  const inDir = path.resolve(arg('--in') ?? abs(DEFAULT_IN))
  const { items, stickerSrc } = inventory()
  const byId = new Map(items.map((i) => [i.id, i]))
  const ids = items.map((i) => i.id)

  const shownIn = inDir.startsWith(ROOT + path.sep) ? rel(inDir) : inDir
  console.log(`${dry ? 'DRY RUN, nothing in the repo changes. ' : ''}Reading ${shownIn}`)
  const files = fs.existsSync(inDir)
    ? walk(inDir).filter((f) => !/^readme(\.md)?$/i.test(path.basename(f)))
    : []

  const rows = []
  const jobs = new Map()
  for (const file of files) {
    const name = path.relative(inDir, file)
    if (!IMAGE_EXT.test(file)) {
      rows.push({ file: name, id: '', result: 'ignored', target: '', note: 'not a png, jpg or webp' })
      continue
    }
    const m = matchName(path.basename(file), ids)
    if (!m.id) {
      rows.push({ file: name, id: '', result: 'UNMATCHED', target: '', note: m.ambiguous ? `ambiguous: ${m.ambiguous.join(', ')}` : 'no inventory id in the name (see --list)' })
      continue
    }
    const job = { file, name, item: byId.get(m.id), quality: m.quality, mtime: fs.statSync(file).mtimeMs }
    const prev = jobs.get(m.id)
    // Two renders for one id: the cleaner name wins, then the newer file.
    if (!prev || job.quality < prev.quality || (job.quality === prev.quality && job.mtime > prev.mtime)) {
      if (prev) rows.push({ file: prev.name, id: m.id, result: 'duplicate', target: '', note: `skipped, using ${name}` })
      jobs.set(m.id, job)
    } else {
      rows.push({ file: name, id: m.id, result: 'duplicate', target: '', note: `skipped, using ${prev.name}` })
    }
  }

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gg-intake-'))
  const stage = path.join(tmp, 'stage')
  const done = []
  try {
    for (const job of jobs.values()) {
      const { item } = job
      const state = deliveredState(item, stickerSrc)
      if (state.delivered && !force) {
        rows.push({ file: job.name, id: item.id, result: 'skipped', target: item.target, note: `${state.label}: pass --force to replace` })
        continue
      }
      try {
        const res = await processOne(job, tmp, stage)
        done.push({ job, res })
      } catch (err) {
        rows.push({ file: job.name, id: item.id, result: 'FAILED', target: item.target, note: String(err?.message ?? err) })
      }
    }

    // The diecut audit over everything this run produced.
    const auditRows = fs.existsSync(stage) ? await audit(stage, { recurse: true }) : []
    const auditOf = new Map(auditRows.map((r) => [r.name, r]))
    const accepted = []
    for (const { job, res } of done) {
      const { item } = job
      const kind = KINDS[item.kind]
      const a = auditOf.get(item.target)
      const notes = [...res.notes]
      let failed = null
      if (kind.cut && a) {
        if (a.transparentPct < 3) failed = `came out opaque (${a.transparentPct}% clear): the cut failed, check the backdrop`
        else if (a.transparentPct > 96) failed = `almost nothing left (${a.transparentPct}% clear): open outline or a white subject`
        else if (a.fillPct < 20) notes.push(`subject fills only ${a.fillPct}% of the canvas`)
      }
      const kb = Math.round(res.written[0].buf.length / 1024)
      const stats = a ? `${a.dims}, ${a.transparentPct}% clear, fill ${a.fillPct}%, ${kb} KB` : `${kind.width}x${kind.height} jpg, ${kb} KB`
      if (failed) {
        rows.push({ file: job.name, id: item.id, result: 'FAILED', target: item.target, note: `${failed}; ${stats}` })
        continue
      }
      rows.push({
        file: job.name,
        id: item.id,
        result: dry ? 'ok (dry)' : 'written',
        target: item.target + (res.written.length > 1 ? ` +${res.written.length - 1}` : ''),
        note: [stats, ...notes].join('; '),
      })
      accepted.push({ item, res })
    }

    // Copy and flip only now, after every check passed.
    let stickerText = stickerSrc
    const flipped = []
    if (!dry) {
      for (const { item, res } of accepted) {
        for (const w of res.written) {
          fs.mkdirSync(path.dirname(abs(w.to)), { recursive: true })
          fs.writeFileSync(abs(w.to), w.buf)
        }
        if (item.sticker) {
          const r = flipDelivered(stickerText, item.sticker)
          stickerText = r.src
          if (r.changed) flipped.push(item.sticker)
        }
      }
      if (flipped.length) fs.writeFileSync(abs(STICKER_SOURCE), stickerText)
    } else {
      for (const { item } of accepted) if (item.sticker && !stickerDelivered(stickerText, item.sticker)) flipped.push(item.sticker)
    }

    const order = { written: 0, 'ok (dry)': 0, skipped: 1, duplicate: 2, FAILED: 3, UNMATCHED: 4, ignored: 5 }
    rows.sort((a, b) => (order[a.result] ?? 9) - (order[b.result] ?? 9) || a.file.localeCompare(b.file))
    console.log('')
    if (rows.length) {
      table(rows, [
        { key: 'file', title: 'file', max: 34 },
        { key: 'id', title: 'id', max: 26 },
        { key: 'result', title: 'result' },
        { key: 'target', title: 'target', max: 50 },
        { key: 'note', title: 'note', max: 90 },
      ])
    } else {
      console.log(`No images in ${shownIn}. Drop Codex renders there (see incoming-art/README.md).`)
    }

    const count = (r) => rows.filter((x) => x.result === r).length
    const ok = accepted.length
    const failed = count('FAILED')
    const unmatched = count('UNMATCHED')
    console.log(`\n${dry ? 'Would write' : 'Written'}: ${ok} · skipped: ${count('skipped')} · duplicates: ${count('duplicate')} · unmatched: ${unmatched} · failed: ${failed}`)
    if (flipped.length) console.log(`${dry ? 'Would set' : 'Set'} delivered: true in ${STICKER_SOURCE} for: ${flipped.join(', ')}`)

    const toWire = accepted.filter(({ item }) => !item.sticker)
    if (toWire.length) {
      console.log('\nStill to wire in code (the art is in place, nothing points at it yet):')
      for (const { item } of toWire) console.log(`  ${item.id}: ${item.wire}`)
    }
    if (!dry && ok) console.log('\nNext: look at the new files in the app (light and dark), then `npx tsc --noEmit` and commit public/ plus lib/chatStickers.ts.')
    if (failed || unmatched) process.exitCode = 1
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--help') || process.argv.includes('-h')) {
    console.log('usage: node scripts/intakeArt.mjs [--dry] [--force] [--in <dir>] | --list | --check-doc')
  } else if (process.argv.includes('--list')) {
    cmdList()
  } else if (process.argv.includes('--check-doc')) {
    cmdCheckDoc()
  } else {
    await cmdIntake()
  }
}
