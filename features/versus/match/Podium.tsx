import type { ReactNode } from 'react'
import { PlayerName } from '@/components/player'
import type { PodiumEntry } from '@/features/versus/versusTypes'
import { faceOf } from '@/lib/redesign/faces'
import type { TeamStanding } from '@/lib/versusTypes'
import { nameOf } from '../lobby/people'
import { Face } from './Face'
import { points } from './seats'

interface Step {
  key: string
  rank: number
  name: ReactNode
  art: ReactNode
  value: string
  mine: boolean
}

/** Steps in the order they stand: second, first, third. */
const STAND = [1, 0, 2]

/** The best three on their steps. It is a picture: the same places are written out for screen readers by whoever draws it. */
function Steps({ steps }: { steps: Step[] }) {
  return (
    <div aria-hidden className="podium pa">
      {STAND.map((k) => {
        const s = steps[k]
        return s && (
          <div key={s.key} className={`pod p${k + 1}`}>
            <span className="pavw">{s.art}</span>
            <span className="stks wp8-podn"><span className={`tp ${s.mine ? 'wp8-own' : ''}`}>{s.name}</span></span>
            <b>{s.value}</b>
            <span className="pbw"><span className="pblock"><i>{s.rank}</i></span></span>
          </div>
        )
      })}
    </div>
  )
}

/** HP where the mode counts it, points everywhere else. */
export const valueOf = (p: PodiumEntry, hp: boolean) => (hp && typeof p.hp === 'number' ? `${points(p.hp)} HP` : points(p.totalScore))

export function PlayersPodium({ best, me, hp }: { best: readonly PodiumEntry[]; me: string; hp: boolean }) {
  return (
    <Steps
      steps={best.slice(0, 3).map((p, k) => ({
        key: p.username,
        rank: p.rank,
        name: <PlayerName name={nameOf(p)} nameEffect={p.username === me ? null : p.nameEffect} fontName={p.fontName} />,
        art: p.frameEffect
          ? <Face p={p} size={k ? 80 : 104} tight />
          : <span className="pav" style={{ backgroundImage: `url("${faceOf(p.avatarUrl, p.username)}")` }} />,
        value: valueOf(p, hp),
        mine: p.username === me,
      }))}
    />
  )
}

export function ClassPodium({ teams, mine }: { teams: readonly TeamStanding[]; mine: string | null }) {
  return (
    <Steps
      steps={[...teams].sort((a, b) => a.rank - b.rank).slice(0, 3).map((t) => ({
        key: t.team,
        rank: t.rank,
        name: `Klasa ${t.team}`,
        art: <span className="pav wp8-class">{t.team}</span>,
        value: points(t.total),
        mine: t.team === mine,
      }))}
    />
  )
}
