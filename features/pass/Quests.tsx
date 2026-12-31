'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { usePlayer } from '@/components/redesign/app/player'
import { sayReward } from '@/components/redesign/app/reward'
import { say } from '@/components/redesign/app/say'
import { money } from '@/components/redesign/Island'
import { Btn, Chips } from '@/components/redesign/ui'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { useChestStore } from '@/features/loot'
import { plural } from '@/lib/mapCoverage'
import { sfx } from '@/lib/redesign/sfx'
import { openOrSay } from './offer'
import { flyFrom } from './payIn'
import { post } from './post'
import type { PassData, PassQuest, QuestKind } from './types'

const KINDS: { id: QuestKind; name: string }[] = [{ id: 'daily', name: 'Dzienne' }, { id: 'weekly', name: 'Tygodniowe' }, { id: 'permanent', name: 'Stałe' }]
const HARD: Record<PassQuest['difficulty'], [string, string]> = { easy: ['Łatwe', ''], medium: ['Średnie', 'm'], hard: ['Trudne', 'h'] }

const waits = (q: PassQuest) => q.completed && !q.claimed
/** What waits is on top, what is over at the bottom. */
const place = (q: PassQuest) => (waits(q) ? 0 : q.claimed ? 2 : 1)

const DAY = 86_400_000
const two = (n: number) => String(n).padStart(2, '0')
function leftWords(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(s / 3600)
  if (ms < DAY) return `${two(hours)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`
  const days = Math.floor(hours / 24)
  return `${days} ${plural(days, 'dzień', 'dni', 'dni')} ${hours % 24} godz.`
}

/** Counts down to the moment new quests are drawn, then has the page ask for them. */
function UntilNew({ at, now: made }: { at: string; now: number }) {
  const router = useRouter()
  const [now, setNow] = useState(made)
  const end = new Date(at).getTime()
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(tick)
  }, [])
  useEffect(() => {
    let over: ReturnType<typeof setTimeout>
    let left = false
    // A second late, so the server is past it too. When this clock was early the old ones come back: then it asks again.
    const ask = (least: number) => {
      over = setTimeout(async () => {
        // Knock first: a computer that has just woken up has no connection yet, and a refresh would end on the browser's error page.
        const there = await fetch('/api/health', { cache: 'no-store' }).then((r) => r.ok, () => false)
        if (left) return
        if (there) router.refresh()
        ask(30_000)
      }, Math.max(least, end - Date.now() + 1000))
    }
    ask(1000)
    return () => {
      left = true
      clearTimeout(over)
    }
  }, [end, router])
  return <>Nowe za {leftWords(end - now)}</>
}

/** Daily, weekly and lasting quests on a page of a notebook, with the chest of the day. On a computer it hangs next to the track. */
export function Quests({ data, phone }: { data: PassData; phone: boolean }) {
  const router = useRouter()
  const { bump } = useAppState()
  const chest = usePlayer()?.dailyReady ?? false
  const [kind, setKind] = useState<QuestKind>('daily')
  const [taken, setTaken] = useState<ReadonlySet<number>>(new Set())
  // The order of the first look stays: a quest does not jump away from under the finger that takes its reward.
  const [order] = useState(() => new Map(data.quests.map((q) => [q.id, place(q)])))
  const started = useRef(new Set<number>())

  const quests = data.quests.map((q) => (taken.has(q.id) ? { ...q, claimed: true } : q))
  const shown = quests.filter((q) => q.kind === kind).sort((a, b) => (order.get(a.id) ?? place(a)) - (order.get(b.id) ?? place(b)))

  const claim = async (q: PassQuest, from: Element) => {
    if (started.current.has(q.id)) return
    started.current.add(q.id)
    setTaken((was) => new Set(was).add(q.id))
    sfx.play('claim')
    const answer = await post<{ xpEarned: number; coinsEarned: number; gemsEarned: number }>(`/api/quests/${q.id}/claim`)
    if (answer.ok) {
      const got = { coins: answer.data.coinsEarned, gems: answer.data.gemsEarned }
      flyFrom(from, got)
      bump(got)
      sayReward(q.title, { ...got, xp: answer.data.xpEarned })
    } else {
      started.current.delete(q.id)
      setTaken((was) => new Set([...was].filter((id) => id !== q.id)))
      say(answer.error, { bad: true })
    }
    // Only after an answer: a refresh without a connection ends on the browser's own error page.
    if (answer.ok || answer.status) router.refresh()
  }

  const note = kind === 'permanent'
    ? 'Zostają na zawsze'
    : <UntilNew key={kind} at={kind === 'daily' ? data.dailyResetsAt : data.weeklyResetsAt} now={data.now} />

  return (
    <section aria-label="Zadania" className="wp5-quests">
      {phone && <div className="sec"><span className="stks"><h2 className="tp">Zadania</h2></span><small>{note}</small></div>}
      <div className={phone ? 'rww' : 'wp5-page'}>
        <div className={`note ${phone ? '' : 'dscroll'}`}>
          <Chips items={KINDS.map((k) => ({ ...k, count: quests.filter((q) => q.kind === k.id && waits(q)).length }))} value={kind} onPick={setKind} label="Rodzaj zadań" />
          {!phone && <small className="wp5-new">{note}</small>}
          {kind === 'daily' && chest && <ChestOfTheDay ready />}
          {shown.map((q) => <Quest key={q.id} quest={q} onClaim={claim} />)}
          {kind === 'daily' && !chest && <ChestOfTheDay />}
          {!shown.length && <p className="wp5-none">Brak zadań w tej kategorii.</p>}
        </div>
      </div>
    </section>
  )
}

function Quest({ quest: q, onClaim }: { quest: PassQuest; onClaim: (q: PassQuest, from: Element) => void }) {
  const [hard, tone] = HARD[q.difficulty] ?? HARD.easy
  return (
    <div className={`q ${q.completed ? 'done' : ''} ${waits(q) ? 'wp5-hot' : ''}`}>
      <span className="box" role="img" aria-label={q.completed ? 'Zrobione' : 'W toku'} />
      <div className="gg-grow">
        <span className="wp5-qt"><b>{q.title}</b><span className={`diff ${tone}`}>{hard}</span></span>
        <p>{q.description}</p>
        {waits(q) ? (
          <Btn tone="y" small data-sfx="none" aria-label={`Odbierz nagrodę: ${q.title}`} onClick={(e) => onClaim(q, e.currentTarget)}>Odbierz</Btn>
        ) : (
          <>
            <div className="pbar"><i style={{ width: `${q.completed ? 100 : Math.round((q.progress / Math.max(1, q.goal)) * 100)}%` }} /></div>
            <span className="cnt">{q.claimed ? 'Odebrane' : `${money(q.progress)} / ${money(q.goal)}`}</span>
          </>
        )}
      </div>
      <div className="rews" role="group" aria-label="Nagroda">
        {q.xp > 0 && <span className="rew">+{money(q.xp)} XP</span>}
        {q.coins > 0 && <span className="rew"><span className="ic ic-coin" role="img" aria-label="Monety:" />{money(q.coins)}</span>}
        {q.gems > 0 && <span className="rew"><span className="ic ic-gem" role="img" aria-label="Gemy:" />{money(q.gems)}</span>}
      </div>
    </div>
  )
}

/** The free chest of the day is a daily thing too. It opens over the page; PassScreen asks for new numbers when it has gone. */
function ChestOfTheDay({ ready = false }: { ready?: boolean }) {
  const { streak } = useAppState()
  const busy = useChestStore((s) => s.busy)
  return (
    <div className={`q ${ready ? 'wp5-hot' : 'done'}`}>
      <span className="box" role="img" aria-label={ready ? 'W toku' : 'Zrobione'} />
      <div className="gg-grow">
        <b>Skrzynka dnia</b>
        <p>Wróć każdego dnia po skrzynkę i serię.{streak > 1 && ` Masz ${streak} ${plural(streak, 'dzień', 'dni', 'dni')} z rzędu.`}</p>
        {ready ? <Btn tone="y" small aria-disabled={busy} onClick={() => void openOrSay('daily')}>Otwórz</Btn> : <span className="cnt">Odebrana, następna jutro</span>}
      </div>
      <div className="rews"><span aria-hidden className="ic ic-chest" /></div>
    </div>
  )
}
