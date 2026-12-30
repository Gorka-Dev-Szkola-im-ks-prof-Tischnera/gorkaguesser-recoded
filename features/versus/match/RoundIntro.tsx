'use client'

import { useEffect, useState } from 'react'
import { WordArt } from '@/components/redesign/WordArt'
import { RoundCover } from '@/features/game/screen/RoundCover'
import { useReducedMotion } from '@/lib/reducedMotion'
import { sfx } from '@/lib/redesign/sfx'

/** The cover never stands longer than this, whatever the photo does. */
const CEILING_MS = 1800
const START_MS = 620

/**
 * "RUNDA 3" while the photo loads, then START! for a blink. It lies over the round but takes no clicks: the clock on the server is running
 * already, so nobody may lose a second to a decoration. Give it the round as its key.
 */
export function RoundIntro({ round, note, chips, ready, minMs }: {
  round: number
  /** "z 10", "do ostatniego HP" */
  note: string
  /** the mode, the handicaps */
  chips: string[]
  /** the photo is on the screen */
  ready: boolean
  minMs: number
}) {
  const calm = useReducedMotion()
  const [rested, setRested] = useState(false)
  const [late, setLate] = useState(false)
  const [gone, setGone] = useState(false)
  useEffect(() => {
    const min = setTimeout(() => setRested(true), minMs)
    const max = setTimeout(() => setLate(true), CEILING_MS)
    return () => {
      clearTimeout(min)
      clearTimeout(max)
    }
  }, [minMs])

  const go = late || (rested && ready)
  useEffect(() => {
    if (!go) return
    sfx.play('go')
    const t = setTimeout(() => setGone(true), calm ? 0 : START_MS)
    return () => clearTimeout(t)
  }, [go, calm])

  if (gone) return null
  return (
    <>
      <RoundCover round={round} note={note} chips={chips} gone={go} />
      {go && <div aria-hidden className="wp8-start"><WordArt text="START!" max={96} tones={['c3', 'c0', 'c2', 'c0', 'c3', 'c2']} step={25} /></div>}
    </>
  )
}
