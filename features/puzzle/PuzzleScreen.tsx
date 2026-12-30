'use client'

import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useKeys } from '@/components/redesign/app/useKeys'
import { Screen } from '@/components/redesign/Screen'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { WordArt } from '@/components/redesign/WordArt'
import { PuzzleIntro } from './PuzzleIntro'
import { PuzzlePlay } from './PuzzlePlay'
import { PuzzleResult } from './PuzzleResult'
import { dayText } from './puzzleText'
import { usePuzzleDay } from './usePuzzleDay'

// three.js comes only when somebody wants to look around
const PuzzleSphere = dynamic(() => import('./PuzzleSphere'), { ssr: false })

/** "Puzzle dnia": before the start, the attempt itself, its result, or a day without a puzzle. What the server allows and counts is in usePuzzleDay. */
export function PuzzleScreen({ classPoints }: { classPoints: number }) {
  const router = useRouter()
  const { phone } = useLayout()
  const game = usePuzzleDay()
  const { phase, day, run, result } = game
  const [looking, setLooking] = useState(false)

  useKeys({ Escape: () => router.push('/home') }, phase !== 'play')

  // at midnight the next one is there, except for somebody still playing
  const next = useEffectEvent(() => game.reload())
  const nextAt = phase === 'intro' || phase === 'done' || phase === 'none' ? day?.nextAt : undefined
  useEffect(() => {
    if (!nextAt) return
    const timer = window.setTimeout(() => next(), Math.max(30_000, Date.parse(nextAt) - Date.now() + 2000))
    return () => window.clearTimeout(timer)
  }, [nextAt])

  return (
    <Screen cls="stg p-puzzle" tint="puzzle" overlay={looking && result?.reveal && <PuzzleSphere reveal={result.reveal} onClose={() => setLooking(false)} />}>
      <div className="pzr">
        <header className="pzh">
          <Link className="hx" href="/home" aria-label="Wróć do menu" style={{ position: 'relative' }}><span aria-hidden className="ic i-cross" /></Link>
          <h1 aria-label="Puzzle dnia" style={{ rotate: '-3deg' }}><WordArt text="PUZZLE DNIA" cut className="sm" max={phone ? 22 : 30} tilts={[0]} lifts={[0]} enter="" /></h1>
          {day && <span className="stks" style={{ marginLeft: 'auto', rotate: '2deg' }}><span className="tp" style={{ fontSize: phone ? 12 : 15, padding: '6px 11px 3px', whiteSpace: 'nowrap' }}>{dayText(day.date)}</span></span>}
        </header>
        <main id="tresc" tabIndex={-1} className="wp10-main">
          {phase === 'loading' && <p className="pzhint wp10-wait" role="status">Wczytuję puzzle</p>}
          {phase === 'error' && (
            <Nothing title="Puzzle się nie wczytały" text="Sprawdź internet i spróbuj jeszcze raz."><Btn tone="y" onClick={game.reload}>Jeszcze raz</Btn></Nothing>
          )}
          {phase === 'none' && (
            <Nothing title="Dziś bez puzzli" text="Dzisiejsza układanka jeszcze nie powstała. Zajrzyj za chwilę, a w międzyczasie zagraj rundę solo."><BtnLink tone="y" href="/home">Wróć do menu</BtnLink></Nothing>
          )}
          {phase === 'intro' && day && <PuzzleIntro day={day} classPoints={classPoints} busy={game.busy} begin={game.begin} />}
          {phase === 'play' && run && <PuzzlePlay game={game} run={run} />}
          {phase === 'done' && day && result && <PuzzleResult day={day} result={result} crate={game.crate} openCrate={game.openCrate} look={() => setLooking(true)} />}
        </main>
      </div>
    </Screen>
  )
}

function Nothing({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="pznone">
      <span aria-hidden className="ic ic-puzzle" style={{ width: 110, height: 110, opacity: 0.45, rotate: '-12deg' }} />
      <div className="stks" style={{ rotate: '-2deg' }}><h2 className="tp" style={{ fontSize: 20, padding: '9px 16px 5px' }}>{title}</h2></div>
      <p>{text}</p>
      {children}
    </div>
  )
}
