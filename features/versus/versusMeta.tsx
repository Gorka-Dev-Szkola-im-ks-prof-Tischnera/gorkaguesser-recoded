import { FLOOR_MAP_IMAGES } from '@/lib/constants'
import { ggArt, ggIcon, ggSvg } from '@/lib/ggAssets'
import { CYAN, LIME, PINK, PURPLE, YELLOW } from '@/features/versus/versusTheme'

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

export const MAP_THUMBNAIL_SRC = FLOOR_MAP_IMAGES['WF-1'][1] ?? '/maps/gg_floor_1.png'

// ── Game Mode Button ──────────────────────────────────────────────────────────

export const GAMEMODE_META = {
  standard: { label: 'Klasyk', icon: ggIcon('fun', 'target'), desc: 'Suma punktów', color: CYAN },
  health_loss: { label: 'Utrata HP', icon: ggArt('pixelHeart'), desc: 'Strać HP za błędy', color: YELLOW, gemBonus: 25 },
  best_score: { label: 'Najlepszy wynik', icon: ggIcon('fun', 'trophy'), desc: 'Eliminacja po rundzie', color: LIME, gemBonus: 20 },
} as const

export const RESTRICTION_META = {
  none:            { label: 'Brak',      desc: 'Pełna swoboda',       color: 'var(--gg-track)', ink: 'var(--gg-ink)', gemBonus: 0  },
  no_zoom:         { label: 'Bez zoomu', desc: 'Brak scrollowania',   color: CYAN,   ink: '#141118', gemBonus: 20 },
  no_move:         { label: 'Bez ruchu', desc: 'Brak obrotu kamery',  color: PURPLE, ink: '#ffffff', gemBonus: 25 },
  no_move_no_zoom: { label: 'Hardcore',  desc: 'Brak ruchu i zoomu',  color: PINK,   ink: '#ffffff', gemBonus: 50 },
} as const
