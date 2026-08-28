/**
 * Route transition for the whole (app) segment.
 *
 * A `template.tsx` remounts on every navigation (unlike `layout.tsx`, which
 * persists), so the enter animation replays each time without any router
 * plumbing. That remount is exactly why the versus socket had to move out of
 * the page and into `features/versus/versusSocket` first — with the connection
 * still owned by a component, adding this would have torn down the player's
 * room on every single navigation.
 *
 * Enter-only and CSS-only on purpose: React 19.2.4 has no `ViewTransition`, and
 * driving `document.startViewTransition` needs the outgoing page, which means
 * patching the router — a maintenance trap on a custom Node server for a
 * cross-fade nobody asked for.
 *
 * `prefers-reduced-motion` is honoured globally by the reduce block in
 * globals.css, which collapses every animation to 0.01ms.
 */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="gg-page-in">{children}</div>
}
