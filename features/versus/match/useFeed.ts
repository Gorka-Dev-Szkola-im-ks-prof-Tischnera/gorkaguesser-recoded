'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { sfx } from '@/lib/redesign/sfx'
import { nameOf } from '../lobby/people'
import { clock, type Seat } from './seats'

/** How long one line stays under the clock. */
const LINE_MS = 5200
/** The clock of a round jumps by more than this only when somebody's shot cut it for the rest (the room's setting `guessStress`). */
const CUT_S = 3

interface FeedLine {
  id: number
  text: string
  /** a refusal: red, and read out at once */
  bad: boolean
}

/**
 * The one line under the clock: who has just shot, how much time that left, who used a power-up or lost the connection, what yours did. It finds the news by itself
 * from what changed since the last render; `say` is for everything the player did.
 */
export function useFeed({ round, seats, me, shot, left, stress, used, guessed }: {
  round: number
  seats: readonly Seat[]
  me: string
  /** null while the server does not tell who has guessed */
  shot: Map<string, boolean> | null
  left: number | null
  /** the first shot cuts the time of the others */
  stress: boolean
  used: ReadonlySet<string>
  guessed: boolean
}) {
  const [line, setLine] = useState<FeedLine | null>(null)
  const say = useCallback((text: string, bad = false) => setLine((was) => ({ id: (was?.id ?? 0) + 1, text, bad })), [])
  const names = (list: string[]) => seats.filter((p) => list.includes(p.username)).map(nameOf).join(', ')

  const done = shot ? [...shot].filter(([name, yes]) => yes && name !== me).map(([name]) => name) : []
  const powered = [...used].filter((name) => name !== me)
  const away = seats.filter((p) => p.disconnected && p.username !== me).map((p) => p.username)
  const [known, setKnown] = useState({ round, done, powered, away })
  const shots = done.filter((name) => !known.done.includes(name))
  const powers = powered.filter((name) => !known.powered.includes(name))
  const lost = away.filter((name) => !known.away.includes(name))
  if (known.round !== round) {
    setKnown({ round, done, powered, away })
    setLine(null)
  } else if (shots.length || powers.length || away.length !== known.away.length) {
    setKnown({ round, done, powered, away })
    if (lost.length) say(`${names(lost)}: brak połączenia`)
    else if (!guessed && shots.length) say(`${names(shots)} już po strzale`)
    else if (!guessed && powers.length) say(`${names(powers)} używa power-upa`)
  }

  const [count, here] = [done.length, seats.length - away.length]
  const heard = useRef({ round, count, here })
  useEffect(() => {
    const was = heard.current
    heard.current = { round, count, here }
    if (was.round !== round) return
    if (here < was.here) sfx.play('gone')
    else if (count > was.count) sfx.play('rival')
  }, [round, count, here])

  // Measured against this tab's own clock, so a tab that slept does not take the jump of its timer for somebody's shot.
  const last = names(done.slice(-1))
  const ticked = useRef<{ left: number | null; at: number }>({ left: null, at: 0 })
  useEffect(() => {
    const was = ticked.current
    const at = performance.now()
    ticked.current = { left, at }
    if (!stress || guessed || !left || was.left === null || was.left - left - (at - was.at) / 1000 < CUT_S) return
    const t = setTimeout(() => say(`${last ? `${last} już po strzale` : 'Ktoś już strzelił'} · zostało ${clock(left)}`), 0)
    return () => clearTimeout(t)
  }, [left, stress, guessed, last, say])

  useEffect(() => {
    if (!line) return
    const t = setTimeout(() => setLine(null), LINE_MS)
    return () => clearTimeout(t)
  }, [line])

  return { line, say }
}
