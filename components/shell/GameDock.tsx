'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import LinkPending from './LinkPending'
import {
  DOCK_GUEST,
  DOCK_PLAY_INDEX,
  DOCK_USER,
  dockIndexFor,
  dockTransition,
  type DockItem,
} from './navItems'
import { useShellChrome } from './shellStore'

/* eslint-disable @next/next/no-img-element -- fixed-size icon art from /public */

/**
 * The bottom dock: Dziś · Karnet · GRAJ · Sklep · Profil (guests: Menu ·
 * Ranking · GRAJ · Sklep · Zaloguj). GRAJ is the big die-cut button in the
 * middle, poking out over the bar.
 *
 * Fixed to the bottom on every screen size: full width on a phone, a centred
 * strip from `md` up. It pads itself by `safe-area-inset-bottom` (the root
 * viewport is `viewportFit: 'cover'`), so the home indicator never sits on a
 * label. Every slot is at least 44 px tall and its label is 11 px.
 *
 * It carries `view-transition-name: gg-dock` (shell.css), which holds it still
 * above the sliding page during a route transition.
 *
 * A screen hides it with `<HideShellChrome dock />`.
 */
export default function GameDock({
  isAuthenticated,
  dailyAvailable = false,
}: {
  isAuthenticated: boolean
  dailyAvailable?: boolean
}) {
  const pathname = usePathname() ?? '/'
  const { dock } = useShellChrome()
  const items = isAuthenticated ? DOCK_USER : DOCK_GUEST
  const activeIndex = dockIndexFor(items, pathname)

  return (
    <nav aria-label="Główna nawigacja" className="gg-dock" hidden={!dock}>
      <div className="gg-dock-bar">
        {items.map((item, i) =>
          i === DOCK_PLAY_INDEX ? (
            <PlaySlot key={item.key} item={item} active={i === activeIndex} types={dockTransition(activeIndex, i)} />
          ) : (
            <DockSlot
              key={item.key}
              item={item}
              active={i === activeIndex}
              types={dockTransition(activeIndex, i)}
              dot={item.key === 'karnet' && dailyAvailable}
            />
          ),
        )}
      </div>
    </nav>
  )
}

function DockSlot({
  item,
  active,
  types,
  dot,
}: {
  item: DockItem
  active: boolean
  types: string[]
  dot: boolean
}) {
  return (
    <Link
      href={item.href}
      transitionTypes={types}
      aria-current={active ? 'page' : undefined}
      className={cn('gg-dock-slot', active && 'is-active')}
    >
      <span className="gg-dock-icon">
        <img src={item.icon} alt="" aria-hidden draggable={false} />
        {dot && <span className="gg-dock-dot" aria-hidden />}
      </span>
      <span className="gg-dock-label">{item.label}</span>
      {dot && <span className="sr-only">(skrzynka dnia czeka)</span>}
      <LinkPending variant="dock" />
    </Link>
  )
}

function PlaySlot({ item, active, types }: { item: DockItem; active: boolean; types: string[] }) {
  return (
    <Link
      href={item.href}
      transitionTypes={types}
      aria-current={active ? 'page' : undefined}
      aria-label="Graj"
      className={cn('gg-dock-play', active && 'is-active')}
    >
      <span className="gg-dock-play-btn">
        <img src={item.icon} alt="" aria-hidden draggable={false} className="gg-dock-play-pin" />
        <span className="gg-dock-play-label">Graj</span>
      </span>
      <LinkPending variant="dock" className="gg-dock-play-pend" />
    </Link>
  )
}
