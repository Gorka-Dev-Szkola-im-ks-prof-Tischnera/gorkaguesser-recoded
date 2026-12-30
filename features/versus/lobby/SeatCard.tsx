import { PlayerName } from '@/components/player/PlayerName'
import { PlayerTag } from '@/components/player/PlayerTag'
import { cosmeticsFromSeat } from '@/lib/playerCosmetics'
import { faceOf } from '@/lib/redesign/faces'
import type { VersusPlayer } from '@/lib/versusTypes'
import { Face } from '../match/Face'
import { nameOf } from './people'

interface Props {
  p: VersusPlayer
  me: boolean
  host: boolean
  /** muted on this device */
  muted: boolean
  /** "Klasa na klasę": say it when somebody has none yet, the others sit under the name of theirs */
  teams: boolean
  /** what can be done about this player; nothing for yourself and for bots */
  onOpen?: () => void
}

/** Somebody in the room, with everything they wear. */
export function SeatCard({ p, me, host, muted, teams, onOpen }: Props) {
  const name = nameOf(p)
  const state = p.disconnected ? 'Rozłączony' : p.ready ? 'Gotowy' : 'Czeka…'
  const card = (
    <>
      {p.frameEffect ? <Face p={p} size={60} /> : <span aria-hidden className="pav" style={{ backgroundImage: `url("${faceOf(p.avatarUrl, p.username)}")` }} />}
      <b className="cut1"><PlayerName name={name} nameEffect={p.nameEffect} fontName={p.fontName} /></b>
      {!p.isBot && <PlayerTag title={cosmeticsFromSeat(p).title} />}
      <small>{line(p, me, muted, teams)}</small>
    </>
  )
  return (
    <div className="pcw">
      {onOpen
        ? <button type="button" className={`pc wp7-seat ${p.ready ? 'ready' : ''}`} data-sfx="open" aria-haspopup="dialog" aria-label={`${name}, ${state.toLowerCase()}. Co można zrobić`} onClick={onOpen}>{card}<i aria-hidden className="wp7-dots">•••</i></button>
        : <div className={`pc ${p.ready ? 'ready' : ''}`}>{card}</div>}
      <span className={`rdy ${p.ready && !p.disconnected ? '' : 'wait'}`}>{state}</span>
      {host && <span className="hostb" role="img" aria-label="Host pokoju"><b>HOST</b></span>}
    </div>
  )
}

function line(p: VersusPlayer, me: boolean, muted: boolean, teams: boolean): string {
  // A bot's title is what it says about itself, not a tag.
  if (p.isBot) return p.title ?? 'Bot'
  if (teams && !p.team) return me ? 'Wybierz klasę' : 'Wybiera klasę'
  return me ? 'Ty' : muted ? 'Wyciszony' : 'Gracz'
}
