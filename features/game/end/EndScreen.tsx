'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { money } from '@/components/redesign/Island'
import { Screen } from '@/components/redesign/Screen'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { useCountUp } from '@/components/redesign/useCountUp'
import { MAX_ROUND_SCORE } from '@/lib/constants'
import type { GameSettings } from '@/lib/gameSettings'
import { plural } from '@/lib/mapCoverage'
import { sfx } from '@/lib/redesign/sfx'
import { gameGrade } from '../grade'
import { useLeaving } from '../screen/useLeaving'
import { SoloSettingsSheet } from '../settings/SoloSettingsSheet'
import type { RoundResult } from '../useGameStore'
import { Film } from './Film'
import { Grain } from './Grain'
import { LookBack } from './LookBack'
import type { CardData } from './paintCard'
import { copyCard, makeCard, ShareCard } from './ShareCard'

/** The number rolls in, then the verdict is heard. */
const ROLL_AT = 300
const DONE_AT = 1250

interface Props {
  /** unlike any other game's */
  id: string
  total: number
  /** rounds in the game */
  count: number
  rounds: RoundResult[]
  /** false when the player comes back to it: nothing rolls or sounds again */
  fresh: boolean
  /** who is on the picture */
  who: Pick<CardData, 'nick' | 'tape' | 'level' | 'face'>
  /** goes along with the picture, before the address */
  link: string
  /** what the game paid, or would have paid */
  loot: ReactNode
  /** under everything on a phone, at the side on a computer */
  more?: ReactNode
  onAgain: () => void
  /** a new game with these settings; a guest has none */
  onPlay?: (settings: GameSettings) => void
  home: string
}

/** The end of a game: the score is slammed in, the grade stamped next to it, then what it paid, the rounds and the way on. */
export function EndScreen({ id, total, count, rounds, fresh, who, link, loot, more, onAgain, onPlay, home }: Props) {
  const max = count * MAX_ROUND_SCORE
  const grade = gameGrade(total, count)
  const [stage, setStage] = useState<'wait' | 'roll' | 'done'>(fresh ? 'wait' : 'done')
  const { shown } = useCountUp(stage === 'wait' ? 0 : total)
  const [looking, setLooking] = useState<number | null>(null)
  const [turn, setTurn] = useState(total)
  const [copy, setCopy] = useState<Promise<boolean> | null>(null)
  const [choosing, setChoosing] = useState(false)
  const page = useRef<HTMLElement>(null)
  const leave = useLeaving({ game: id, playing: false, home, onBack: () => false })

  const first = useRef({ fresh, total, grade: grade.grade })
  useEffect(() => {
    page.current?.focus({ preventScroll: true })
    const { fresh: loud, total: rolled, grade: letter } = first.current
    if (!loud) return
    const roll = window.setTimeout(() => {
      setStage('roll')
      if (rolled > 0) sfx.roll(600)
    }, ROLL_AT)
    const done = window.setTimeout(() => {
      setStage('done')
      sfx.play(letter === 'C' ? 'good' : letter === 'B' ? 'great' : 'win')
    }, DONE_AT)
    return () => {
      window.clearTimeout(roll)
      window.clearTimeout(done)
    }
  }, [])

  const { nick, tape, level, face } = who
  const line = grade.says[turn % grade.says.length]
  const card = useMemo<CardData>(() => ({
    total, max, rounds: rounds.map((r) => r.score), grade: gameGrade(total, count), line, nick, tape, level, face, mode: `Solo · ${count} ${plural(count, 'runda', 'rundy', 'rund')}`,
  }), [total, max, count, rounds, line, nick, tape, level, face])
  // Painted before anybody asks, once the numbers stand still. A failure is told when it is asked for.
  useEffect(() => {
    if (stage === 'done') makeCard(card).catch(() => {})
  }, [stage, card])

  function toMenu(e: MouseEvent) {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    leave(home)
  }

  return (
    <>
      <Screen
        cls="gm m-solo"
        wall={false}
        behind={<Grain still={looking !== null} />}
        overlay={(
          <>
            {copy && (
              <ShareCard
                data={card}
                opened={copy}
                words={`${total}/${max} punktów w GórkaGuesserze. Kto mnie przebije? ${link}`}
                onOther={() => setTurn((n) => n + 1)}
                onClose={() => {
                  setCopy(null)
                  sfx.play('close')
                }}
              />
            )}
            {onPlay && <SoloSettingsSheet open={choosing} onClose={() => setChoosing(false)} onPlay={onPlay} />}
          </>
        )}
      >
        <main ref={page} id="tresc" tabIndex={-1} className="end wp2-end">
          <div aria-hidden className="wp2-stk">
            <span className="y y-cd endstk wp2-s1" />
            <span className="fstar endstk wp2-s2"><i /><b /></span>
            <span className="y y-star endstk wp2-s3" />
            <span className="fstar endstk wp2-s4"><i /><b /></span>
          </div>
          <div className="endsc">
            <div className="endin">
              <div className="stks kg"><h1 className="tp">Koniec gry!</h1></div>
              <div className="endtop">
                <div className={`endscore ${stage === 'done' && fresh ? 'done' : ''}`}>
                  <b role="img" aria-label={`Wynik: ${total} z ${max} punktów`}>{money(shown)}</b>
                  <small aria-hidden>/ {money(max)} punktów · {Math.round(grade.share * 100)}%</small>
                </div>
                <div className={`gradew g-${grade.grade}`} role="img" aria-label={`Ocena ${grade.grade}. ${grade.label}`}><i /><b>{grade.grade}</b><small>{grade.label}</small></div>
              </div>
              {loot}
              <Film rounds={rounds} onOpen={setLooking} />
              <div className="endbtns">
                <span className="wide"><Btn onClick={onAgain}>Zagraj ponownie</Btn></span>
                <span className="half"><Btn tone="y" data-sfx="photo" onClick={() => setCopy(copyCard(card))}>Udostępnij wynik</Btn></span>
                <span className="half"><BtnLink tone="c" href="/leaderboard">Ranking</BtnLink></span>
              </div>
              <div className="wp2-ways">
                <Link className="back" href={home} onClick={toMenu}>Wróć do menu</Link>
                {onPlay && <button type="button" className="back" onClick={() => setChoosing(true)}>Zmień ustawienia</button>}
              </div>
              {more && <div className="wp2-more">{more}</div>}
            </div>
          </div>
        </main>
      </Screen>
      {looking !== null && <LookBack rounds={rounds} at={looking} onPick={setLooking} onClose={() => setLooking(null)} />}
    </>
  )
}
