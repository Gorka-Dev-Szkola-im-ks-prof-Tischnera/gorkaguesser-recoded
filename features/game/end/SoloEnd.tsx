'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import AdSlot from '@/components/ads/AdSlot'
import RewardMultiplierButton from '@/components/ads/RewardMultiplierButton'
import { usePlayer } from '@/components/redesign/app/player'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { openLevelUp } from '@/features/loot'
import type { PassStep } from '@/lib/apiTypes'
import type { GameSettings } from '@/lib/gameSettings'
import { faceOf } from '@/lib/redesign/faces'
import { useGameStore, type GameRewards, type SummaryBoost } from '../useGameStore'
import { EndScreen } from './EndScreen'
import { Loot, type Earned } from './Loot'

const times = (n: number) => `×${n.toLocaleString('pl-PL', { maximumFractionDigits: 1 })}`
const boosted = (b?: SummaryBoost) => (b?.active && b.bonus > 0 ? `+${b.bonus} z boosta ${times(b.multiplier)}` : undefined)

/** The pass went up: the prizes wait behind the light. After that it is the way to the pass. */
function NewPassLevel({ pass }: { pass: PassStep }) {
  const [seen, setSeen] = useState(false)
  const inside = <><span aria-hidden className="ic ic-star" /><span className="gg-grow"><b>{seen ? `Karnet: poziom ${pass.to}` : `Nowy poziom karnetu: ${pass.to}`}</b></span></>
  return (
    <div className="wp2-lvl">
      {seen ? <Link href="/level-rewards">{inside}<small>Zobacz karnet</small></Link> : (
        <button type="button" onClick={() => {
          setSeen(true)
          openLevelUp(pass.unlocked, pass.to)
        }}>{inside}<small>{pass.unlocked.length ? 'Odbierz nagrody' : 'Zobacz'}</small></button>
      )}
    </div>
  )
}

/** The class this game counted for, or the door to one: most players hear here that classes exist. */
function ClassPoints({ clan }: { clan: GameRewards['clan'] }) {
  const [name, note] = !clan ? ['Dołącz do klasy', 'Twoje gry liczą się wtedy i dla niej']
    : clan.points > 0 ? [`+${clan.points} pkt dla ${clan.name}`, 'Tyle dorzuciłeś swojej klasie'] : [`0 pkt dla ${clan.name}`, 'Ta gra nic nie dorzuciła klasie']
  return <div className="rww"><Link className="rw" href="/klasy"><span aria-hidden className="ic ic-fist" /><span className="gg-grow"><b>{name}</b><small>{note}</small></span></Link></div>
}

/** The end of a player's solo game, with everything the server paid for it. */
export function SoloEnd({ onPlay, home }: { onPlay: (settings: GameSettings) => void; home: string }) {
  const { sessionId, settings, totalScore, totalRounds, rounds, rewards, resumed } = useGameStore()
  const { level, sync } = useAppState()
  const player = usePlayer()
  const [bonus, setBonus] = useState<{ coins: number; gems: number } | null>(null)
  /** today's multipliers that are gone; the offer waits until the server has said it */
  const [used, setUsed] = useState<number | null>(null)

  // The purse on every other screen reads the app state, so it hears about the coins, the XP and the level once.
  const paid = useRef(!resumed)
  useEffect(() => {
    if (!paid.current) return
    paid.current = false
    void sync()
  }, [sync])
  useEffect(() => {
    let on = true
    fetch('/api/ads/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => on && setUsed(d?.multiplier?.usedToday ?? null))
      .catch(() => {})
    return () => {
      on = false
    }
  }, [])

  const nick = player?.displayName ?? 'Gracz'
  const { coins = 0, gems = 0, xp = 0, boost, clan = null, pass = null } = rewards ?? {}
  // An ad pays half of it once more, rounded down: after a game that paid nothing there is nothing to offer.
  const worthAnAd = coins > 1 || gems > 1
  const things: Earned[] = [
    { name: 'Monety', icon: 'ic-coin', amount: coins + (bonus?.coins ?? 0), note: boosted(boost?.coins) },
    { name: 'XP', icon: 'a-xp', amount: xp, colour: '#c9a6ff', note: boosted(boost?.xp), up: rewards && rewards.levelsGained > 0 ? `Poziom ${rewards.level}!` : undefined },
    // Every point of XP is a point of the pass (lib/grants.ts).
    { name: 'Karnet', icon: 'ic-star', amount: xp, colour: '#ff7ab8' },
    { name: 'Gemy', icon: 'ic-gem', amount: gems + (bonus?.gems ?? 0), colour: '#8fe6f5' },
  ]

  return (
    <EndScreen
      id={`solo-${sessionId}`}
      total={totalScore}
      count={totalRounds}
      rounds={rounds}
      fresh={!resumed}
      who={{ nick, tape: player?.cosmetics.title?.name ?? 'Gracz z Górki', level: rewards?.level ?? level, face: faceOf(player?.avatarUrl, player?.username) }}
      link={typeof window === 'undefined' ? '' : `${window.location.origin}${player ? `/profile/${encodeURIComponent(player.username)}` : ''}`}
      loot={rewards ? (
        <>
          <Loot things={things.filter((t) => t.amount > 0 || t.name !== 'Gemy')} />
          {bonus && <p className="wp2-said">Bonus ×1,5 już doliczony</p>}
          {pass && pass.to > pass.from && <NewPassLevel pass={pass} />}
        </>
      ) : <p className="wp2-said">Nagrody są już na koncie. Lista zgubiła się po drodze.</p>}
      more={(
        <>
          {rewards && <ClassPoints clan={clan} />}
          {worthAnAd && !bonus && used !== null && <RewardMultiplierButton baseCoins={coins} baseGems={gems} gameId={String(sessionId)} gameType="solo" multiplierUsedToday={used} onMultiplied={(c, g) => setBonus({ coins: c, gems: g })} />}
          <AdSlot placement="gameSummary" hasContent={rounds.length > 0} />
        </>
      )}
      onAgain={() => onPlay(settings)}
      onPlay={onPlay}
      home={home}
    />
  )
}
