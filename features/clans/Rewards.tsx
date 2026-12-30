'use client'

import { useState } from 'react'
import { ThingArt } from '@/components/ItemArt'
import { rewardWords, sayReward } from '@/components/redesign/app/reward'
import { say } from '@/components/redesign/app/say'
import { money } from '@/components/redesign/Island'
import { Btn } from '@/components/redesign/ui'
import TitleBadge from '@/components/TitleBadge'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { flyFrom } from '@/features/pass/payIn'
import { post } from '@/features/pass/post'
import { sfx } from '@/lib/redesign/sfx'
import type { ClassReward } from './types'

const CASH = { coins: 'ic-coin', gems: 'ic-gem', xp: 'a-xp' } as const

/** What a reward is, small enough for a row. */
export function RewardArt({ reward: r }: { reward: ClassReward }) {
  if (r.rewardType !== 'item') return <span aria-hidden className={`ic ${CASH[r.rewardType]}`} />
  if (r.itemCategory === 'title') return <span aria-hidden className="ic ic-trophy" />
  if (r.itemCategory === 'consumable' || r.itemCategory === 'boost') return <span aria-hidden className="wp9-thing"><ThingArt item={{ name: r.name, icon: r.icon, category: r.itemCategory }} /></span>
  return <span aria-hidden className="wp9-emo">{r.icon}</span>
}

/** A title is shown as the tag it becomes: the row in the database is called 'Tytuł „Ekipa 1B”'. */
const Name = ({ reward: r }: { reward: ClassReward }) =>
  r.itemCategory === 'title' ? <span className="wp9-tit">Tytuł <TitleBadge name={r.name.replace(/^Tytuł „|”$/g, '')} icon={r.icon} effect={r.titleEffect} size="sm" /></span> : r.name

/** The ten rewards the class opens together. Whoever gave enough takes each of them once a season. */
export function Rewards({ rewards, points, member, onClaimed }: { rewards: ClassReward[]; /** what the class has; null when the player only looks */ points: number | null; member: boolean; onClaimed: () => Promise<void> }) {
  const { bump, sync } = useAppState()
  const [taking, setTaking] = useState<number | null>(null)
  /** taken since the list was read */
  const [taken, setTaken] = useState<ReadonlySet<number>>(new Set())

  const claim = async (r: ClassReward, from: Element) => {
    if (taking) return
    setTaking(r.id)
    const answer = await post<{ reward: { name: string } }>('/api/clans/claim', { rewardId: r.id })
    if (!answer.ok) say(answer.error, { bad: true })
    else {
      setTaken((was) => new Set(was).add(r.id))
      if (r.rewardType === 'item') {
        sfx.play('claim')
        say(`Odebrano: ${r.name}`, { sound: null })
      } else {
        const got = { [r.rewardType]: r.rewardValue }
        flyFrom(from, got)
        bump(got)
        sayReward('Odebrano', got)
        if (r.rewardType === 'xp') void sync()
      }
    }
    await onClaimed()
    setTaking(null)
  }

  return (
    <div className="klts">
      {rewards.map((r) => (taken.has(r.id) ? { ...r, claimed: true, claimable: false } : r)).map((r) => (
        <div key={r.id} className="rww">
          <div className={`klt ${r.claimed ? 'kgot' : r.unlocked && points !== null ? 'open' : 'lock'}`}>
            <i><span className="sr-only">Nagroda </span>{r.tier}</i>
            <RewardArt reward={r} />
            <span className="gg-grow">
              <b>{r.rewardType === 'item' ? <Name reward={r} /> : rewardWords({ [r.rewardType]: r.rewardValue })}</b>
              <small>
                {r.claimed ? 'Odebrane'
                  : points === null ? `${money(r.pointsNeeded)} pkt`
                  : !r.unlocked ? `${money(r.pointsNeeded)} pkt · brakuje ${money(r.pointsNeeded - points)}`
                  : r.claimable || !member ? 'Odblokowane' : 'Odblokowane · daj klasie więcej pkt'}
              </small>
            </span>
            {r.claimable && <Btn tone="y" small data-sfx="none" aria-disabled={taking !== null} aria-label={`Odbierz nagrodę ${r.tier}: ${r.name}`} onClick={(e) => void claim(r, e.currentTarget)}>Odbierz</Btn>}
            {r.claimed && <span className="ic ic-check kltok" aria-hidden />}
          </div>
        </div>
      ))}
    </div>
  )
}
