/**
 * The dock layer contract — ids, geometry and the z-index ladder.
 *
 * Separate from `AppDocks.tsx` on purpose. `AppDocks` imports the docks it
 * renders, and those docks need these constants; keeping them in the component
 * file made `AppDocks → ChestCeremony → AppDocks` a cycle. It worked only
 * because the values happened to be read at render time, and would have broken
 * the moment someone used one at module scope. Values live here; nothing in
 * this file imports a component.
 *
 * ─── Z-INDEX LADDER (keep this in sync with reality) ────────────────────────
 *
 *   z-[260]  CEREMONY-OVER-MODAL — a ceremony opened from inside a dialog, so
 *            it has to clear z-250 too. The gift flow is the case: its modal
 *            is still mounted behind the parcel. Use
 *            GG_CEREMONY_OVER_MODAL_CLASS rather than another bare z-[260].
 *   z-[250]  page modals — GGModal, and the admin panorama viewer. Above
 *            everything here on purpose: a dialog must cover the docks.
 *   z-[60]   FLIGHT layer — reward pips flying into the HUD's coin, gem and
 *            level targets. Must clear the chrome (z-50) to land on them.
 *            pointer-events-none, aria-hidden: pure decoration that must
 *            never eat a click.
 *   z-50     GameHud (sticky top) and GameDock (fixed bottom), the game
 *            shell's chrome (components/shell). Several page-level overlays
 *            also sit at z-50.
 *   z-[45]   CEREMONY scrim — dims the page for a chest/level ceremony while
 *            leaving the chrome legible: inset below the HUD and above the
 *            dock.
 *   z-40     DOCKS — versus dock, mascot, boost edge glow. The container is
 *            pointer-events-none; each dock re-enables `pointer-events-auto`
 *            on its own box so the page underneath stays clickable.
 */

/** Stable ids, so a feature can portal into a layer if it needs to. */
export const GG_DOCK_LAYER_ID = 'gg-dock-layer'
export const GG_FLIGHT_LAYER_ID = 'gg-flight-layer'

/**
 * The ceremony scrim's geometry: between the game shell's HUD and its dock, at
 * every width (the dock shows on desktop too now). Both heights come from
 * components/shell/shell.css, include the safe-area insets, and drop to 0px
 * while a screen hides that piece of chrome.
 */
export const GG_CEREMONY_SCRIM_CLASS =
  'fixed inset-x-0 top-[var(--gg-hud-h)] bottom-[var(--gg-dock-h)] z-[45]'

/**
 * The other ceremony geometry: full-bleed and above page modals.
 *
 * A ceremony triggered from inside a GGModal (the gift flow) cannot use the
 * scrim above, because the dialog it was launched from is still mounted at
 * z-250 and would sit on top of it. Reach for this only in that case; the
 * page-level scrim keeps the app chrome legible and is the better default.
 */
export const GG_CEREMONY_OVER_MODAL_CLASS = 'fixed inset-0 z-[260]'

/** The ladder, for code that has to compute a z-index instead of writing one. */
export const GG_Z = {
  docks: 40,
  ceremony: 45,
  chrome: 50,
  flight: 60,
  modal: 250,
  ceremonyOverModal: 260,
} as const
