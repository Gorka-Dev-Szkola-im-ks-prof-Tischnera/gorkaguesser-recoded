import { plural } from '@/lib/mapCoverage'
import type { CoopStanding, TeamStanding } from '@/lib/versusTypes'
import { COOP_LEVELS } from '@/lib/versusModes'
import { points } from './seats'

/** Classes against each other: the average of this round (while there is one) and the sum so far. */
export function TeamBoard({ teams, mine }: { teams: readonly TeamStanding[]; mine: string | null }) {
  return (
    <div className="wp8-teams" role="list" aria-label="Klasy">
      {[...teams].sort((a, b) => a.rank - b.rank).map((t) => (
        <div key={t.team} role="listitem" className={`vrr wp8-tr ${t.team === mine ? 'me' : ''}`}>
          <i>{t.rank}</i>
          <span><b>Klasa {t.team}{t.team === mine && ' (twoja)'}</b><small>{t.members} {plural(t.members, 'osoba', 'osoby', 'osób')}{t.roundScore !== undefined && ` · runda +${points(t.roundScore)}`}</small></span>
          <em>{points(t.total)}</em>
        </div>
      ))}
    </div>
  )
}

/** Everybody against the bot: two sums and one bar between them. */
export function CoopBoard({ coop }: { coop: CoopStanding }) {
  const all = Math.max(1, coop.teamTotal + coop.botTotal)
  return (
    <div className="wp8-coop">
      <div className="wp8-sides">
        <span><small>Drużyna</small><b>{points(coop.teamTotal)}</b></span>
        <span className="wp8-mid"><small>{COOP_LEVELS[coop.level].label}</small>wygrane rundy: {coop.roundsWon}</span>
        <span><small>{coop.botName}</small><b>{points(coop.botTotal)}</b></span>
      </div>
      <div className="wp8-tug" role="img" aria-label={`Drużyna ${coop.teamTotal} ${plural(coop.teamTotal, 'punkt', 'punkty', 'punktów')}, ${coop.botName} ${coop.botTotal}`}><i style={{ width: `${(coop.teamTotal / all) * 100}%` }} /></div>
    </div>
  )
}
