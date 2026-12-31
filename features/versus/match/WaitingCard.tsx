import type { PlacedPin } from '@/features/game/mapViewMemory'
import { floorLabel } from '@/lib/constants'
import { nameOf } from '../lobby/people'
import { Face } from './Face'
import { PlanPicture } from './PlanPicture'
import { clock, type Seat } from './seats'

/** Your shot is in, or you are out and only watch: where you aimed, who is still thinking, and when the round closes at the latest. */
export function WaitingCard({ pin, seats, shot, left, late, spectating, username }: {
  /** where you shot; null when this page did not see it (a reload) */
  pin: PlacedPin | null
  seats: readonly Seat[]
  shot: Map<string, boolean> | null
  left: number | null
  /** the shot came after your time was up */
  late: boolean
  spectating: boolean
  username: string
}) {
  const playing = seats.filter((p) => !p.eliminated)
  const done = shot ? [...shot.values()].filter(Boolean).length : 0
  const title = spectating
    ? 'Odpadłeś, oglądasz jako widz'
    : late ? 'Czas minął, ten strzał się nie liczy'
    : `Strzał oddany. Czekamy na ${seats.length > 2 ? 'resztę' : 'przeciwnika'}`
  const facts = [
    shot ? `Oddali: ${done} z ${playing.length}` : spectating && `W grze: ${playing.length} z ${seats.length}`,
    left === null ? 'runda zamknie się, gdy strzelą wszyscy' : left > 0 ? `runda zamknie się najpóźniej za ${clock(left)}` : 'runda zaraz się zamknie',
  ].filter(Boolean).join(' · ')
  return (
    <div className="vwait">
      {pin && !spectating && <PlanPicture building={pin.building} floor={pin.floor} pin={pin} label={`Twój strzał na planie ${floorLabel(pin.building, pin.floor)}`} />}
      <div className="gg-grow">
        <b role="status">{title}</b>
        <small>{facts}</small>
        {shot && (
          <div className="vwho" role="list" aria-label="Kto już strzelił">
            {playing.map((p) => {
              const fin = shot.get(p.username)
              return <span key={p.username} role="listitem" className={fin ? 'w-ok' : 'w-th'} aria-label={`${p.username === username ? 'Ty' : nameOf(p)}: ${fin ? 'strzał oddany' : 'jeszcze myśli'}`}><Face p={p} size={34} tight /><i aria-hidden /></span>
            })}
          </div>
        )}
      </div>
    </div>
  )
}
