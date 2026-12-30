'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react'
import { AppIsland } from '@/components/redesign/app/AppIsland'
import { Over } from '@/components/redesign/app/Over'
import { useDialog } from '@/components/redesign/useDialog'
import { useLayout, type Layout } from '@/components/redesign/useLayout'
import { Wall } from '@/components/redesign/Wall'
import { WordArt } from '@/components/redesign/WordArt'

/** The big letters and the tape under them. */
export interface Head {
  words: string[]
  sub?: string
  /** a prize is bigger, the end is white */
  look?: 'prize' | 'end'
  /** another number tilts the letters another way */
  seed?: number
}

/**
 * Little height: an iPhone under Safari's bars, or with the notch and the home bar taken off, a tablet, a phone on its side. Everything moves
 * closer together, and on an upright screen the title goes into one line.
 */
export const isLow = ({ phone, height }: Pick<Layout, 'phone' | 'height'>) => height < (phone ? 820 : 740)

const TONES = { prize: ['c1', 'c0', 'c0', 'c1'], end: ['c3', 'c0', 'c2', 'c0'] }

/**
 * The full cover every loot screen is drawn on: its own wall, the island with the live purse, the lettering, and the buttons under or beside
 * the thing in the middle. A dialog: focus stays in it. Space and Enter work from anywhere on it, like a tap on the thing.
 */
export function LootFrame({
  label,
  phase,
  cls = '',
  head,
  said,
  scene,
  children,
  tray,
  over,
  onAct,
  onHold,
  onEscape,
  onLeave,
}: {
  label: string
  /** `ph-<phase>`, for the stylesheet */
  phase: string
  cls?: string
  head: Head
  /** read out by a screen reader each time it changes */
  said: string
  /** the thing itself, under the buttons: a canvas, a still picture, an avatar */
  scene: ReactNode
  /** the buttons. The one that gets the focus carries `data-focus` */
  children: ReactNode
  tray?: ReactNode
  /** paper over everything else on the screen */
  over?: ReactNode
  onAct?: () => void
  /** instead of onAct: for as long as the key is down */
  onHold?: (down: boolean) => void
  onEscape: () => void
  /** somebody went to another page: the island's links, the browser's Back */
  onLeave: () => void
}) {
  const layout = useLayout()
  const { phone, zoom, width, safe } = layout
  const low = isLow(layout)
  const tight = phone && low
  const dialog = useDialog(onEscape)
  const now = useRef({ onAct, onHold, onLeave })
  useEffect(() => {
    now.current = { onAct, onHold, onLeave }
  })

  useEffect(() => {
    let held = false
    const down = (e: KeyboardEvent) => {
      if ((e.key !== ' ' && e.key !== 'Enter') || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
      const at = e.target instanceof Element ? e.target : null
      // the sheet for guests or a page's own dialog may lie over this one: then the key is not ours
      if (!at || at.closest('button, a[href]') || (at !== document.body && !dialog.current?.contains(at))) return
      const { onAct: act, onHold: hold } = now.current
      if (!act && !hold) return
      e.preventDefault()
      if (e.repeat) return
      if (hold) {
        held = true
        hold(true)
      } else act?.()
    }
    const up = (e: KeyboardEvent) => {
      if (!held || (e.key !== ' ' && e.key !== 'Enter')) return
      held = false
      now.current.onHold?.(false)
    }
    document.addEventListener('keydown', down)
    document.addEventListener('keyup', up)
    return () => {
      document.removeEventListener('keydown', down)
      document.removeEventListener('keyup', up)
    }
  }, [dialog])

  // the button that had the focus is gone with the phase before: the next one gets it
  useEffect(() => {
    const box = dialog.current
    const at = document.activeElement
    if (box && (!at || at === document.body || at === box)) (box.querySelector<HTMLElement>('[data-focus]') ?? box).focus({ preventScroll: true })
  }, [phase, dialog])

  const path = usePathname()
  const came = useRef(path)
  useEffect(() => {
    if (path !== came.current) now.current.onLeave()
  }, [path])

  /** The logo on the play screen leads to the page that is already there: it still has to do something. */
  const link = (e: MouseEvent) => {
    const a = e.target instanceof Element ? e.target.closest('a') : null
    if (a?.pathname === path) onLeave()
  }

  const { words, sub, look, seed = 0 } = head
  const max = look === 'prize' ? (tight ? 64 : phone ? 84 : 104) : tight ? 54 : phone ? 66 : 86
  return (
    <Over layer="ceremony" solid cls={`stg p-shop p-live ${cls} ${low ? 'wp3-low' : ''}`}>
      <div aria-hidden className="wp3-wall" style={{ zoom: 1 / zoom }}><Wall tint="shop" phone={phone} /></div>
      <div ref={dialog} className="wp3-loot" role="dialog" aria-modal="true" aria-label={label}>
        {scene}
        <div className={`g3ui ph-${phase}`} style={{ inset: `${safe.top}px ${safe.right}px ${safe.bottom}px ${safe.left}px` }}>
          <div onClick={link}><AppIsland /></div>
          <div className="cerh">
            <h1 className="cerw" aria-label={words.join(' ')}>
              {(tight ? [words.join(' ')] : words).map((word, k) => (
                <WordArt key={`${word}${seed}${k}`} text={word} max={max} width={phone ? Math.min(width - 70, 440) : 400} delay={k * 160} seed={k * 3 + seed} enter={look ? 'in-b' : 'in-a'} tones={look && TONES[look]} />
              ))}
            </h1>
            {sub && <div className="stks wp3-sub"><span className="tp">{sub}</span></div>}
          </div>
          {/* nothing under the paper: a button that is uncovered while styles still change cannot take the focus */}
          <div className="cerctl">{!over && children}</div>
          {tray}
        </div>
        {over}
        <p role="status" className="sr-only">{said}</p>
      </div>
    </Over>
  )
}

/** The keycap on the main button of a computer. */
export function SpaceKey() {
  const { phone } = useLayout()
  return phone ? null : <span aria-hidden className="kc">Spacja</span>
}
