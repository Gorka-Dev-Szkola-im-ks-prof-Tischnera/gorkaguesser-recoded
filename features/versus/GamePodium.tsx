'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import RewardMultiplierButton from '@/components/ads/RewardMultiplierButton'
import { Screen } from '@/components/redesign/Screen'
import { Btn } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { WordArt } from '@/components/redesign/WordArt'
import { Loot, type Earned } from '@/features/game/end/Loot'
import { burstFromElement, openLevelUp } from '@/features/loot'
import type { PassStep } from '@/lib/apiTypes'
import { sfx } from '@/lib/redesign/sfx'
import { modeRules } from '@/lib/versusModes'
import { DEFAULT_START_HP, type Gamemode, type MatchSummary } from '@/lib/versusTypes'
import { AllPlaces } from './match/AllPlaces'
import { Face } from './match/Face'
import { useMatchLog } from './match/matchLog'
import { outcome } from './match/outcome'
import { ClassPodium, PlayersPodium, valueOf } from './match/Podium'
import { Rating } from './match/Rating'
import { RoundsAgain, RoundsStrip } from './match/RoundsAgain'
import { CoopBoard } from './match/TeamBoard'
import { nameOf } from './lobby/people'
import { useLateAwards } from './match/useLateAwards'
import { getVersusSocket, useVersusSession } from './versusSocket'
import type { BotSettlement, PodiumEntry } from './versusTypes'

interface GamePodiumProps {
  results: PodiumEntry[]
  showHp?: boolean
  gamemode?: Gamemode
  /** How the match ended in its mode's own terms. */
  summary?: MatchSummary | null
  /** Back to the room, which waits in its lobby. */
  onPlayAgain: () => void
  onLeave: () => void
  username: string
  /** the room's code: what a payout is filed under */
  gameId: string
  /** The rating of a match against a bot, which is settled apart. */
  botSettlement?: BotSettlement | null
}

const WIN_TONES = ['c3', 'c0', 'c2', 'c0', 'c3', 'c2', 'c0', 'c3']
/** The first place is on its step by then. */
const BURST_AT = 850
/** A longer strip than this gets smaller letters on a phone, so it stays in one line. */
const LONG_LINE = 32
/** Under this a phone (Safari with its bars) gets the smaller podium, so what the match paid is on the first screen too. */
const LOW_PHONE = 740
/** How long a rematch waits for the room to be back in its lobby: until then the server takes no "ready". */
const REMATCH_WAIT_MS = 8000

const boosted = (extra: number | undefined) => (extra ? `w tym +${extra} z boosta` : null)

/** Says "ready" in the lobby of the same room, as soon as it is a lobby again. */
function readyAgain() {
  const go = () => {
    if (useVersusSession.getState().room?.status !== 'lobby') return false
    getVersusSocket().emit('set_ready', true)
    return true
  }
  if (go()) return
  const stop = useVersusSession.subscribe(() => {
    if (go()) stop()
  })
  setTimeout(stop, REMATCH_WAIT_MS)
}

/** The end of a match: how it went for you, the best three, what it paid and moved, and every round once more. */
export function GamePodium({ results, showHp = false, gamemode = 'standard', summary = null, onPlayAgain, onLeave, username, gameId, botSettlement = null }: GamePodiumProps) {
  const { phone, height } = useLayout()
  const room = useVersusSession((s) => s.room)
  const log = useMatchLog()
  const page = useRef<HTMLElement>(null)
  const [looking, setLooking] = useState<number | null>(null)
  const [table, setTable] = useState(false)
  const [bonus, setBonus] = useState<{ coins: number; gems: number } | null>(null)
  /** Today's multipliers that are gone; null until the server says so. */
  const [used, setUsed] = useState<number | null>(null)

  const rules = modeRules(gamemode)
  const order = useMemo(() => [...results].sort((a, b) => a.rank - b.rank || b.totalScore - a.totalScore), [results])
  const guest = /#guest$/.test(username)
  const againstBot = !rules.coop && order.some((p) => p.isBot)
  const me = useLateAwards(order.find((p) => p.username === username), !guest && !againstBot)
  const end = outcome({ order, me, summary, gamemode, bot: botSettlement })
  const best = rules.coop ? order.filter((p) => !p.isBot) : order
  const onSteps = rules.teams || best.slice(0, 3).some((p) => p.username === username)
  /** The table knows more than the steps: further places, or the points and the round somebody fell out in. */
  const longer = order.length > 3 || rules.roundsAreCap
  const rounds = log.room === gameId ? Object.values(log.rounds).sort((a, b) => a.round - b.round) : []

  /* What came in. A match against a bot is paid by its own settlement, with the rating. */
  const settled = botSettlement
  const got = againstBot ? { coins: settled?.coinsEarned ?? 0, gems: 0, xp: settled?.xpEarned ?? 0, pass: settled?.pass } : { coins: me?.coinsEarned ?? 0, gems: me?.gemsEarned ?? 0, xp: me?.xpEarned ?? 0, pass: me?.pass }
  const crowd = me?.crowdMultiplier ?? 1
  const people = order.filter((p) => !p.isBot).length
  const things: Earned[] = [
    { name: 'Monety', icon: 'ic-coin', amount: got.coins + (bonus?.coins ?? 0), note: boosted(me?.coinsFromBoost) ?? undefined },
    { name: 'XP', icon: 'a-xp', amount: got.xp, colour: '#8fd41f', note: [people > 1 && crowd > 1 && `×${crowd.toLocaleString('pl-PL')} za ${people} graczy`, boosted(me?.xpFromBoost)].filter(Boolean).join(', ') || undefined },
    // Every point of XP is a point of the pass (lib/grants.ts).
    { name: 'Karnet', icon: 'ic-star', amount: got.xp, colour: '#ff7ac0' },
    { name: 'Gemy', icon: 'ic-gem', amount: got.gems + (bonus?.gems ?? 0), colour: '#8fe6f5' },
  ]
  const paid = !guest && Boolean(me) && (!againstBot || settled?.paid)

  /* Heard once, when the podium comes up; with a bot the rating is heard when it is there. */
  const first = useRef(end.mood)
  useEffect(() => {
    page.current?.focus({ preventScroll: true })
    sfx.play(first.current === 'lose' ? 'lose' : 'win')
    if (first.current !== 'win') return
    const t = setTimeout(() => burstFromElement(page.current?.querySelector('.p1 .pavw') ?? null, { count: 26, distance: 150 }), BURST_AT)
    return () => clearTimeout(t)
  }, [])
  const delta = settled?.eloDelta ?? 0
  useEffect(() => {
    // After the long sound of the end, not in it.
    if (delta) sfx.play(delta > 0 ? 'up' : 'down', { at: delta > 0 ? 1.9 : 3.3 })
  }, [delta])
  useEffect(() => {
    if (got.coins) sfx.coins(Math.min(6, Math.ceil(got.coins / 15)))
  }, [got.coins])

  useEffect(() => {
    if (guest) return
    let on = true
    fetch('/api/ads/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => on && setUsed(d?.multiplier?.usedToday ?? null))
      .catch(() => {})
    return () => {
      on = false
    }
  }, [guest])

  function again() {
    onPlayAgain()
    readyAgain()
  }

  const lose = end.mood === 'lose'
  const low = phone && height < LOW_PHONE
  const multiplier = paid && !againstBot && !bonus && used !== null && got.coins + got.gems > 0 && <RewardMultiplierButton baseCoins={got.coins} baseGems={got.gems} gameId={gameId} gameType="versus" multiplierUsedToday={used} onMultiplied={(coins, gems) => setBonus({ coins, gems })} />
  return (
    <Screen
      cls="gm stg m-versus"
      wall={false}
      behind={<div aria-hidden className={`wp8-sky ${lose ? 'lose' : ''}`}><div className="rays2" /></div>}
      overlay={table && <AllPlaces order={order} me={username} hp={showHp} teams={rules.teams} onClose={() => setTable(false)} />}
    >
      <main ref={page} id="tresc" tabIndex={-1} className={`vend wp8-end ${lose ? 'lose' : ''} ${low ? 'wp8-low' : ''} ${summary?.coop ? 'wp8-tight' : ''}`}>
        <h1 aria-label={end.word} style={{ rotate: '-4deg' }}>
          {lose
            ? <WordArt text={end.word} cut max={low ? 34 : phone ? 40 : 64} width={phone ? 340 : 600} enter="fall" step={70} />
            : <WordArt text={end.word} tones={WIN_TONES} max={low ? 50 : phone ? 62 : 84} width={phone ? 340 : 600} step={50} />}
        </h1>
        <div className="stks" style={{ rotate: '2deg' }}><p className={`tp wp8-how ${end.line.length > LONG_LINE ? 'wp8-long' : ''}`}>{end.line}</p></div>
        <ol className="sr-only" aria-label="Miejsca">
          {order.map((p) => <li key={p.username}>{`${p.rank}. ${p.username === username ? 'Ty' : nameOf(p)}, ${valueOf(p, showHp)}`}</li>)}
        </ol>

        {summary?.teams ? <ClassPodium teams={summary.teams} mine={me?.team ?? null} /> : <PlayersPodium best={best} me={username} hp={showHp} />}
        {(!onSteps || longer || summary?.coop) && (
          <div className="wp8-under">
            {summary?.coop && <CoopBoard coop={summary.coop} />}
            {me && (!onSteps || rules.teams) && <div className="vme"><b>{me.rank}.</b><Face p={me} size={32} tight /><span className="gg-grow">Ty · {typeof me.eliminatedAtRound === 'number' ? `odpadłeś w ${me.eliminatedAtRound}. rundzie` : valueOf(me, showHp)}</span></div>}
            {longer && <button type="button" className="lnk lt" data-sfx="open" onClick={() => setTable(true)}>Cała tabela</button>}
          </div>
        )}

        <div className="wp8-pay">
          {againstBot && <Rating match={settled} />}
          {paid && <Loot things={things.filter((t) => t.amount > 0 || t.name !== 'Gemy')} />}
          {bonus && <p className="wp2-said">Bonus ×1,5 już doliczony</p>}
          {paid && got.pass && got.pass.to > got.pass.from && <NewLevel pass={got.pass} />}
          {!phone && multiplier}
        </div>
        {rounds.length > 0 && <RoundsStrip rounds={rounds} photos={log.photos} me={username} onOpen={setLooking} />}
        {phone && multiplier}

        <div className="endbtns wp8-btns">
          <Btn onClick={again}>Rewanż</Btn>
          <Btn tone="c" onClick={onPlayAgain}>Do lobby</Btn>
          <button type="button" className="lnk lt" onClick={onLeave}>Menu</button>
        </div>
      </main>
      {looking !== null && <RoundsAgain rounds={rounds} photos={log.photos} at={looking} onPick={setLooking} onClose={() => setLooking(null)} username={username} gamemode={gamemode} startHp={room?.settings?.startHp ?? DEFAULT_START_HP} />}
    </Screen>
  )
}

/** The pass went up a level: the prizes wait behind the light, and after that this is the way to the pass. */
function NewLevel({ pass }: { pass: PassStep }) {
  const [seen, setSeen] = useState(false)
  const open = () => {
    setSeen(true)
    openLevelUp(pass.unlocked, pass.to)
  }
  return (
    <div className="wp2-lvl">
      {seen
        ? <Link href="/level-rewards"><span aria-hidden className="ic ic-star" /><span className="gg-grow"><b>Karnet: poziom {pass.to}</b></span><small>Zobacz karnet</small></Link>
        : <button type="button" onClick={open}><span aria-hidden className="ic ic-star" /><span className="gg-grow"><b>Nowy poziom karnetu: {pass.to}</b></span><small>{pass.unlocked.length ? 'Odbierz nagrody' : 'Zobacz'}</small></button>}
    </div>
  )
}
