import type { CSSProperties } from 'react'
import { PlayerName, PlayerTag } from '@/components/player'
import { cosmeticsFromSeat } from '@/lib/playerCosmetics'
import { buildingOf, floorLabel, type Building, type Floor } from '@/lib/constants'
import { formatDistance } from '@/lib/scoreUtils'
import { formatFactor, modeRules } from '@/lib/versusModes'
import type { Gamemode, PlayerRoundResult } from '@/lib/versusTypes'
import { nameOf } from '../lobby/people'
import { Face } from './Face'
import { MY_COLOR, pinColor, points, sortRows, wasOut } from './seats'

/** Where the shot landed, in a few words. */
function landed(r: PlayerRoundResult, building: Building | undefined) {
  if (wasOut(r)) return r.eliminatedAtRound ? `poza grą od rundy ${r.eliminatedAtRound}` : 'poza grą'
  if (r.guessFloor === undefined) return 'brak strzału'
  const where = buildingOf(r.guessBuilding)
  return r.wrongFloor ? `${building && where !== building ? 'zły budynek' : 'złe piętro'}, ${floorLabel(where, r.guessFloor as Floor)}` : r.distance === null ? '' : `${formatDistance(r.distance)} od celu`
}

/** The table of a round: place, who, where they shot, the points and what the round cost. Every row carries the colour of its pin on the plan. */
export function RoundRows({ building, rows, me, gamemode, startHp }: { /** where the photo was taken */ building?: Building; rows: readonly PlayerRoundResult[]; me: string; gamemode: Gamemode; startHp: number }) {
  const rules = modeRules(gamemode)
  let k = 0
  return sortRows(rows).map((r, i) => {
    const mine = r.username === me
    const color = mine ? MY_COLOR : pinColor(k++)
    const out = wasOut(r)
    const facts = [
      landed(r, building),
      r.timeFactor !== undefined && r.score > 0 && `${r.baseScore ?? 0} × ${formatFactor(r.timeFactor)}`,
      !out && (rules.hp ? `${points(r.hp)} HP` : `razem ${points(r.totalScore)}`),
      rules.teams && r.team && `klasa ${r.team}`,
      r.isBot && 'bot',
      r.usedPowerUp && !mine && 'użył power-upa',
    ].filter(Boolean).join(' · ')
    const lost = r.hpLost ?? 0
    const mark = r.eliminatedNow
      ? { cls: 'dn', text: 'odpada' }
      : out ? { cls: '', text: rules.key === 'sudden_death' ? 'widz' : 'odpadł' }
      : lost > 0 ? { cls: 'dn', text: `-${lost} HP` }
      : rules.hp ? { cls: '', text: 'bez strat' }
      : i === 0 && r.score > 0 && rows.length > 1 ? { cls: '', text: rules.key === 'blitz' ? 'najlepiej' : 'najbliżej' }
      : null
    return (
      <div key={r.username} role="listitem" className={`vrr ${mine ? 'me' : ''} ${out ? 'wp8-out' : ''}`} style={{ '--pc': color } as CSSProperties}>
        <i>{i + 1}</i>
        <span className="wp8-face"><Face p={r} size={28} tight /></span>
        <span className="wp8-who">
          <b>{mine ? 'Ty' : <PlayerName name={nameOf(r)} nameEffect={r.nameEffect} fontName={r.fontName} />}<PlayerTag title={cosmeticsFromSeat(r).title} className="wp8-tag" /></b>
          <small>{facts}</small>
          {rules.hp && !out && <span aria-hidden className="wp8-hp"><i style={{ '--from': `${pct(r.hp + lost, startHp)}%`, '--to': `${pct(r.hp, startHp)}%` } as CSSProperties} /></span>}
        </span>
        <em>{out ? '' : points(r.score)}</em>
        <u className={mark ? mark.cls : 'none'}>{mark?.text}</u>
      </div>
    )
  })
}

const pct = (hp: number, of: number) => Math.max(0, Math.min(100, (hp / Math.max(1, of)) * 100))
