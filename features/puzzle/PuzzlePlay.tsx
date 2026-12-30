'use client'

import { useState } from 'react'
import { useLayout } from '@/components/redesign/useLayout'
import { sfx } from '@/lib/redesign/sfx'
import PuzzleClock from './PuzzleClock'
import { PuzzleMap } from './PuzzleMap'
import { ScatterBoard } from './ScatterBoard'
import type { PuzzleRun } from './puzzleTypes'
import type { PuzzleGame } from './usePuzzleDay'

/** The clock is running: the jigsaw and the plan, side by side on a computer, behind two tabs on a phone. Both stay mounted, so nothing gets lost between them. */
export function PuzzlePlay({ game, run }: { game: PuzzleGame; run: PuzzleRun }) {
  const { phone } = useLayout()
  const [tab, setTab] = useState<'board' | 'map'>('board')
  const { memory, left, over, busy } = game
  const shots = game.day?.maxGuesses ?? 0
  const tabs = [['board', `Układanka ${memory.placed.length}/${run.pieces.length}`], ['map', 'Mapa']] as const

  const turn = () => {
    setTab('board')
    game.reroll()
  }

  return (
    <>
      <div className="pzbar">
        <PuzzleClock startedAt={run.startedAt} serverNow={run.serverNow} stopped={over} />
        <span className="pzshots" role="img" aria-label={`Zostały strzały: ${left} z ${shots}`}>
          {Array.from({ length: shots }, (_, k) => <i key={k} className={k < left ? 'on' : ''} />)}
          <b>Strzały: {left}</b>
        </span>
        {run.rerollAvailable
          ? <button type="button" className="pzrr" aria-label="Obróć kamerę: inne ujęcie i kawałki od nowa. Raz na rundę, czas leci dalej." onClick={turn}><span aria-hidden>↻</span> Obróć kamerę</button>
          : run.rerollUsed && <button type="button" className="pzrr used" aria-disabled aria-label="Kamera już obrócona"><span aria-hidden>↻</span> Kamera obrócona</button>}
      </div>
      {phone && (
        <div className="seg two pztabs" role="group" aria-label="Układanka albo mapa">
          {tabs.map(([id, name]) => (
            <button
              key={id}
              type="button"
              className={tab === id ? 'on' : ''}
              aria-pressed={tab === id}
              onClick={() => {
                sfx.play(id === 'map' ? 'map' : 'tab')
                setTab(id)
              }}
            >{name}</button>
          ))}
        </div>
      )}
      <div className="pzcols">
        <section className={`pzcol ${phone && tab !== 'board' ? 'hid' : ''}`} aria-label="Układanka">
          <ScatterBoard key={run.atlasUrl} run={run} placed={memory.placed} phone={phone} done={over} onDrop={game.dropped} />
        </section>
        <section className={`pzcol ${phone && tab !== 'map' ? 'hid' : ''}`} aria-label="Mapa">
          <PuzzleMap shots={memory.shots} over={over} busy={busy} shoot={game.shoot} active={!phone || tab === 'map'} phone={phone} />
        </section>
      </div>
    </>
  )
}
