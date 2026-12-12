'use client'

/**
 * AppDocks — the one place every fixed-position overlay in the (app) shell
 * lives: the mascot, the versus dock, the chest ceremony, the boost edge glow
 * and the reward-flight layer. Mounted once, right after <GameDock/>, so those
 * features stop re-inventing their own stacking and start agreeing on it.
 *
 * ─── Z-INDEX LADDER (keep this in sync with reality) ────────────────────────
 *
 *   z-[260]  CEREMONY-OVER-MODAL — a ceremony opened from inside a dialog, so
 *            it has to clear z-250 too (the gift flow's modal is still mounted
 *            behind the parcel). GG_CEREMONY_OVER_MODAL_CLASS.
 *   z-[250]  page modals — GGModal, and the admin panorama viewer. Above
 *            everything here on purpose: a dialog must cover the docks.
 *   z-[60]   FLIGHT layer: reward pips flying into the HUD currency pills.
 *            Must clear the chrome (z-50) to land on them. pointer-events-none,
 *            aria-hidden: it is pure decoration and must never eat a click.
 *   z-50     GameHud (sticky) and GameDock (fixed): the app chrome. Several
 *            page-level overlays also sit at z-50 (shop / level-rewards
 *            dialogs, the versus fullscreen views).
 *   z-[45]   CEREMONY scrim — dims the page for a chest/level ceremony while
 *            leaving the chrome legible: inset below the HUD and above the
 *            dock. Use GG_CEREMONY_SCRIM_CLASS. Its geometry (in
 *            components/appDocksLayers.ts) still has the old bar heights; the
 *            real ones are the CSS variables --gg-hud-h and --gg-dock-h from
 *            components/shell/shell.css, which also include the safe-area
 *            insets and drop to 0 when a screen hides the HUD or dock.
 *   z-40     DOCKS — mascot, versus dock, boost edge glow. Container is
 *            pointer-events-none; each dock re-enables `pointer-events-auto`
 *            on its own box so the page underneath stays clickable.
 *
 * Note the one collision: the versus mobile map drawer is also z-40 and, being
 * a page child, is earlier in DOM order — so anything rendered here paints over
 * it. Docks that could overlap it should hide themselves on /versus routes.
 *
 * ─── THE TRAP: DO NOT GIVE THE CHROME A TRANSFORMED ANCESTOR ────────────────
 *
 * Never put `transform`, `filter`, `backdrop-filter`, `will-change`,
 * `perspective`, `contain: layout|paint|strict` or `container-type` on this
 * component's ancestors — i.e. anywhere between <body> and the (app) layout.
 * Any of them makes that element the containing block for descendant
 * `position: fixed` boxes, which re-anchors the GameDock and every fixed
 * overlay rendered from inside a page (GGModal, the admin panorama modal, the
 * versus map drawer) to that element instead of the viewport. The symptom is a
 * modal that scrolls with the page or a dock that drifts off the bottom edge, and it is
 * miserable to trace back. The same applies to the layers below: they are the
 * ancestors of every future dock, so animate the dock's own children instead —
 * never these wrappers.
 *
 * Currently filled by: VersusDock and the chest ceremony. The mascot and the
 * boost edge glow land later.
 */

import VersusDock from '@/components/versus/VersusDock'
import BoostEdgeGlow from '@/components/boost/BoostEdgeGlow'
import GorekDock from '@/components/mascot/GorekDock'
import { GG_DOCK_LAYER_ID, GG_FLIGHT_LAYER_ID } from '@/components/appDocksLayers'
import ChestCeremony from '@/features/chests/ChestCeremony'

export default function AppDocks() {
  return (
    <>
      {/* Docks: bottom-anchored companions live here. The container is inert;
          each dock re-enables pointer events on its own box. */}
      <div id={GG_DOCK_LAYER_ID} className="pointer-events-none fixed inset-0 z-40">
        {/* First: it is a full-viewport rim, so everything else must paint over it. */}
        <BoostEdgeGlow />

        {/* The bottom-right stack.
            Each dock used to pin ITSELF to `fixed bottom-20 right-3`, so with
            both on screen Gorek sat directly on top of the versus dock and made
            its "Wyjdź" button unclickable. They are laid out here instead, so
            they can never overlap whatever height either one grows to.
            Gorek is first, i.e. higher up: the versus dock is the actionable
            one and belongs closest to the thumb. At rest Gorek is a peek tab
            that reaches out of this stack to the screen edge with negative
            margins (.gg-gorek-dock[data-peek] in shell.css), so he still
            stacks above the versus dock.
            `gg-dock-stack` (components/shell/shell.css) sets the bottom offset
            from `--gg-dock-h`, so the stack rides just above the GameDock at
            every width and drops to the edge when a screen hides the dock. */}
        <div className="gg-dock-stack absolute right-3 flex max-h-[calc(100dvh_-_var(--gg-hud-h)_-_var(--gg-dock-h)_-_2rem)] flex-col items-end justify-end gap-2 lg:right-4">
          <GorekDock />
          <VersusDock />
        </div>
      </div>

      {/* Ceremony: the chest reveal. Its own scrim uses
          GG_CEREMONY_SCRIM_CLASS so it dims the page but leaves the chrome —
          and the currency pills the loot flies into — legible. */}
      <ChestCeremony />

      {/* Flight: decorative reward pips only — never interactive. */}
      <div
        id={GG_FLIGHT_LAYER_ID}
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[60]"
      />
    </>
  )
}

export {
  GG_DOCK_LAYER_ID,
  GG_FLIGHT_LAYER_ID,
  GG_CEREMONY_SCRIM_CLASS,
  GG_CEREMONY_OVER_MODAL_CLASS,
  GG_Z,
} from '@/components/appDocksLayers'
