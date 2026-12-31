'use client'

import type { ReactNode } from 'react'
import { useCountUp } from '@/components/redesign/useCountUp'
import { WordArt } from '@/components/redesign/WordArt'
import type { RoundResult } from '../useGameStore'
import { points, toneOf } from './words'

/** What lies on the photo in a round. Each part stands in its own corner; the space between them belongs to the photo. */

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export function LeaveButton({ onClick }: { onClick: () => void }) {
  return <button type="button" className="hx" aria-label="Opuść grę" onClick={onClick}><span aria-hidden className="ic i-cross" /></button>
}

/** The round and how the ones before it went: a green, yellow or pink tile for each. */
export function RoundCount({ phone, round, total, rounds, again }: { phone: boolean; round: number; total: number; rounds: RoundResult[]; /** a round looked at once more after the game */ again?: boolean }) {
  const Name = again ? 'h2' : 'h1'
  return (
    <div className="hudr">
      <Name aria-label={`Runda ${round} z ${total}`}><WordArt text={`RUNDA ${round}/${total}`} cut enter="" max={phone ? 19 : 24} width={phone ? 190 : 260} className="sm" /></Name>
      <div aria-hidden className={`pips ${total > 5 ? 'wp2-many' : ''}`}>
        {Array.from({ length: total }, (_, k) => {
          const done = rounds.find((r) => r.roundNumber === k + 1)
          const here = k + 1 === round
          return <i key={k} className={`${done ? toneOf(done) : here ? 'now' : ''} ${again && here ? 'wp2-here' : ''}`} />
        })}
      </div>
    </div>
  )
}

export function Score({ total }: { total: number }) {
  const { shown } = useCountUp(total)
  return (
    <div className="stks wp2-score">
      <div className="huds" role="img" aria-label={`Wynik: ${points(total)}`}><b>{shown}</b><small>PKT</small></div>
    </div>
  )
}

export function Clock({ left, low }: { left: number; low: boolean }) {
  return <div className={`hudt stks ${low ? 'low' : ''}`} role="timer" aria-label={`Pozostały czas: ${mmss(left)}`}><b>{mmss(left)}</b></div>
}

/** "×1,5 X" while the photo is zoomed in: one tap goes back. */
export function PhotoZoom({ times, onReset }: { times: number; onReset: () => void }) {
  return <button type="button" className="pzoom" aria-label="Zakończ przybliżenie zdjęcia" onClick={onReset}><b>×{(Math.round(times * 10) / 10).toString().replace('.', ',')}</b><i aria-hidden>X</i></button>
}

export function MapButton({ phone, pinned, pressed, onOpen }: { phone: boolean; pinned: boolean; /** its key is down */ pressed: boolean; onOpen: () => void }) {
  return (
    <button type="button" className="mapbtn" aria-keyshortcuts="M" onClick={onOpen}>
      <span aria-hidden className="ic ic-pin" />
      <span className="stks wp2-mapl"><span className="tp">Mapa{pinned && <><span aria-hidden> ✓</span><span className="sr-only">, pinezka postawiona</span></>}</span></span>
      {!phone && <span aria-hidden className={`kc ${pressed ? 'dn' : ''}`}>M</span>}
    </button>
  )
}

/** A line of tape in the lower left corner. */
export function HudTape({ children }: { children: ReactNode }) {
  return <div className="stks wp2-tape"><span className="tp">{children}</span></div>
}

/** Where the photo was taken, with the answer. */
export function PlaceTape({ name }: { name: string }) {
  return <div className="stks wp2-tape wp2-place"><span className="tp"><span>{name}</span></span></div>
}
