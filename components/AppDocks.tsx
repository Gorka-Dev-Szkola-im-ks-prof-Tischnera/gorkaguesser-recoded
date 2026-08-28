'use client'

/**
 * AppDocks — the one place every fixed-position overlay in the (app) shell
 * lives: the mascot, the versus dock, the chest ceremony, the boost edge glow
 * and the reward-flight layer. Mounted once, right after <MobileNav/>, so those
 * features stop re-inventing their own stacking and start agreeing on it.
 *
 * ─── Z-INDEX LADDER (keep this in sync with reality) ────────────────────────
 *
 *   z-[250]  page modals — GGModal, and the admin panorama viewer. Above
 *            everything here on purpose: a dialog must cover the docks.
 *   z-[60]   FLIGHT layer — reward pips flying into the navbar currency pills.
 *            Must clear the navs (z-50) to land on them. pointer-events-none,
 *            aria-hidden: it is pure decoration and must never eat a click.
 *   z-50     Navbar (sticky) and MobileNav (fixed) — the app chrome. Several
 *            page-level overlays also sit at z-50 (shop / level-rewards
 *            dialogs, the versus fullscreen views).
 *   z-[45]   CEREMONY scrim — dims the page for a chest/level ceremony while
 *            leaving the chrome legible: inset below the navbar and above the
 *            mobile nav. Use GG_CEREMONY_SCRIM_CLASS so the geometry matches
 *            the real bar heights (navbar h-14, mobile nav ≈ main's pb-16).
 *   z-40     DOCKS — mascot, versus dock, boost edge glow. Container is
 *            pointer-events-none; each dock re-enables `pointer-events-auto`
 *            on its own box so the page underneath stays clickable.
 *
 * Note the one collision: the versus mobile map drawer is also z-40 and, being
 * a page child, is earlier in DOM order — so anything rendered here paints over
 * it. Docks that could overlap it should hide themselves on /versus routes.
 *
 * ─── THE TRAP: DO NOT GIVE THE NAVS A TRANSFORMED ANCESTOR ──────────────────
 *
 * Never put `transform`, `filter`, `backdrop-filter`, `will-change`,
 * `perspective`, `contain: layout|paint|strict` or `container-type` on this
 * component's ancestors — i.e. anywhere between <body> and the (app) layout.
 * Any of them makes that element the containing block for descendant
 * `position: fixed` boxes, which re-anchors the sticky Navbar and every fixed
 * overlay rendered from inside a page (GGModal, the admin panorama modal, the
 * versus map drawer) to that element instead of the viewport. The symptom is a
 * modal that scrolls with the page or a navbar that stops sticking, and it is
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
        <VersusDock />
        {/* After VersusDock: they share the bottom-right anchor, and Gorek hides
            himself on /versus so the two never actually collide. */}
        <GorekDock />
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

export { GG_DOCK_LAYER_ID, GG_FLIGHT_LAYER_ID, GG_CEREMONY_SCRIM_CLASS, GG_Z } from '@/components/appDocksLayers'
