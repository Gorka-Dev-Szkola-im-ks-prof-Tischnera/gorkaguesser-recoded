'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { Screen } from '@/components/redesign/Screen'
import { WordArt } from '@/components/redesign/WordArt'
import { useLayout } from '@/components/redesign/useLayout'
import type { WallTint } from '@/lib/redesign/wall'

/**
 * A screen where the way ends: no such page, an error, a ban, an address that waits to be confirmed, a finished step.
 * It says what happened in big letters, explains it in one paragraph and gives one way on (`children`).
 * It needs nothing around it, because app/not-found.tsx has no layout but the root one.
 */
export function DeadEnd({
  icon,
  spin,
  words,
  max,
  label,
  tape,
  text,
  plain,
  tint = 'solo',
  tones,
  arrive = false,
  children,
}: {
  icon: string
  /** turns the icon round and round */
  spin?: boolean
  /** one or two words, one under the other */
  words: string[]
  /** biggest letters, on a phone and on a computer */
  max?: [number, number]
  /** the heading as it is read out */
  label: string
  tape: string
  text: ReactNode
  /** serious: cut-out letters on a darker wall instead of bubble letters on rays */
  plain?: boolean
  tint?: WallTint
  tones?: string[]
  /** It took the place of something the player was just using, so the focus goes here and a screen reader reads what happened. */
  arrive?: boolean
  children?: ReactNode
}) {
  const { phone, scale } = useLayout()
  const main = useRef<HTMLElement>(null)
  useEffect(() => {
    if (arrive) main.current?.focus({ preventScroll: true })
  }, [arrive])
  const [small, large] = max ?? (words.length > 1 ? [62, 96] : [84, 132])
  return (
    <Screen cls="p-me" tint={tint} behind={<div aria-hidden className={`wp11-back ${plain ? 'plain' : ''}`} style={{ zoom: scale }}>{!plain && <div className="rays2" />}</div>}>
      <main ref={main} id="tresc" tabIndex={-1} className="syr wp11-syr">
        <div className={`sy ${plain ? 'plain' : ''}`}>
          <span aria-hidden className={`syic ${spin ? 'spin' : ''}`}><span className={`ic ${icon}`} /></span>
          <h1 aria-label={label} className="wp11-words">
            {words.map((word, k) => <WordArt key={word} text={word} cut={plain} max={phone ? small : large} width={phone ? 330 : 620} delay={k * 140} seed={k * 3} tones={tones} />)}
          </h1>
          <div className="stks wp11-tape"><span className="tp">{tape}</span></div>
          <p className="sytxt">{text}</p>
          {children}
        </div>
      </main>
    </Screen>
  )
}

/** The buttons under it: the first one yellow, the way on. */
export function Ways({ children }: { children: ReactNode }) {
  return <div className="endbtns wp11-over">{children}</div>
}
