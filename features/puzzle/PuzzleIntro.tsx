'use client'

import type { CSSProperties } from 'react'
import { Btn } from '@/components/redesign/ui'
import { useKeys } from '@/components/redesign/app/useKeys'
import { useLayout } from '@/components/redesign/useLayout'
import { PUZZLE_ASSEMBLED_BONUS, PUZZLE_MAX_GUESSES, PUZZLE_TILES } from '@/lib/puzzle'
import type { PuzzleDay } from './puzzleTypes'
import { PuzzleScores } from './PuzzleScores'

/** Before the clock runs: what the puzzle is, what it gives, and who has already played it. */
export function PuzzleIntro({ day, classPoints, busy, begin }: { day: PuzzleDay; classPoints: number; busy: boolean; begin: () => void }) {
  const { phone } = useLayout()
  useKeys({ ' ': begin })
  const facts = [
    [day.maxGuesses ?? PUZZLE_MAX_GUESSES, 'strzały na mapie'],
    [`+${Math.round(PUZZLE_ASSEMBLED_BONUS * 100)}%`, 'za ułożenie całości'],
    [classPoints, 'pkt dla klasy'],
  ]
  return (
    <div className="pzscroll">
      <div className="pzintro">
        <div className="rww">
          <div className="card2">
            <span className="rtape" style={{ '--rc': '#8fd41f', alignSelf: 'flex-start', margin: 0 } as CSSProperties}>Codzienne puzzle</span>
            <h2>Skąd jest to zdjęcie?</h2>
            <p>Zdjęcie ze szkoły pocięte na {PUZZLE_TILES} kawałków. Ułóż je, żeby zobaczyć, na co patrzysz, i wskaż to miejsce na mapie.</p>
            <div className="pzfacts">{facts.map(([value, name]) => <div key={name}><b>{value}</b><small>{name}</small></div>)}</div>
            <div className="cta">
              <Btn off={busy} onClick={begin}>Zaczynam{!phone && <span aria-hidden className="kc wp10-kc">SPACJA</span>}</Btn>
              <small>Czas leci od startu</small>
            </div>
            <small className="gnote">Mapa jest otwarta od pierwszej sekundy. Poznajesz korytarz po dwóch kawałkach? Strzelaj od razu.</small>
          </div>
        </div>
        <PuzzleScores friends={day.scoreboard ?? []} today={day.todayBoard ?? []} />
      </div>
    </div>
  )
}
