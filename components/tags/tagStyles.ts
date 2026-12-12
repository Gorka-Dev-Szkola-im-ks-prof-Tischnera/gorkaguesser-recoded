/*
 * Title tags: the season's tag looks for TitleBadge, and the length rule.
 *
 * Plain data, no React and no CSS, so the shop, the admin panel, API routes
 * and tsx seeds can all import it. The look is components/tags/tags.css,
 * rendered by components/TitleBadge.tsx when ShopItem.titleEffect is one of
 * TAG_STYLE_IDS. The four older effects (glow, shiny, rainbow, particles)
 * stay in TitleBadge exactly as they were: players own them.
 *
 * Tags used to break rows when a title was long. A tag is one line, never
 * wraps, and shows at most TITLE_MAX_CHARS characters; anything longer is cut
 * with an ellipsis and the full title goes into the `title` attribute.
 */

/** The longest title a tag shows in full. */
export const TITLE_MAX_CHARS = 12

export const TAG_STYLE_IDS = [
  'tasma',
  'neon',
  'dvd',
  'fala',
  'naklejka',
  'pieczatka',
  'chrom',
  'glitch',
  'marker',
  'kreda',
  'pixel',
] as const

export type TagStyleId = (typeof TAG_STYLE_IDS)[number]

/** titleEffect values that predate the tags. TitleBadge renders them unchanged. */
export const LEGACY_TITLE_EFFECTS = ['glow', 'shiny', 'rainbow', 'particles'] as const

/** Every titleEffect TitleBadge knows, for admin pickers and seed checks. */
export const TITLE_EFFECTS = [...LEGACY_TITLE_EFFECTS, ...TAG_STYLE_IDS] as const
export type TitleEffect = (typeof TITLE_EFFECTS)[number]

export interface TagStyle {
  id: TagStyleId
  /** Polish label for the admin picker and the shop filter. */
  label: string
  /** One Polish line for the shop card. */
  blurb: string
  /** True when the tag moves (it still stands still under reduced motion). */
  animated: boolean
}

export const TAG_STYLES: readonly TagStyle[] = [
  { id: 'tasma', label: 'Taśma', blurb: 'Kawałek taśmy klejącej z podartymi brzegami.', animated: false },
  { id: 'neon', label: 'Neon', blurb: 'Świecąca rurka, która czasem mrugnie.', animated: true },
  { id: 'dvd', label: 'DVD', blurb: 'Logo z wygaszacza: zmienia kolor i łapie błysk.', animated: true },
  { id: 'fala', label: 'Fala', blurb: 'Litery kołyszą się jak fala.', animated: true },
  { id: 'naklejka', label: 'Naklejka', blurb: 'Wycinana naklejka z białym brzegiem.', animated: false },
  { id: 'pieczatka', label: 'Pieczątka', blurb: 'Przybita pieczątka z sekretariatu.', animated: false },
  { id: 'chrom', label: 'Chrom', blurb: 'Chrom z lat 2000 z gwiazdką błysku.', animated: true },
  { id: 'glitch', label: 'Glitch', blurb: 'Rozjechane kanały RGB i zakłócenia.', animated: true },
  { id: 'marker', label: 'Zakreślacz', blurb: 'Zakreślone na żółto, jak najważniejsze zdanie w notatce.', animated: true },
  { id: 'kreda', label: 'Kreda', blurb: 'Napisane kredą na szkolnej tablicy.', animated: true },
  { id: 'pixel', label: 'Piksel', blurb: 'Pikselowy napis z migającym kursorem.', animated: true },
]

const TAG_IDS = new Set<string>(TAG_STYLE_IDS)

/** True when a titleEffect is one of the tag looks (not a legacy effect). */
export function isTagStyle(effect?: string | null): effect is TagStyleId {
  return !!effect && TAG_IDS.has(effect)
}

/* Count what a reader sees as characters: "ż" is one, and so is an emoji
   built from several code points. */
const segmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter('pl', { granularity: 'grapheme' })
    : null

function graphemes(text: string): string[] {
  if (segmenter) return Array.from(segmenter.segment(text), (s) => s.segment)
  return Array.from(text)
}

/** The title's length in visible characters, after trimming. */
export function titleLength(name: string): number {
  return graphemes(name.trim()).length
}

export function isTitleTooLong(name: string, max = TITLE_MAX_CHARS): boolean {
  return titleLength(name) > max
}

/**
 * The text a tag shows: the trimmed title, or its first `max - 1` characters
 * and "…" when it is longer than `max`.
 */
export function clampTitle(name: string, max = TITLE_MAX_CHARS): string {
  const chars = graphemes(name.trim())
  if (chars.length <= max) return chars.join('')
  return `${chars.slice(0, Math.max(1, max - 1)).join('').trimEnd()}…`
}

/**
 * For the shop and admin forms: reject a title the tag would have to cut.
 * The error is Polish UI copy.
 */
export function validateTitleName(
  name: string,
  max = TITLE_MAX_CHARS,
): { ok: true; name: string } | { ok: false; error: string } {
  const trimmed = name.trim()
  const n = titleLength(trimmed)
  if (n === 0) return { ok: false, error: 'Tytuł nie może być pusty.' }
  if (n > max) return { ok: false, error: `Tytuł może mieć najwyżej ${max} znaków (ten ma ${n}).` }
  return { ok: true, name: trimmed }
}
