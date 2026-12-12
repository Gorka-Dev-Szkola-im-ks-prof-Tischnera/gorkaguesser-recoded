/// <reference types="react/canary" />
import { ViewTransition } from 'react'

/**
 * Route transitions for the whole (app) segment.
 *
 * A `template.tsx` remounts on every navigation between segments (unlike
 * `layout.tsx`, which persists), so wrapping it in a `<ViewTransition>` gives
 * every hop an exit for the old screen and an enter for the new one. The App
 * Router in Next 16 runs on React canary, which has `ViewTransition`; no
 * config flag is needed (`experimental.viewTransition` is gone since 16.3).
 * The `react/canary` reference above is only for the types: @types/react
 * keeps `ViewTransition` in its canary entry point.
 *
 * The animation is picked by the navigation's transition type, which the
 * shell's links set (components/shell/navItems.ts `dockTransition`):
 *   gg-forward  a dock tab to the right: the screen slides in from the right
 *   gg-back     a dock tab to the left:  the mirror image
 *   gg-play     GRAJ and the menu's mode tiles: the menu sinks, the mode slams in
 *   (untagged)  anything else: a short fade and rise
 * The class names live in components/shell/shell.css. `update` stays `none`
 * so a search-param change or a nested hop inside one segment does not wipe
 * the screen.
 *
 * The HUD and the dock carry their own `view-transition-name`s and are pinned
 * above the page, so the screen slides under the chrome.
 *
 * Reduced motion: the `::view-transition-*` pseudo-elements are switched off
 * in shell.css under both `prefers-reduced-motion` and the in-app "Mniej
 * ruchu" switch, so the swap is instant.
 *
 * The versus socket lives in features/versus/versusSocket for this reason:
 * owned by a page component, the remount would drop the player's room on
 * every navigation.
 */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition
      enter={{
        'gg-forward': 'gg-vt-in-right',
        'gg-back': 'gg-vt-in-left',
        'gg-play': 'gg-vt-in-slam',
        default: 'gg-vt-in-rise',
      }}
      exit={{
        'gg-forward': 'gg-vt-out-left',
        'gg-back': 'gg-vt-out-right',
        'gg-play': 'gg-vt-out-sink',
        default: 'gg-vt-out-fade',
      }}
      update="none"
      default="none"
    >
      <div>{children}</div>
    </ViewTransition>
  )
}
