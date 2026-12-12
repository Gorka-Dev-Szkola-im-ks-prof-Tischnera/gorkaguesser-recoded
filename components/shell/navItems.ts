import { ggIcon, ggSvg } from '@/lib/ggAssets'

/**
 * Every route the shell links to, in one place: the five dock slots and the
 * "Więcej" sheet. If a page exists under app/(app) and is not here (or on the
 * /home menu), nobody can reach it without typing the URL, so a new page gets
 * a line in this file.
 *
 * Guests only ever see hrefs that proxy.ts lets them open (`guest`/`any`).
 */

export type NavAudience = 'any' | 'user' | 'guest' | 'staff' | 'admin'

export interface DockItem {
  key: string
  href: string
  label: string
  icon: string
  /** Path prefixes that light this slot up. */
  match: string[]
}

/* ── Dock ───────────────────────────────────────────────────────────────── */

/** Signed in: Dziś · Karnet · GRAJ · Sklep · Profil. GRAJ is the centre. */
export const DOCK_USER: DockItem[] = [
  { key: 'dzis', href: '/home', label: 'Dziś', icon: ggIcon('nature', 'sun'), match: ['/home'] },
  { key: 'karnet', href: '/level-rewards', label: 'Karnet', icon: ggIcon('nature', 'star'), match: ['/level-rewards', '/earn'] },
  { key: 'graj', href: '/game', label: 'Graj', icon: ggIcon('nature', 'map-pin'), match: ['/game', '/versus', '/queue', '/puzzle'] },
  { key: 'sklep', href: '/shop', label: 'Sklep', icon: ggIcon('object', 'shopping-cart'), match: ['/shop'] },
  { key: 'profil', href: '/profile', label: 'Profil', icon: ggIcon('emoji', 'smiley'), match: ['/profile', '/znajomi', '/klasy', '/referrals', '/search'] },
]

/** Guest: the same five slots, pointed only at routes a guest can open. */
export const DOCK_GUEST: DockItem[] = [
  { key: 'dzis', href: '/home', label: 'Menu', icon: ggIcon('nature', 'mountain'), match: ['/home'] },
  { key: 'ranking', href: '/leaderboard', label: 'Ranking', icon: ggIcon('fun', 'trophy'), match: ['/leaderboard'] },
  { key: 'graj', href: '/guest-game', label: 'Graj', icon: ggIcon('nature', 'map-pin'), match: ['/guest-game', '/game'] },
  { key: 'sklep', href: '/shop', label: 'Sklep', icon: ggIcon('object', 'shopping-cart'), match: ['/shop'] },
  { key: 'zaloguj', href: '/login', label: 'Zaloguj', icon: ggIcon('object', 'key'), match: ['/login'] },
]

/** Index of the centre slot in both lists. */
export const DOCK_PLAY_INDEX = 2

export function dockIndexFor(items: DockItem[], pathname: string): number {
  return items.findIndex((item) =>
    item.match.some((m) => pathname === m || pathname.startsWith(`${m}/`)),
  )
}

/**
 * View-transition type for a dock hop: tabs to the right slide in from the
 * right, tabs to the left from the left, GRAJ slams in. Read by the
 * <ViewTransition> in app/(app)/template.tsx (classes in shell.css).
 */
export function dockTransition(from: number, to: number): string[] {
  if (to === DOCK_PLAY_INDEX) return ['gg-play']
  if (from < 0 || from === to) return []
  return [to > from ? 'gg-forward' : 'gg-back']
}

/* ── "Więcej" sheet ─────────────────────────────────────────────────────── */

export interface MoreLink {
  href: string
  label: string
  icon: string
  audience: NavAudience
  /** Line-art SVG that needs the dark-scheme invert. */
  lineArt?: boolean
}

export interface MoreGroup {
  title: string
  links: MoreLink[]
}

export const MORE_GROUPS: MoreGroup[] = [
  {
    title: 'Graj',
    links: [
      { href: '/game', label: 'Solo', icon: ggIcon('nature', 'map-pin'), audience: 'user' },
      { href: '/guest-game', label: 'Graj jako gość', icon: ggIcon('nature', 'map-pin'), audience: 'guest' },
      { href: '/versus', label: 'Versus', icon: ggIcon('emoji', 'fist-bump'), audience: 'user' },
      { href: '/versus?quick=1', label: 'Szybki mecz', icon: ggIcon('nature', 'lightning'), audience: 'user' },
      { href: '/puzzle', label: 'Puzzle dnia', icon: ggIcon('fun', 'puzzle'), audience: 'user' },
      { href: '/lern-map', label: 'Eksploruj', icon: ggIcon('nature', 'compass'), audience: 'any' },
    ],
  },
  {
    title: 'Postępy',
    links: [
      { href: '/level-rewards', label: 'Karnet', icon: ggIcon('nature', 'star'), audience: 'user' },
      { href: '/leaderboard', label: 'Ranking', icon: ggIcon('fun', 'trophy'), audience: 'any' },
      { href: '/earn', label: 'Zdobywaj', icon: ggIcon('object', 'coin'), audience: 'user' },
      { href: '/klasy', label: 'Klasy', icon: ggIcon('object', 'backpack'), audience: 'user' },
      { href: '/shop', label: 'Sklep', icon: ggIcon('object', 'shopping-cart'), audience: 'any' },
      { href: '/profile', label: 'Mój profil', icon: ggIcon('emoji', 'smiley'), audience: 'user' },
    ],
  },
  {
    title: 'Ludzie',
    links: [
      { href: '/znajomi', label: 'Znajomi', icon: ggIcon('emoji', 'fist-bump'), audience: 'user' },
      { href: '/search', label: 'Szukaj graczy', icon: ggSvg('magnifying-glass'), audience: 'any', lineArt: true },
      { href: '/referrals', label: 'Zaproś znajomych', icon: ggIcon('emoji', 'peace-hand'), audience: 'user' },
      { href: '/submit-location', label: 'Dodaj lokację', icon: ggIcon('fun', 'flag'), audience: 'user' },
      { href: '/link/discord', label: 'Połącz Discord', icon: ggIcon('hexbtn', 'chat-a'), audience: 'user' },
      { href: '/contact', label: 'Kontakt', icon: ggIcon('ui', 'bubble-dots'), audience: 'any' },
    ],
  },
  {
    title: 'Ekipa',
    links: [
      { href: '/moderate', label: 'Moderacja', icon: ggIcon('ui', 'shield'), audience: 'staff' },
      { href: '/admin', label: 'Panel admina', icon: ggIcon('ui', 'gear'), audience: 'staff' },
      // Moderators may edit the plan and its walk links (proxy.ts MOD_PREFIX).
      { href: '/admin/lern-map', label: 'Edytor mapy', icon: ggIcon('nature', 'globe'), audience: 'staff' },
      { href: '/admin/puzzle', label: 'Puzzle (admin)', icon: ggIcon('fun', 'puzzle'), audience: 'admin' },
    ],
  },
  {
    title: 'Info',
    links: [
      { href: '/changelog', label: 'Nowości', icon: ggIcon('fun', 'rocket'), audience: 'any' },
      { href: '/regulamin', label: 'Regulamin', icon: ggIcon('object', 'book'), audience: 'any' },
      { href: '/privacy', label: 'Prywatność', icon: ggIcon('object', 'lock'), audience: 'any' },
      { href: '/cookies', label: 'Cookies', icon: ggIcon('fun', 'cake'), audience: 'any' },
      { href: '/dostepnosc', label: 'Dostępność', icon: ggIcon('ui', 'heart'), audience: 'any' },
    ],
  },
]

export interface Viewer {
  isAuthenticated: boolean
  isAdmin: boolean
  isModerator: boolean
}

export function canSee(audience: NavAudience, viewer: Viewer): boolean {
  switch (audience) {
    case 'any':
      return true
    case 'user':
      return viewer.isAuthenticated
    case 'guest':
      return !viewer.isAuthenticated
    case 'staff':
      return viewer.isAuthenticated && (viewer.isAdmin || viewer.isModerator)
    case 'admin':
      return viewer.isAuthenticated && viewer.isAdmin
  }
}
