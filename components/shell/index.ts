/**
 * The game shell: HUD, dock, sheets and the hooks screens use to talk to them.
 *
 * Mounted once by app/(app)/layout.tsx. Pages do not render any of the chrome
 * themselves; they only ever need:
 *
 *   <HideShellChrome dock />     hide the dock (or `hud dock` for both) while a
 *                                game screen is mounted
 *   openShellSheet('settings')   open "Ustawienia" (or 'more' for "Więcej",
 *                                'online' for the online list, which
 *                                RealtimeProvider renders for signed-in tabs)
 *   useShellChrome()             { hud, dock }: is each one showing right now
 *   <LinkPending variant=... />  pending hint inside a <Link> (useLinkStatus)
 *
 * CSS variables for sizing a full-screen view (components/shell/shell.css):
 *   --gg-hud-h    HUD height incl. the top safe-area inset (0 when hidden)
 *   --gg-dock-h   dock height incl. the bottom safe-area inset (0 when hidden)
 *
 * Route-transition types a <Link transitionTypes> can set (template.tsx):
 *   'gg-forward', 'gg-back', 'gg-play'
 */
export { default as GameHud, type GameHudProps } from './GameHud'
export { default as GameDock } from './GameDock'
export { default as ShellOverlays } from './ShellOverlays'
export { default as ShellSheet } from './ShellSheet'
export { default as HideShellChrome } from './HideShellChrome'
export { default as LinkPending } from './LinkPending'
export {
  openShellSheet,
  closeShellSheet,
  useOpenShellSheet,
  hideShellChrome,
  useShellChrome,
  type ShellSheetId,
  type ShellChrome,
} from './shellStore'
export {
  DOCK_USER,
  DOCK_GUEST,
  DOCK_PLAY_INDEX,
  MORE_GROUPS,
  canSee,
  dockIndexFor,
  dockTransition,
  type DockItem,
  type MoreGroup,
  type MoreLink,
  type NavAudience,
  type Viewer,
} from './navItems'
