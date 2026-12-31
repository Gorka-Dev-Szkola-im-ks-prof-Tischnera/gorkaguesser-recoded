'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { JuiceStage, type JuiceStageHandle } from '@/components/redesign/3d/JuiceStage'
import { say } from '@/components/redesign/app/say'
import { SoundLink } from '@/components/redesign/Sound'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { sfx } from '@/lib/redesign/sfx'
import { prefersReducedMotion } from '@/lib/reducedMotion'
import { ask, type Answer } from './ask'
import { backpack } from './backpack'
import { SOME_JUICE, juiceIn } from './goods'
import { isLow, LootFrame, SpaceKey } from './LootFrame'
import type { DrinkRequest } from './types'
import { useLater } from './useLater'
import { secondsTo, useSecond } from './useSecond'
import { useWayBack } from './useWayBack'
import { clock, many, times } from './words'

/** The answer of POST /api/boost/activate. */
interface Started {
  field: 'xp' | 'coins'
  multiplier: number
  expiresAt: string
  /** the same boost was running: the time has been added to it */
  extended: boolean
}

const WORDS = { 404: 'Tego soku nie ma już w plecaku.', 400: 'Tego nie da się wypić.' }

const more = (n: number) => (n === 2 ? 'Każda gra liczy się podwójnie' : `Za każdą grę wpada ${n === 1.5 ? 'o połowę więcej' : `${times(n)} tyle`}`)

/**
 * Drinking a boost. Hold the carton or the button; the boost starts when it is empty, not before, so somebody who changes their mind keeps it.
 * What happens to a boost that already runs is the rule of app/api/boost/activate: the same rate adds its time, a stronger one takes the place
 * of the old, a weaker one is refused and stays in the backpack.
 */
export function DrinkScene({ ask: { item, quantity, onDone }, onClose }: { ask: DrinkRequest; onClose: () => void }) {
  const layout = useLayout()
  const { phone } = layout
  const { xpBoost, coinsBoost, sync } = useAppState()
  const later = useLater()
  const back = useWayBack()
  const path = usePathname()
  const juice = juiceIn(item) ?? SOME_JUICE
  const runs = juice.field === 'xp' ? xpBoost : coinsBoost

  const [phase, setPhase] = useState<'full' | 'empty' | 'on'>('full')
  const [level, setLevel] = useState(0)
  const [started, setStarted] = useState<Started | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [bag, setBag] = useState(quantity)

  const stage = useRef<JuiceStageHandle>(null)
  const live = useRef<'loading' | 'live' | 'still'>('loading')
  /** pressed while the carton was still on its way */
  const wants = useRef<'' | 'hold' | 'drink'>('')
  const job = useRef<Promise<Answer<Started>> | null>(null)

  useEffect(() => {
    if (quantity === undefined) void backpack().then((rows) => setBag(rows.find((r) => r.item.id === item.id)?.quantity))
  }, [quantity, item.id])

  const refused = phase === 'full' && juice.times !== null && runs.active && runs.multiplier > juice.times
  const on = phase === 'on' && started !== null

  const empty = () => {
    setLevel(1)
    setPhase('empty')
    setError(null)
    job.current ??= ask<Started>('/api/boost/activate', { itemId: item.id }, WORDS)
  }

  /** The carton is empty and the light is on: now it has to be true. */
  const power = async () => {
    const answer = await job.current
    if (!answer) return
    void sync()
    if (answer.ok) {
      setStarted(answer.data)
      setPhase('on')
      // sometimes
      if (Math.random() < 0.34) sfx.play('burp', { at: 1.3 })
      return
    }
    job.current = null
    sfx.play('nope')
    setError(answer.error)
    setLevel(0)
    setPhase('full')
    stage.current?.reset()
  }

  const onEvent = (event: string, value?: unknown) => {
    if (event === 'ready') {
      live.current = 'live'
      if (phase !== 'full') return stage.current?.drink()
      if (wants.current === 'hold') stage.current?.hold(true)
      if (wants.current === 'drink') stage.current?.drink()
      wants.current = ''
    } else if (event === 'level') setLevel(typeof value === 'number' ? value : 0)
    else if (event === 'empty') empty()
    else if (event === 'power') void power()
    else if (event === 'error' || event === 'lost') {
      live.current = 'still'
      // drunk already, but the light that comes after it will not come any more
      if (job.current && phase !== 'on') void power()
      else if (wants.current || (level > 0 && phase === 'full')) gulp()
      wants.current = ''
    }
  }

  /** Without a live carton one press empties it. */
  const gulp = () => {
    if (job.current) return
    sfx.play('slurp')
    empty()
    later(() => void power(), prefersReducedMotion() ? 0 : 500)
  }

  /** The models get one more moment, then the still picture does it. */
  const hurry = (what: 'hold' | 'drink') => {
    if (!wants.current) later(() => live.current === 'loading' && wants.current && stage.current?.giveUp(), 1200)
    wants.current = what
  }

  const hold = (down: boolean) => {
    if (refused || phase !== 'full') return
    if (live.current === 'live') stage.current?.hold(down)
    else if (live.current === 'still') {
      if (down) gulp()
    } else if (down) hurry('hold')
    else if (wants.current === 'hold') wants.current = ''
  }

  const drink = () => {
    if (refused || phase !== 'full') return
    if (live.current === 'live') stage.current?.drink()
    else if (live.current === 'still') gulp()
    else hurry('drink')
  }

  const leave = () => {
    onClose()
    void job.current?.then((answer) => {
      if (!answer.ok) return say(answer.error, { bad: true })
      if (!on) {
        void sync()
        say(`Boost ${times(answer.data.multiplier)} działa. Do końca ${clock(secondsTo(answer.data.expiresAt, Date.now() / 1000))}`)
      }
      onDone?.()
    })
  }

  const what = juice.times ? `${times(juice.times)} ${juice.field === 'xp' ? 'XP' : 'monet'}${juice.minutes ? ` przez ${juice.minutes} minut` : ''}` : item.name
  const head = started && on
    ? {
        words: started.field === 'xp' ? [`XP ${times(started.multiplier)}!`] : ['MONETY', `${times(started.multiplier)}!`],
        sub: started.extended ? `Dolane!${juice.minutes ? ` +${juice.minutes} minut do licznika` : ' Licznik urósł'}` : more(started.multiplier),
        look: 'end' as const,
        seed: 2,
      }
    : { words: juice.words, sub: what }
  const hint = refused
    ? 'Masz już mocniejszy boost. Ten sok poczeka.'
    : error ?? (runs.active && juice.times ? (runs.multiplier === juice.times ? 'Taki sam boost już działa. Dolejesz mu czasu.' : `Słabszy boost (${times(runs.multiplier)}) się skończy, zacznie się ten.`) : 'Przytrzymaj sok albo przycisk i pij')

  return (
    <LootFrame
      label={item.name}
      phase={phase}
      cls="p-use"
      head={head}
      said={on ? `${head.words.join(' ')} ${head.sub}` : ''}
      onHold={on ? undefined : hold}
      onEscape={leave}
      onLeave={leave}
      scene={<div className={`wp3-floor ${refused ? 'idle' : ''}`}><JuiceStage ref={stage} kind={juice.kind} phone={phone} low={phone && isLow(layout)} drunk={on} onEvent={onEvent} /></div>}
    >
      {started && on && <Clock boost={started} minutes={juice.minutes} note={bag === undefined ? '' : bag > 1 ? `W plecaku: ${bag - 1} ${many(bag - 1, 'sok', 'soki', 'soków')}` : juice.kind === 'free' ? 'To był ostatni. Następny jutro.' : 'To był ostatni.'} />}
      {phase === 'full' && <p className="cerhint" role={error || refused ? 'alert' : undefined}>{hint}</p>}
      {refused && <Btn tone="c" className="cerb" data-focus onClick={leave}>Zostaw w plecaku</Btn>}
      {!refused && !on && (
        <Btn
          tone="y"
          className="cerb holdb"
          data-focus
          data-sfx="none"
          aria-label={`Przytrzymaj, żeby wypić. Wypite: ${Math.round(level * 100)} procent`}
          onPointerDown={(e) => {
            if (e.button > 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            hold(true)
          }}
          onPointerUp={() => hold(false)}
          onPointerCancel={() => hold(false)}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (e.key !== ' ' && e.key !== 'Enter') return
            e.preventDefault()
            if (!e.repeat) hold(true)
          }}
          onKeyUp={(e) => (e.key === ' ' || e.key === 'Enter') && hold(false)}
          // a press made by a screen reader has no length
          onClick={(e) => e.detail === 0 && drink()}
        >
          <i aria-hidden className="holdf" style={{ width: `${Math.round(level * 100)}%` }} />
          <span>{phase === 'empty' ? 'Pusto!' : level > 0.66 ? 'Do dna!' : level > 0 ? 'Siorb...' : 'Przytrzymaj i pij'}</span>
          <SpaceKey />
        </Btn>
      )}
      {on && (path === '/home' ? <Btn tone="y" className="cerb" data-focus onClick={leave}>Graj z boostem</Btn> : <BtnLink tone="y" className="cerb" data-focus href="/home">Graj z boostem</BtnLink>)}
      <div className="cerl">
        {phase === 'full' && !refused && <button type="button" className="lnk lt" data-sfx="none" onClick={drink}>Wypij od razu</button>}
        {((phase === 'full' && !refused) || (on && path !== '/home')) && <button type="button" className="lnk lt" onClick={leave}>{on ? back : 'Zostaw'}</button>}
        <SoundLink className="lt" />
      </div>
    </LootFrame>
  )
}

/** The big clock after the last drop. */
function Clock({ boost, minutes, note }: { boost: Started; minutes: number | null; note: string }) {
  const now = useSecond()
  const left = secondsTo(boost.expiresAt, now)
  // the full width is what was on the clock at the start, also when the time was added to a boost that had been running
  const [full] = useState(() => Math.max((minutes ?? 0) * 60, secondsTo(boost.expiresAt, Date.now() / 1000), 1))
  return (
    <div className="bclock">
      <span className="bcn" aria-hidden>{clock(left)}</span>
      <span className="bcb" aria-hidden><i style={{ width: `${Math.min(100, (left / full) * 100)}%` }} /></span>
      {note && <small>{note}</small>}
    </div>
  )
}
