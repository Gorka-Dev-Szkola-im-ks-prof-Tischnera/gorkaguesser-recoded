'use client'

import { useState, type ReactNode } from 'react'
import { Dock, type DockTab } from './Dock'
import type { WallTint } from './HalftoneWall'
import { GuestIsland, Island, type IslandUser } from './Island'
import { Screen } from './Screen'
import { Tape } from './ui'
import { useLayout } from './useLayout'
import { WordArt } from './WordArt'
import type { LayoutSide } from '@/lib/redesign/layoutGuess'

/** Colours of each part of the app: `.p-shop` and friends in pages.css set --acc and --pop. */
const LOOK = {
  shop: { cls: 'p-shop', tint: 'shop' },
  pass: { cls: 'p-pass', tint: 'pass' },
  rank: { cls: 'p-rank', tint: 'rank' },
  friends: { cls: 'p-friends', tint: 'friends' },
  me: { cls: 'p-me', tint: 'me' },
} as const satisfies Record<string, { cls: string; tint: WallTint }>
export type PageLook = keyof typeof LOOK

/** The paper has gone under the island: how far that is depends on the gap above it, which is smaller on a short phone. */
export const underIsland = (scroller: HTMLElement) => scroller.scrollTop > ((scroller.firstElementChild as HTMLElement | null)?.offsetHeight ?? 200) - 50

/**
 * The frame of a page: wall, island, dock, a big title with its icon and tape, and the torn paper the content lies on.
 * The paper scrolls inside the screen, never the document. Sheets, dialogs and toasts go into `overlay`, so they are zoomed with the page.
 * In the app use AppPage (components/redesign/app/AppPage.tsx): it is this with the player, the guest sheet and the keys filled in.
 */
export function GamePage({
  name,
  title,
  icon,
  tape,
  look,
  active,
  user,
  nick = 'Gość',
  onLogin,
  onLocked,
  bump,
  server,
  max,
  cls = '',
  hero,
  aside,
  children,
  overlay,
}: {
  /** read out by screen readers: "Sklep" */
  name: string
  /** drawn on the screen: "SKLEP" */
  title: string
  /** a class with a white icon: ic-cart, ic-trophy, i-gear... */
  icon: string
  tape: ReactNode
  look: PageLook
  active?: DockTab
  /** null for a guest */
  user: IslandUser | null
  nick?: string
  onLogin?: () => void
  onLocked?: (tab: DockTab) => void
  bump?: 'coins' | 'gems' | null
  server?: LayoutSide
  /** biggest title size on [phone, computer] */
  max?: [number, number]
  /** more classes on the root */
  cls?: string
  /** instead of the white icon next to the title: an avatar, a badge */
  hero?: ReactNode
  /** computer only: a second column on the paper, next to the one that scrolls */
  aside?: ReactNode
  children: ReactNode
  /** sheets, dialogs, toasts: anything that covers the page */
  overlay?: ReactNode
}) {
  const { phone, safe } = useLayout(server)
  const [scrolled, setScrolled] = useState(false)
  const L = LOOK[look]
  const island = user ? <Island user={user} phone={phone} bump={bump} /> : <GuestIsland nick={nick} phone={phone} onLogin={onLogin ?? (() => {})} />
  const dock = <Dock active={active} phone={phone} guest={!user} onLocked={onLocked} />
  const word = <WordArt text={title} max={max?.[phone ? 0 : 1] ?? (phone ? 74 : 98)} width={phone ? 262 : 560} delay={60} />
  const mark = hero ?? <span className={`ic ${icon}`} />

  return (
    <Screen cls={`${L.cls} ${cls}`} tint={L.tint} server={server} overlay={overlay}>
      {phone ? (
        <>
          <div className="gptop">
            <div aria-hidden className="hero hin-a" style={{ position: 'absolute', left: 18, top: 14, width: 80, height: 80 }}>{mark}</div>
            <h1 aria-label={name} style={{ position: 'absolute', left: 104, top: 12, rotate: '-5deg' }}>{word}</h1>
            <div style={{ position: 'absolute', left: 112, top: 84, rotate: '2deg' }}><Tape style={{ fontSize: 13, padding: '6px 12px 3px' }}>{tape}</Tape></div>
          </div>
          <main id="tresc" tabIndex={-1} className="scroller" style={{ top: -safe.top, bottom: -safe.bottom }} onScroll={(e) => setScrolled(underIsland(e.currentTarget))}>
            <div className="gpgap" />
            <div className="pane"><i className="pe" /><i className="pd" /><div className="pin" style={{ marginBottom: safe.bottom }}>{children}</div></div>
          </main>
          {scrolled && <div aria-hidden className="curtain" style={{ top: -safe.top, height: safe.top + 72 }} />}
          {island}
          {dock}
        </>
      ) : (
        <>
          {island}
          {dock}
          <div style={{ position: 'absolute', left: 'max(168px, calc(50% - 506px))', right: 'max(34px, calc(50% - 640px))', top: 98, bottom: 20 }}>
            <div aria-hidden className="hero hin-a" style={{ position: 'absolute', left: 10, top: -2, width: 88, height: 88, zIndex: 3 }}>{mark}</div>
            <div style={{ position: 'absolute', left: 112, top: -4, zIndex: 3, display: 'flex', alignItems: 'flex-start', gap: 14 }}>
              <h1 aria-label={name} style={{ rotate: '-4deg' }}>{word}</h1>
              <div style={{ marginTop: 38, rotate: '2deg' }}><Tape style={{ fontSize: 15, padding: '7px 14px 4px' }}>{tape}</Tape></div>
            </div>
            <div className="pane" style={{ position: 'absolute', left: 0, right: 0, top: 72, bottom: 0 }}>
              <i className="pe" /><i className="pd" />
              <div className="pin" style={{ position: 'absolute', inset: '44px 0 0 0', display: 'flex', gap: 4 }}>
                <main id="tresc" tabIndex={-1} className="dscroll" style={{ flex: 1, minWidth: 0, padding: '0 0 26px' }}>{children}</main>
                {aside}
              </div>
            </div>
          </div>
        </>
      )}
    </Screen>
  )
}
