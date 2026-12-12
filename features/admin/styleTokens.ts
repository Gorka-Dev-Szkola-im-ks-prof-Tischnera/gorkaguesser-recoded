/* ── The admin voice ──────────────────────────────────────────────────────
   This screen is a working tool, so it leans on the flat/dense end of the
   design: hard edges and dashed row rules instead of the heavy halo card,
   status tape instead of pill badges, Palamecia on every figure, and tilt
   kept to a fraction of a degree so long tables stay readable.

   Shared design tokens for every admin/moderator tab split out of
   app/(app)/admin/page.tsx — kept in one place so the class strings aren't
   duplicated (and don't drift) across the per-tab files that use them.
   ─────────────────────────────────────────────────────────────────────── */

/** Mono micro-caption; `gg-meta` where the copy is already upper-case. */
export const META_LINE = 'font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-meta)]'

/** Table column head inside a `gg-panel-head` bar. */
export const TH = 'font-mono text-[11px] font-bold uppercase tracking-[1px] text-[#9587AE]'

/** A table row: dashed tape rule underneath, nothing else. */
export const ROW = 'flex items-center gap-3 border-b-2 border-dashed border-[var(--gg-rule)] px-4 py-2.5 last:border-b-0'

/** Status tape — hard colour block, black edge, offset shadow. */
export const TAPE =
  'inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)]'

/** Micro action button in a dense row. Pair with a background + ink class. */
export const MICRO_BTN =
  'inline-flex cursor-pointer items-center gap-1 border-2 border-[var(--gg-edge)] font-mono text-[11px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-x-px hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-40'

/** Dashed outline button — the design's IMPORT CSV / EKSPORT voice. */
export const SKETCH_BTN =
  'inline-flex cursor-pointer items-center gap-2 border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)] disabled:cursor-not-allowed disabled:opacity-50'

/** Loud primary. `tone` swaps the block colour; pink is the default voice. */
export const CTA_PINK =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-5 py-2.5 font-display text-[15px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60'
export const CTA_LIME =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] px-5 py-2.5 font-display text-[15px] uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60'
export const CTA_YELLOW =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-5 py-2.5 font-display text-[15px] uppercase tracking-[1px] text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60'

/** Dashed sketch field — inputs in the design are drawn, not moulded. */
export const FIELD_BASE =
  'w-full border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3.5 py-2.5 text-[var(--gg-ink)] outline-none placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]'
export const FIELD = `${FIELD_BASE} font-mono text-[13px]`

/** Native <select> dressed as a sketch field. */
export const SELECT =
  'w-full appearance-none border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3.5 py-2.5 font-mono text-[12px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] outline-none focus:border-solid focus:border-[var(--gg-pink)]'

/** Scrim + die-cut dialog shell shared by every modal on this screen. */
export const MODAL_SCRIM = 'fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[rgb(11_7_19_/_0.78)] p-4 pt-8'
export const MODAL_BOX =
  '-rotate-[0.4deg] rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] shadow-[0_0_0_3px_var(--gg-halo),10px_12px_0_rgb(0_0_0_/_0.55)]'

/** The rail button in the tab bar: dashed and quiet, then a hard yellow plate. */
export const ADMIN_TAB = [
  'h-auto flex-none cursor-pointer gap-2 rounded-none border-2 border-transparent px-3 py-2',
  'font-ui text-[13px] font-bold uppercase tracking-[0.5px]',
  'text-[#C2B2D8] dark:text-[#C2B2D8]',
  'transition-all duration-150 hover:text-[var(--gg-pink)] dark:hover:text-[var(--gg-pink)]',
  'data-active:-rotate-1',
  'data-active:border-[var(--gg-edge)] dark:data-active:border-[var(--gg-edge)]',
  'data-active:bg-[var(--gg-yellow)] dark:data-active:bg-[var(--gg-yellow)]',
  'data-active:text-[#141118] dark:data-active:text-[#141118]',
  'group-data-[variant=default]/tabs-list:data-active:shadow-[2px_3px_0_rgb(0_0_0_/_0.45)]',
].join(' ')
