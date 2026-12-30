'use client'

import { useRef } from 'react'
import { useDialog } from '@/components/redesign/useDialog'
import { sfx } from '@/lib/redesign/sfx'
import { ClassLook } from './ClassLook'
import type { ClassRow } from './types'
import { useClass, type Classes } from './useClasses'

/** How far a finger goes before it counts as a swipe. */
const SWIPE = 45

/** The look into a class over /klasy. Arrows, swipes and the two buttons go through all of them in the order of the ranking. */
export function Peek({ row, classes, onTurn, onClose, onJoined }: { row: ClassRow; classes: Classes; onTurn: (to: ClassRow) => void; onClose: () => void; onJoined: () => Promise<void> }) {
  const ref = useDialog(onClose)
  const from = useRef<number | null>(null)
  const { detail, failed } = useClass(row.slug)
  const { clans } = classes
  const at = clans.indexOf(row)
  const [before, after] = [clans.at(at - 1) ?? row, clans[(at + 1) % clans.length]]
  const turn = (to: ClassRow) => {
    if (to === row) return
    sfx.play('tab')
    onTurn(to)
  }
  return (
    <>
      <div className="shade" onClick={onClose} style={{ zIndex: 60 }} />
      <div
        ref={ref} className="kpv" role="dialog" aria-modal="true" aria-label={`Podgląd klasy ${row.name}`}
        onKeyDown={(e) => {
          const to = { ArrowLeft: before, ArrowRight: after }[e.key]
          if (!to) return
          e.preventDefault()
          turn(to)
        }}
        onPointerDown={(e) => { from.current = e.target instanceof Element && e.target.closest('.kpvh') ? e.clientX : null }}
        onPointerUp={(e) => {
          const way = from.current === null ? 0 : e.clientX - from.current
          from.current = null
          if (Math.abs(way) > SWIPE) turn(way < 0 ? after : before)
        }}
      >
        <ClassLook
          row={row} detail={detail} failed={failed} classes={classes} onBack={onClose} onJoined={onJoined}
          nav={(
            <div className="kpvn">
              {clans.length > 1 && <><button type="button" aria-label={`Poprzednia klasa: ${before.name}`} data-sfx="none" onClick={() => turn(before)}>‹</button><button type="button" aria-label={`Następna klasa: ${after.name}`} data-sfx="none" onClick={() => turn(after)}>›</button></>}
              <button type="button" aria-label="Zamknij podgląd" onClick={onClose}>X</button>
            </div>
          )}
        />
        <span className="sr-only" role="status">Klasa {row.name}, miejsce {row.rank}</span>
      </div>
    </>
  )
}
