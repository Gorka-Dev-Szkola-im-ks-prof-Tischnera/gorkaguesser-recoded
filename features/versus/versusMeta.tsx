import { floorPlanImageSrc } from '@/lib/floorPlanMeta'
import { ggArt, ggIcon, ggSvg } from '@/lib/ggAssets'
import { MODE_ORDER, MODE_RULES } from '@/lib/versusModes'
import { isGamemode, type Gamemode } from '@/lib/versusTypes'
import { CYAN, LIME, ORANGE, PINK, PURPLE, YELLOW } from '@/features/versus/versusTheme'

/* eslint-disable @next/next/no-img-element -- the design's flat icon art is
   served straight from /public at fixed sizes; the optimiser would add a
   request per glyph for no benefit. Matches components/gg. */

/** Design icon art standing in for the old lucide modifier glyphs. */
export const MODIFIER_ICON_SRC: Record<string, string> = {
  Grid2x2:        ggIcon('fun', 'puzzle'),
  Contrast:       ggIcon('nature', 'moon'),
  CloudFog:       ggIcon('nature', 'cloud'),
  Crop:           ggIcon('object', 'scissors'),
  ZoomIn:         ggSvg('magnifying-glass'),
  FlipHorizontal: ggIcon('ui', 'refresh'),
  SunMoon:        ggIcon('nature', 'sun'),
  Crosshair:      ggArt('crosshair'),
}

export function ModIcon({ icon, size = 14, ink = false }: { icon?: string; size?: number; ink?: boolean }) {
  const src = icon ? MODIFIER_ICON_SRC[icon] : undefined
  if (!src) return null
  return (
    <img
      src={src}
      alt=""
      aria-hidden
      draggable={false}
      width={size}
      height={size}
      className={ink ? 'gg-inkart inline-block flex-none object-contain' : 'inline-block flex-none object-contain'}
      style={{ width: size, height: size }}
    />
  )
}

/** The map button's faint backdrop: the same plan the map opens on. */
export const MAP_THUMBNAIL_SRC = floorPlanImageSrc('WF-1', 1) ?? '/maps/gg_floor_1.png'

// ── Game Mode Button ──────────────────────────────────────────────────────────

/**
 * Each mode's face: name, icon, colour. The rules themselves (the one-line
 * rule, seats, settings, gem bonus) come from MODE_RULES in lib/versusModes.ts,
 * which the server reads too, so a card can never promise a rule the server
 * does not play.
 *
 * `ink` is the text colour on the mode's colour block.
 */
const MODE_LOOK: Record<Gamemode, { icon: string; color: string; ink: string }> = {
  standard:     { icon: ggIcon('fun', 'target'),       color: CYAN,      ink: '#141118' },
  health_loss:  { icon: ggArt('pixelHeart'),           color: YELLOW,    ink: '#141118' },
  best_score:   { icon: ggIcon('fun', 'trophy'),       color: LIME,      ink: '#141118' },
  duel:         { icon: ggArt('vs'),                   color: ORANGE,    ink: '#141118' },
  blitz:        { icon: ggIcon('nature', 'lightning'), color: PINK,      ink: '#ffffff' },
  class_teams:  { icon: ggIcon('fun', 'flag'),         color: '#B18FE0', ink: '#141118' },
  coop:         { icon: ggIcon('emoji', 'fist-bump'),  color: '#9C0055', ink: '#ffffff' },
  sudden_death: { icon: ggIcon('emoji', 'skull'),      color: PURPLE,    ink: '#ffffff' },
}

export interface GamemodeMeta {
  label: string
  icon: string
  /** Two or three words under the name on a card. */
  desc: string
  /** The whole rule in one Polish line. */
  rule: string
  color: string
  ink: string
  /** Extra gems in percent, when the mode pays any. */
  gemBonus?: number
  /** The bonus goes to the winners only. */
  gemBonusWinnersOnly?: boolean
}

export const GAMEMODE_META = Object.fromEntries(
  MODE_ORDER.map((key) => {
    const rules = MODE_RULES[key]
    const meta: GamemodeMeta = {
      label: rules.label,
      desc: rules.short,
      rule: rules.rule,
      ...MODE_LOOK[key],
      ...(rules.gemBonus > 0 ? { gemBonus: rules.gemBonus, gemBonusWinnersOnly: rules.gemBonusWinnersOnly } : {}),
    }
    return [key, meta]
  }),
) as Record<Gamemode, GamemodeMeta>

/** One line per mode, shown under the mode picker: what a round does to you. */
export const GAMEMODE_EXPLAIN = Object.fromEntries(MODE_ORDER.map((key) => [key, MODE_RULES[key].rule])) as Record<Gamemode, string>

/** The meta for any wire value; unknown modes read as Klasyk. */
export function gamemodeMeta(gamemode: unknown): GamemodeMeta {
  return isGamemode(gamemode) ? GAMEMODE_META[gamemode] : GAMEMODE_META.standard
}

/** The mode's icon on its colour, as the cards and the lobby header draw it. */
export function ModeBadge({ gamemode, size = 28 }: { gamemode: unknown; size?: number }) {
  const meta = gamemodeMeta(gamemode)
  const icon = Math.round(size * 0.66)
  return (
    <span
      aria-hidden
      className="inline-flex flex-none items-center justify-center border-2 border-[var(--gg-edge)] shadow-[2px_2px_0_var(--gg-shadow)]"
      style={{ width: size, height: size, background: meta.color }}
    >
      <img src={meta.icon} alt="" draggable={false} width={icon} height={icon} className="object-contain" style={{ width: icon, height: icon }} />
    </span>
  )
}

export const RESTRICTION_META = {
  none:            { label: 'Brak',      desc: 'Pełna swoboda',       color: 'var(--gg-track)', ink: 'var(--gg-ink)', gemBonus: 0  },
  no_zoom:         { label: 'Bez zoomu', desc: 'Brak scrollowania',   color: CYAN,   ink: '#141118', gemBonus: 20 },
  no_move:         { label: 'Bez ruchu', desc: 'Brak obrotu kamery',  color: PURPLE, ink: '#ffffff', gemBonus: 25 },
  no_move_no_zoom: { label: 'Hardcore',  desc: 'Brak ruchu i zoomu',  color: PINK,   ink: '#ffffff', gemBonus: 50 },
} as const
