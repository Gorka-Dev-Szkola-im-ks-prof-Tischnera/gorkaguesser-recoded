'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { usePlayer } from '@/components/redesign/app/player'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { WordArt } from '@/components/redesign/WordArt'
import { burstFromElement } from '@/features/rewards/burstAt'
import { PUZZLE_ASSEMBLED_BONUS, PUZZLE_MAX_GUESSES } from '@/lib/puzzle'
import { MAX_ROUND_SCORE } from '@/lib/constants'
import { PuzzleReveal } from './PuzzleReveal'
import { PuzzleScores } from './PuzzleScores'
import { clockText, waitText } from './puzzleText'
import type { PuzzleDay, PuzzleResult as Result } from './puzzleTypes'

/** The attempt is over: what it brought, what the photo really was, and how everybody else did. */
export function PuzzleResult({ day, result, crate, openCrate, look }: { day: PuzzleDay; result: Result; crate: boolean; openCrate: () => void; look: () => void }) {
  const { phone } = useLayout()
  const clan = usePlayer()?.clan
  const word = useRef<HTMLHeadingElement>(null)
  const ways = useRef<HTMLDivElement>(null)
  const party = result.fresh && result.solved
  const size = phone ? 340 : 480

  useEffect(() => {
    if (!party) return
    const timer = window.setTimeout(() => {
      if (word.current) burstFromElement(word.current, { count: 14 })
    }, 260)
    return () => window.clearTimeout(timer)
  }, [party])

  // the crate has been opened and its button is gone: the keyboard goes on from the next one
  useEffect(() => {
    const box = ways.current
    if (!crate || !box) return
    return () => {
      if (document.activeElement === document.body) box.querySelector('a')?.focus({ preventScroll: true })
    }
  }, [crate])

  const facts = [
    [clockText(result.totalMs), 'czas'],
    [`${result.guessesUsed} z ${day.maxGuesses ?? PUZZLE_MAX_GUESSES}`, 'strzały'],
    [result.solved ? 'tak' : 'nie', 'zaliczone'],
  ]
  const loot = [
    ['ic-coin', result.reward.coins, 'Monety', '#ffd02e'],
    ['a-xp', result.reward.xp, 'XP', '#8fd41f'],
    ['ic-gem', result.reward.gems, 'Klejnoty', '#7fe9ff'],
  ] as const

  return (
    <div className="pzscroll">
      <div className="pzdone">
        <div className="pzdl">
          <h2 ref={word} aria-label={result.solved ? 'Rozwiązane!' : 'Nie tym razem'} style={{ rotate: '-4deg', alignSelf: 'center' }}>
            {result.solved
              ? <WordArt text="ROZWIĄZANE!" max={phone ? 60 : 84} width={size} tones={['c3', 'c0', 'c2', 'c0']} step={45} />
              : <WordArt text="NIE TYM RAZEM" cut max={phone ? 34 : 50} width={size} enter="fall" step={60} />}
          </h2>
          <div className="pzres">
            <div className="pzbig"><b>{result.score}</b><small>/ {MAX_ROUND_SCORE} pkt</small></div>
            <div className="pzst">{facts.map(([value, name]) => <div key={name}><b>{value}</b><small>{name}</small></div>)}</div>
          </div>
          {result.assembled && <div className="stks" style={{ alignSelf: 'center', rotate: '-2deg' }}><span className="tp" style={{ background: '#22c9e0', color: '#141118' }}>Ułożone +{Math.round(PUZZLE_ASSEMBLED_BONUS * 100)}%</span></div>}
          <div className="loot" role="group" aria-label="Nagrody">
            {loot.filter(([, value]) => value > 0).map(([icon, value, name, colour]) => <div key={name} className="lt" style={{ '--lc': colour } as CSSProperties}><span aria-hidden className={`ic ${icon}`} /><b>+{value}</b><small>{name}</small></div>)}
          </div>
          <div ref={ways} className="endbtns" style={{ alignSelf: 'center' }}>
            {crate && <span className="wide"><Btn wrap={{ display: 'flex' }} onClick={openCrate}>Odbierz skrzynkę</Btn></span>}
            <BtnLink tone="y" href="/home">Wróć do menu</BtnLink>
            {clan && result.solved && <BtnLink tone="c" href={`/klasy/${clan.slug}`}>{result.classPoints ? `+${result.classPoints} dla klasy` : 'Zobacz klasę'}</BtnLink>}
          </div>
          <NextPuzzle at={day.nextAt} />
        </div>
        <div className="pzdr">
          {result.reveal && <PuzzleReveal reveal={result.reveal} guess={result.bestGuess} look={look} />}
          <PuzzleScores friends={day.scoreboard ?? []} today={day.todayBoard ?? []} />
        </div>
      </div>
    </div>
  )
}

function NextPuzzle({ at }: { at: string }) {
  const [text, setText] = useState('')
  useEffect(() => {
    const tell = () => setText(waitText(Date.parse(at) - Date.now()))
    const first = window.setTimeout(tell)
    const timer = window.setInterval(tell, 20_000)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(timer)
    }
  }, [at])
  return <p className="pznext">{text || 'Jutro nowe puzzle'}</p>
}
