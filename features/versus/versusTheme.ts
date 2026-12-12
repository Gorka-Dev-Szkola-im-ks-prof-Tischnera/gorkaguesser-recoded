import { DEFAULT_START_HP } from '@/lib/versusTypes'

// ── Design tokens used inline ─────────────────────────────────────────────────

export const PINK = '#FF3D9A'
export const YELLOW = '#FFD02E'
export const LIME = '#8FD41F'
export const CYAN = '#22C9E0'
export const PURPLE = '#7B2FF2'
export const ORANGE = '#FF6B1A'

/** The die-cut card: hard edge, cream halo, hard offset shadow. */
export const CARD = 'border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),5px_6px_0_var(--gg-shadow)]'
/** Same, on the ink surfaces where the shadow has to be its own black. */
export const PLATE = 'border-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_rgb(0_0_0_/_0.45)]'
export const SKETCH = 'border-[3px] border-dashed border-[var(--gg-sketch)]'
/** Loud pink primary. */
export const SOLID_BTN = 'gg-press cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] font-display uppercase tracking-[1px] text-white shadow-[0_0_0_3px_var(--gg-halo),4px_6px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50'
export const GHOST_BTN = 'gg-press cursor-pointer border-[3px] border-dashed border-[var(--gg-sketch)] font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] transition-colors duration-150 hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]'
export const TAPE = 'inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)]'
export const PINK_TEXT_SHADOW = { textShadow: '1px 1px 0 var(--gg-pink-deep)' } as const

export const PLAYER_COLORS = [PINK, CYAN, YELLOW, LIME, PURPLE, ORANGE, '#B18FE0', '#9C0055']

// ── Helpers ───────────────────────────────────────────────────────────────────

export function scoreColor(score: number) {
  if (score >= 400) return LIME
  if (score >= 200) return YELLOW
  return PINK
}

/**
 * Colour for an HP figure, read as a share of what the match started with.
 * It used to compare against fixed 1000 / 500, which painted a full 1000 HP
 * bar orange once the default start dropped from 2000 to 1000.
 */
export function hpColor(hp: number, max: number = DEFAULT_START_HP) {
  const ratio = max > 0 ? hp / max : 0
  if (ratio > 0.5) return LIME
  if (ratio > 0.25) return ORANGE
  return PINK
}

/**
 * Polish count noun: 1 runda, 2 rundy, 5 rund, 22 rundy, 12 rund.
 * `one` for 1, `few` for 2-4 (not 12-14), `many` for the rest.
 */
export function plural(n: number, one: string, few: string, many: string) {
  if (n === 1) return one
  const lastTwo = n % 100
  const last = n % 10
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return few
  return many
}

export function formatTime(s: number) {
  const m = Math.floor(s / 60)
  const sec = s % 60
  return m > 0 ? `${m}:${sec.toString().padStart(2, '0')}` : `${sec}s`
}

/** Solid colour block when picked, dashed outline when not — the design's selector voice. */
export function pickClass(active: boolean, extra = '') {
  return active
    ? `cursor-pointer border-[3px] border-[var(--gg-edge)] shadow-[0_0_0_2px_var(--gg-halo),4px_4px_0_var(--gg-edge)] -rotate-[0.8deg] transition-transform duration-150 ${extra}`
    : `cursor-pointer border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] text-[var(--gg-ink)] transition-colors duration-150 hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)] ${extra}`
}
