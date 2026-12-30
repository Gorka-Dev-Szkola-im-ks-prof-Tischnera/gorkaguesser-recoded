'use client'

import { useEffect, useRef } from 'react'
import { useReducedMotion } from '@/lib/reducedMotion'
import { borrowWall, type WallTint } from '@/lib/redesign/wall'

export type { WallTint } from '@/lib/redesign/wall'

/**
 * The wall behind every screen: a slow liquid under two fields of halftone dots (lib/redesign/wall.ts draws it).
 * Until it runs, or without WebGL, still halftone dots stand in on the parent's purple gradient. Colours change softly when `tint` does.
 */
export function HalftoneWall({ tint = 'solo' }: { tint?: WallTint }) {
  const ref = useRef<HTMLDivElement>(null)
  const loan = useRef<ReturnType<typeof borrowWall> | null>(null)
  const first = useRef(tint)
  const calm = useReducedMotion()

  useEffect(() => {
    if (!ref.current) return
    const mine = borrowWall(ref.current, first.current)
    loan.current = mine
    return () => {
      loan.current = null
      mine.giveBack()
    }
  }, [])

  useEffect(() => {
    first.current = tint
    loan.current?.tint(tint)
  }, [tint])

  useEffect(() => loan.current?.calmChanged(), [calm])

  return (
    <div ref={ref} aria-hidden className="wallh">
      <div className="w-ht" style={{ right: '-12%', top: '-14%', width: '70vmin', height: '70vmin', background: '#ff7ac0', opacity: 0.8 }} />
    </div>
  )
}
