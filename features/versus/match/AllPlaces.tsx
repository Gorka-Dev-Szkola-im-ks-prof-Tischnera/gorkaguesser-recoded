'use client'

import { PlayerName, PlayerTag } from '@/components/player'
import { Sheet } from '@/components/redesign/ui'
import type { PodiumEntry } from '@/features/versus/versusTypes'
import { plural } from '@/lib/mapCoverage'
import { cosmeticsFromSeat } from '@/lib/playerCosmetics'
import { nameOf } from '../lobby/people'
import { Face } from './Face'
import { valueOf } from './Podium'
import { points } from './seats'

/** The whole table of a match, down to the last place. */
export function AllPlaces({ order, me, hp, teams, onClose }: { order: readonly PodiumEntry[]; me: string; hp: boolean; teams: boolean; onClose: () => void }) {
  return (
    <Sheet name="Cała tabela" note={`${order.length} ${plural(order.length, 'miejsce', 'miejsca', 'miejsc')}`} onClose={onClose}>
      <ol className="wp8-all">
        {order.map((p) => {
          const mine = p.username === me
          const facts = [
            typeof p.eliminatedAtRound === 'number' && `odpadł w rundzie ${p.eliminatedAtRound}`,
            teams && p.team && `klasa ${p.team}`,
            hp && `${points(p.totalScore)} pkt`,
            p.isBot && 'bot',
          ].filter(Boolean).join(' · ')
          return (
            <li key={p.username} className={`vrr ${mine ? 'me' : ''}`}>
              <i>{p.rank}</i>
              <Face p={p} size={30} tight />
              <span className="wp8-who">
                <b>{mine ? 'Ty' : <PlayerName name={nameOf(p)} nameEffect={p.nameEffect} fontName={p.fontName} />}<PlayerTag title={cosmeticsFromSeat(p).title} className="wp8-tag" /></b>
                {facts && <small>{facts}</small>}
              </span>
              <em>{valueOf(p, hp)}</em>
            </li>
          )
        })}
      </ol>
    </Sheet>
  )
}
