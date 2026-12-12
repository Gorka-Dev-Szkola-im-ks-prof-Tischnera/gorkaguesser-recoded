/*
 * Chat stickers: the season's die-cut stickers a player can drop into chat.
 *
 * Plain data, no React and no CSS, so the seed, the chat API and the client
 * can all import it. A sticker is addressed by `id` everywhere (message
 * payload, ShopItem lookup by `shopName`), never by its file, so the art can
 * be swapped without touching stored messages.
 *
 * Until the final art lands, each sticker draws from `placeholder`: inline SVG
 * in the house sticker style (cream die-cut halo, ink line, flat colour, bold
 * caption). When Codex delivers `file`, set `delivered: true` on that entry
 * and `chatStickerSrc()` switches to the PNG. CODEX_STICKER_FILES at the end
 * is the delivery list.
 *
 * Placeholder captions use system fonts only: an SVG drawn through <img>
 * cannot reach the app's web fonts.
 */

/**
 * Whether players can send stickers in chat. Live since the social phase:
 * ChatPanel offers the owned ones and `send_chat` (lib/socket/chat.ts)
 * checks ownership before a sticker reaches the room. Turned back to false,
 *   - the shop neither sells nor lists them (lib/shopRotation.ts keeps the
 *     category off the rotating shelf, /api/shop drops it, the "Naklejki" tab
 *     is hidden, and a bundle with a sticker is not offered),
 *   - copy that promises "send it in chat" says it is coming instead,
 *   - the server drops sticker lines and the picker hides.
 */
export const CHAT_STICKERS_LIVE: boolean = true

/** Shop item category of chat stickers. */
export const STICKER_CATEGORY = 'sticker'

/** False for a sticker while CHAT_STICKERS_LIVE is off: kept out of the shop. */
export function isSellableCategory(category: string): boolean {
  return CHAT_STICKERS_LIVE || category !== STICKER_CATEGORY
}

export const CHAT_STICKER_IDS = [
  'gg', 'szostka', 'pala', 'dzwonek', 'kartkowka', 'sciaga',
  'blisko', 'pudlo', 'rewanz', 'luz', 'gdzie', 'brawo',
] as const

export type ChatStickerId = (typeof CHAT_STICKER_IDS)[number]

export interface ChatSticker {
  id: ChatStickerId
  /** Art key for the delivered PNG, to add to GG_ART in lib/ggAssets.ts. */
  art: string
  /** Where the delivered PNG goes, under /public. */
  file: string
  /** Set to true once `file` is committed; until then the placeholder draws. */
  delivered: boolean
  /** ShopItem name, if stickers are sold or granted one by one. */
  shopName: string
  /** Polish alt text and tooltip. */
  label: string
  /** Search words for the sticker picker, lower case, Polish. */
  keywords: readonly string[]
  /** What the final art shows, as a brief for the artist (English). */
  brief: string
  /** Placeholder art: a complete SVG document, 128 x 128. */
  placeholder: string
}

// ── Placeholder art ─────────────────────────────────────────────────────────

const INK = '#141118'
const HALO = '#fff8ec'
const PINK = '#ff3d9a'
const YELLOW = '#ffd02e'
const LIME = '#8fd41f'
const CYAN = '#22c9e0'
const ORANGE = '#ff6b1a'
const PURPLE = '#7b2ff2'
const RED = '#e5243b'
const PAPER = '#fdfbf4'
const FONT = "'Arial Black','Segoe UI Black',Arial,sans-serif"

/** A shape drawn twice: once fat in cream for the die-cut halo, then filled
 *  with an ink outline on top. */
function cut(shape: string, fill: string, ink = 3.5): string {
  return (
    `<g stroke-linejoin="round" stroke-linecap="round">` +
    `<g fill="${HALO}" stroke="${HALO}" stroke-width="${ink + 9}">${shape}</g>` +
    `<g fill="${fill}" stroke="${INK}" stroke-width="${ink}">${shape}</g></g>`
  )
}

/** A bold caption with an ink outline and a cream halo round that. */
function caption(text: string, x: number, y: number, size: number, fill: string, rotate = 0): string {
  const t = (stroke: string, width: number, paint: string) =>
    `<text x="${x}" y="${y}" font-family="${FONT}" font-weight="900" font-size="${size}" text-anchor="middle" ` +
    `fill="${paint}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" paint-order="stroke">${text}</text>`
  return (
    `<g transform="rotate(${rotate} ${x} ${y})">` +
    t(HALO, size * 0.42, HALO) + t(INK, size * 0.2, fill) +
    `</g>`
  )
}

/** A captioned tape label across the bottom of a sticker. */
function label(text: string, y: number, fill: string, ink = INK, size = 15, rotate = -4): string {
  const w = Math.max(56, text.length * size * 0.78 + 16)
  return (
    `<g transform="rotate(${rotate} 64 ${y})">` +
    cut(`<rect x="${64 - w / 2}" y="${y - size * 0.95}" width="${w}" height="${size * 1.5}" rx="3"/>`, fill, 3) +
    `<text x="64" y="${y + size * 0.28}" font-family="${FONT}" font-weight="900" font-size="${size}" text-anchor="middle" fill="${ink}">${text}</text>` +
    `</g>`
  )
}

function svg(body: string, rotate: number): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">` +
    `<g transform="rotate(${rotate} 64 64)">${body}</g></svg>`
  )
}

/** Notebook card with ruled lines, the ground for the grade stickers. */
const card = (fill = PAPER) =>
  cut('<rect x="22" y="16" width="84" height="88" rx="4"/>', fill) +
  `<g stroke="#5b8dd6" stroke-opacity="0.45" stroke-width="1.4">` +
  [36, 50, 64, 78, 92].map((y) => `<path d="M 26 ${y} H 102"/>`).join('') +
  `</g><path d="M 36 18 V 102" stroke="${RED}" stroke-opacity="0.6" stroke-width="1.6"/>`

const burst = (r1: number, r2: number, n: number) => {
  let d = ''
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1
    const a = (Math.PI * i) / n - Math.PI / 2
    d += `${i ? 'L' : 'M'} ${(64 + r * Math.cos(a)).toFixed(1)} ${(60 + r * Math.sin(a)).toFixed(1)} `
  }
  return `<path d="${d}Z"/>`
}

const ART: Record<ChatStickerId, string> = {
  gg: svg(cut(burst(50, 36, 12), PINK) + caption('GG', 64, 75, 44, YELLOW, -6), -4),

  szostka: svg(
    card() +
      `<path d="M 74 34 C 64 28 50 34 48 52 C 46 68 52 84 64 84 C 76 84 80 74 78 66 C 76 58 68 56 60 58 C 52 60 48 68 48 72" fill="none" stroke="${RED}" stroke-width="7" stroke-linecap="round"/>` +
      `<path d="M 82 42 h 16 M 90 34 v 16" stroke="${RED}" stroke-width="6" stroke-linecap="round"/>` +
      label('SZÓSTKA', 104, YELLOW),
    4,
  ),

  pala: svg(
    card() +
      `<path d="M 56 38 L 68 30 V 84" fill="none" stroke="${RED}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M 50 92 Q 66 86 84 90" fill="none" stroke="${RED}" stroke-width="4" stroke-linecap="round"/>` +
      label('PAŁA', 104, PINK, '#ffffff'),
    -5,
  ),

  dzwonek: svg(
    cut('<path d="M 64 18 C 42 18 36 40 36 58 C 36 70 30 76 24 82 H 104 C 98 76 92 70 92 58 C 92 40 86 18 64 18 Z"/>', YELLOW) +
      cut('<circle cx="64" cy="90" r="8"/>', ORANGE, 3) +
      `<path d="M 50 32 Q 44 44 45 58" fill="none" stroke="#ffffff" stroke-opacity="0.75" stroke-width="4" stroke-linecap="round"/>` +
      `<g fill="none" stroke-linecap="round"><g stroke="${HALO}" stroke-width="11"><path d="M 16 40 Q 10 52 16 64"/><path d="M 112 40 Q 118 52 112 64"/></g>` +
      `<g stroke="${INK}" stroke-width="4"><path d="M 16 40 Q 10 52 16 64"/><path d="M 112 40 Q 118 52 112 64"/></g></g>` +
      label('DRYŃ!', 112, CYAN),
    6,
  ),

  kartkowka: svg(
    cut('<path d="M 26 14 H 86 L 102 30 V 106 H 26 Z"/>', PAPER) +
      `<path d="M 86 14 V 30 H 102" fill="#e7e2d2" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` +
      `<g stroke="${INK}" stroke-opacity="0.35" stroke-width="3" stroke-linecap="round">` +
      `<path d="M 36 44 H 90"/><path d="M 36 56 H 82"/><path d="M 36 68 H 88"/></g>` +
      cut('<path d="M 98 46 C 92 56 90 62 98 66 C 106 62 104 56 98 46 Z"/>', CYAN, 2.5) +
      label('KARTKÓWKA?!', 92, PINK, '#ffffff', 12, -8),
    -3,
  ),

  sciaga: svg(
    cut('<path d="M 20 40 L 40 30 L 60 40 L 80 30 L 100 40 L 108 92 L 88 102 L 68 92 L 48 102 L 28 92 Z"/>', PAPER) +
      `<g fill="none" stroke="${INK}" stroke-opacity="0.2" stroke-width="2"><path d="M 40 30 L 48 102"/><path d="M 60 40 L 68 92"/><path d="M 80 30 L 88 102"/></g>` +
      `<g stroke="${PURPLE}" stroke-width="2.2" stroke-linecap="round">` +
      `<path d="M 28 52 h 8 M 27 60 h 10 M 30 68 h 6"/><path d="M 48 52 h 9 M 50 60 h 8 M 49 68 h 10"/>` +
      `<path d="M 70 50 h 8 M 70 58 h 10 M 72 66 h 6"/><path d="M 90 50 h 9 M 91 58 h 8 M 92 66 h 9"/></g>` +
      label('ŚCIĄGA', 112, LIME),
    5,
  ),

  blisko: svg(
    cut('<circle cx="64" cy="56" r="40"/>', '#ffffff') +
      `<circle cx="64" cy="56" r="28" fill="${PINK}" stroke="${INK}" stroke-width="3"/>` +
      `<circle cx="64" cy="56" r="15" fill="#ffffff" stroke="${INK}" stroke-width="3"/>` +
      `<circle cx="64" cy="56" r="5" fill="${PINK}" stroke="${INK}" stroke-width="2.5"/>` +
      `<path d="M 72 44 L 92 20" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>` +
      cut('<path d="M 88 14 L 102 12 L 96 26 Z"/>', YELLOW, 2.5) +
      label('BLISKO!', 108, YELLOW),
    -6,
  ),

  pudlo: svg(
    cut('<path d="M 30 36 H 98 L 90 104 H 38 Z"/>', '#9aa3ad') +
      cut('<rect x="24" y="26" width="80" height="12" rx="3"/>', '#7d8791', 3) +
      `<g stroke="${INK}" stroke-opacity="0.45" stroke-width="3" stroke-linecap="round"><path d="M 48 48 L 52 94"/><path d="M 64 48 V 94"/><path d="M 80 48 L 76 94"/></g>` +
      cut('<path d="M 98 6 C 108 4 116 12 114 22 C 112 30 102 32 96 26 C 90 20 90 8 98 6 Z"/>', PAPER, 2.5) +
      label('PUDŁO', 72, ORANGE, INK, 18, 6),
    3,
  ),

  rewanz: svg(
    cut('<path d="M 64 22 A 34 34 0 0 1 98 56 L 108 56 L 92 76 L 76 56 L 86 56 A 22 22 0 0 0 64 34 Z"/>', CYAN) +
      cut('<path d="M 64 90 A 34 34 0 0 1 30 56 L 20 56 L 36 36 L 52 56 L 42 56 A 22 22 0 0 0 64 78 Z"/>', PINK) +
      label('REWANŻ?', 110, YELLOW),
    -4,
  ),

  luz: svg(
    cut('<path d="M 64 16 C 92 16 108 34 108 60 C 108 88 90 102 64 102 C 38 102 20 88 20 60 C 20 34 36 16 64 16 Z"/>', LIME) +
      cut('<path d="M 26 46 H 102 V 54 L 94 66 C 90 72 76 72 72 64 L 68 56 H 60 L 56 64 C 52 72 38 72 34 66 L 26 54 Z"/>', INK, 2.5) +
      `<path d="M 34 52 L 44 52 M 76 52 L 86 52" stroke="#ffffff" stroke-opacity="0.7" stroke-width="3" stroke-linecap="round"/>` +
      `<path d="M 50 84 Q 64 92 80 82" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>` +
      label('LUZ', 108, PURPLE, '#ffffff', 18),
    5,
  ),

  gdzie: svg(
    cut('<path d="M 18 28 L 46 18 L 82 28 L 110 18 V 92 L 82 102 L 46 92 L 18 102 Z"/>', '#e8f3e0') +
      `<path d="M 46 18 V 92 M 82 28 V 102" stroke="${INK}" stroke-opacity="0.25" stroke-width="2.5"/>` +
      `<path d="M 24 76 C 36 66 46 82 58 70 S 80 62 92 74" fill="none" stroke="${CYAN}" stroke-width="5" stroke-linecap="round"/>` +
      caption('?', 66, 66, 54, PINK, 8) +
      label('GDZIE?!', 112, YELLOW),
    -3,
  ),

  brawo: svg(
    cut('<path d="M 46 8 L 58 46 L 70 46 L 82 8 Z"/>', PINK, 3) +
      `<path d="M 56 8 L 64 34 L 72 8" fill="none" stroke="#ffffff" stroke-width="4"/>` +
      cut(burst(30, 24, 16).replace('<path d="', '<path transform="translate(0 10)" d="'), YELLOW) +
      `<circle cx="64" cy="70" r="15" fill="#ffe27a" stroke="${INK}" stroke-width="2.5"/>` +
      `<path d="M 64 60 L 67 67 L 74 67 L 68.5 71.5 L 70.5 78.5 L 64 74 L 57.5 78.5 L 59.5 71.5 L 54 67 L 61 67 Z" fill="${ORANGE}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>` +
      label('BRAWO!', 112, LIME),
    4,
  ),
}

// ── The roster ──────────────────────────────────────────────────────────────

type Entry = Omit<ChatSticker, 'id' | 'art' | 'file' | 'delivered' | 'shopName' | 'placeholder'> & {
  delivered?: boolean
}

const ENTRIES: Record<ChatStickerId, Entry> = {
  gg: {
    label: 'GG',
    keywords: ['gg', 'dobra gra', 'gratulacje', 'koniec'],
    brief: 'Big bubbly "GG" letters in gold-yellow bursting out of a hot-pink comic starburst, confetti flecks.',
  },
  szostka: {
    label: 'Szóstka',
    keywords: ['szóstka', '6', 'ocena', 'super', 'celujący'],
    brief: 'A notebook page corner with a huge red-pen "6+" written in teacher handwriting, circled, tiny sparkles.',
  },
  pala: {
    label: 'Pała',
    keywords: ['pała', '1', 'jedynka', 'ocena', 'porażka'],
    brief: 'A notebook page with a big red-pen "1" and a sad underline, the page slightly crumpled, a single sweat drop.',
  },
  dzwonek: {
    label: 'Dzwonek',
    keywords: ['dzwonek', 'przerwa', 'koniec lekcji', 'dryń'],
    brief: 'A brass school bell mid-ring with chunky motion lines either side, the clapper swung out.',
  },
  kartkowka: {
    label: 'Kartkówka',
    keywords: ['kartkówka', 'sprawdzian', 'stres', 'panika'],
    brief: 'A blank test sheet with a dog-eared corner and a big nervous sweat drop, as if the paper itself is panicking.',
  },
  sciaga: {
    label: 'Ściąga',
    keywords: ['ściąga', 'ściągać', 'podpowiedź', 'cicho'],
    brief: 'A tiny accordion-folded crib note covered in scribbled formulas, half pulled out of a sleeve cuff.',
  },
  blisko: {
    label: 'Blisko!',
    keywords: ['blisko', 'prawie', 'o włos', 'cel'],
    brief: 'A pink-and-white bullseye target with a map pin stuck a hair off centre.',
  },
  pudlo: {
    label: 'Pudło',
    keywords: ['pudło', 'pudło!', 'nie trafiłem', 'kosz'],
    brief: 'A grey classroom waste bin with a crumpled paper ball bouncing off its rim, missing.',
  },
  rewanz: {
    label: 'Rewanż?',
    keywords: ['rewanż', 'jeszcze raz', 'gramy', 'revenge'],
    brief: 'Two chunky circular arrows, cyan and hot pink, chasing each other round in a loop.',
  },
  luz: {
    label: 'Luz',
    keywords: ['luz', 'spoko', 'chill', 'okulary'],
    brief: 'A lime-green blob face wearing black sunglasses with a relaxed half smile.',
  },
  gdzie: {
    label: 'Gdzie to?!',
    keywords: ['gdzie', 'gdzie to', 'zgubiony', 'mapa', '?'],
    brief: 'A folded paper map of the school with a giant hot-pink question mark popping out of it.',
  },
  brawo: {
    label: 'Brawo!',
    keywords: ['brawo', 'gratulacje', 'medal', 'wygrana'],
    brief: 'A gold medal with a star on it, hanging from a hot-pink ribbon, with a little shine.',
  },
}

export const CHAT_STICKERS: readonly ChatSticker[] = CHAT_STICKER_IDS.map((id) => ({
  id,
  art: `sticker${id[0].toUpperCase()}${id.slice(1)}`,
  file: `/gg/stickers/sticker-${id}.png`,
  delivered: ENTRIES[id].delivered ?? false,
  shopName: `Naklejka: ${ENTRIES[id].label}`,
  label: ENTRIES[id].label,
  keywords: ENTRIES[id].keywords,
  brief: ENTRIES[id].brief,
  placeholder: ART[id],
}))

const BY_ID = new Map(CHAT_STICKERS.map((s) => [s.id, s]))

export function isChatStickerId(id: unknown): id is ChatStickerId {
  return typeof id === 'string' && BY_ID.has(id as ChatStickerId)
}

export function getChatSticker(id?: string | null): ChatSticker | null {
  if (!id || !isChatStickerId(id)) return null
  return BY_ID.get(id) ?? null
}

/** The image to draw for a sticker: the delivered PNG, or the placeholder SVG
 *  as a data URI (allowed by the CSP's `img-src data:`). */
export function chatStickerSrc(id: string): string | null {
  const s = getChatSticker(id)
  if (!s) return null
  if (s.delivered) return s.file
  return `data:image/svg+xml,${encodeURIComponent(s.placeholder)}`
}

/** The delivery list for the artist: one PNG per sticker, die-cut through
 *  scripts/diecut.mjs at the default 512 px width (docs/design/asset-prompts.md),
 *  saved to `public` + `file`, then registered in GG_ART under `art`. */
export const CODEX_STICKER_FILES: readonly { file: string; art: string; brief: string }[] =
  CHAT_STICKERS.map(({ file, art, brief }) => ({ file: `public${file}`, art, brief }))
