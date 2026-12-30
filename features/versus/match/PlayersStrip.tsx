import { PlayerName } from '@/components/player'
import { plural } from '@/lib/mapCoverage'
import { modeRules } from '@/lib/versusModes'
import { nameOf } from '../lobby/people'
import { Face } from './Face'
import { bySeat, points, type Seat } from './seats'

/**
 * Who is still in: a row under the clock on a phone, a column on a computer. You are first, then the others from the best, and with many
 * of them it scrolls. `shot` is null while the server does not tell who has guessed.
 */
export function PlayersStrip({ phone, seats, me, startHp, gamemode, shot, used }: {
  phone: boolean
  seats: readonly Seat[]
  me: string
  startHp: number
  gamemode: string
  shot: Map<string, boolean> | null
  /** who used a power-up in this round */
  used: ReadonlySet<string>
}) {
  const rules = modeRules(gamemode)
  const order = [...seats].sort(bySeat(rules.hp)).sort((a, b) => Number(b.username === me) - Number(a.username === me))
  const best = Math.max(1, ...seats.map((p) => p.score))
  return (
    <div className={`vsb ${order.length > (phone ? 5 : 8) ? 'wp8-many' : ''}`} role="list" aria-label="Gracze">
      {order.map((p) => {
        const mine = p.username === me
        const value = rules.hp && !p.eliminated ? p.hp : p.score
        const done = shot?.get(p.username)
        const state = p.eliminated
          ? rules.key === 'sudden_death' ? 'widz' : 'odpadł'
          : p.disconnected ? 'bez sieci'
          : done === undefined ? (p.isBot ? 'bot' : '')
          : done ? 'strzał oddany' : mine ? 'myślisz' : 'myśli'
        const said = [
          mine ? 'Ty' : nameOf(p),
          p.isBot && 'bot',
          rules.teams && p.team && `klasa ${p.team}`,
          rules.hp && !p.eliminated ? `${p.hp} HP` : `${p.score} ${plural(p.score, 'punkt', 'punkty', 'punktów')}`,
          state,
          used.has(p.username) && 'użyty power-up',
        ].filter(Boolean).join(', ')
        return (
          <div key={p.username} role="listitem" aria-label={said} className={`vp ${mine ? 'me' : ''} ${rules.hp && !p.eliminated && p.hp < startHp / 4 ? 'low' : ''} ${done ? 'done' : ''} ${p.eliminated ? 'wp8-out' : ''} ${p.disconnected ? 'wp8-gone' : ''}`}>
            <Face p={p} size={30} tight />
            <span className="vpn">
              <b>{mine ? 'Ty' : <PlayerName name={nameOf(p)} nameEffect={p.nameEffect} fontName={p.fontName} />}</b>
              <span className="hpb"><i style={{ width: `${Math.max(0, Math.min(100, (value / (rules.hp && !p.eliminated ? Math.max(1, startHp) : best)) * 100))}%` }} /></span>
            </span>
            <u>{points(value)}</u>
            {state && <em>{state}</em>}
            {rules.teams && p.team && <span aria-hidden className="wp8-team">{p.team}</span>}
            {used.has(p.username) && <span aria-hidden className="ic ic-bolt wp8-usedup" />}
          </div>
        )
      })}
    </div>
  )
}
