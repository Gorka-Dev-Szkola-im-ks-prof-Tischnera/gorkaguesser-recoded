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
export const SOLID_BTN = 'cursor-pointer rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] font-display uppercase tracking-[1px] text-white shadow-[0_0_0_3px_var(--gg-halo),4px_6px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50'
export const GHOST_BTN = 'cursor-pointer border-[3px] border-dashed border-[var(--gg-sketch)] font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] transition-colors duration-150 hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]'
export const TAPE = 'inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)]'
export const PINK_TEXT_SHADOW = { textShadow: '1px 1px 0 var(--gg-pink-deep)' } as const

/** Square pink slider thumb with the hard black edge — the design's handle. */
export const SLIDER_CSS = `.slider-thumb::-webkit-slider-thumb{appearance:none;width:16px;height:20px;background:${PINK};cursor:pointer;border:3px solid #141118;box-shadow:2px 2px 0 rgba(0,0,0,.35);}.slider-thumb::-moz-range-thumb{width:16px;height:20px;border-radius:0;background:${PINK};cursor:pointer;border:3px solid #141118;}`

export const PLAYER_COLORS = [PINK, CYAN, YELLOW, LIME, PURPLE, ORANGE, '#B18FE0', '#9C0055']

// ── Helpers ───────────────────────────────────────────────────────────────────

export function scoreColor(score: number) {
  if (score >= 400) return LIME
  if (score >= 200) return YELLOW
  return PINK
}

export function hpColor(hp: number) {
  if (hp > 1000) return LIME
  if (hp > 500) return ORANGE
  return PINK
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
