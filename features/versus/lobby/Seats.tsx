import type { ReactNode } from 'react'
import { WordArt } from '@/components/redesign/WordArt'
import { plural } from '@/lib/mapCoverage'
import { modeRules } from '@/lib/versusModes'
import type { RoomState, VersusPlayer } from '@/lib/versusTypes'
import { SeatCard } from './SeatCard'
import { bonuses, groupByTeam } from './people'

interface Props {
  room: RoomState
  username: string
  phone: boolean
  muted: ReadonlySet<string>
  onOpen: (username: string) => void
  /** what a free seat says, and what can be done about it */
  empty: { text: string; button: string; go: () => void }
}

/** Who sits in the room, the free seats, and what the crowd pays. Classes stand apart in "Klasa na klasę", Węglarz across from the team in "Razem na Węglarza", and two people face each other. */
export function Seats({ room, username, phone, muted, onOpen, empty }: Props) {
  const { teams, coop } = modeRules(room.settings.gamemode)
  const people = room.players.filter((p) => !(coop && p.isBot))
  const bots = room.players.filter((p) => coop && p.isBot)
  const free = Math.max(0, room.settings.maxPlayers - people.length)
  const duo = room.settings.maxPlayers === 2 && people.length <= 2
  const shown = freeCards(people.length, free, phone)

  const seat = (p: VersusPlayer) => <SeatCard key={p.username} p={p} me={p.username === username} host={p.username === room.hostUsername} muted={muted.has(p.username)} teams={teams} onOpen={p.username === username || p.isBot ? undefined : () => onOpen(p.username)} />
  const empties = Array.from({ length: shown }, (_, k) => (
    <div key={`free-${k}`} className="pcw void"><div className="pc empty">
      <small>{k === shown - 1 && free > shown ? `I jeszcze ${free - shown} ${plural(free - shown, 'wolne', 'wolne', 'wolnych')}` : empty.text}</small>
      <button type="button" className="btn c sm" data-sfx="open" onClick={empty.go}>{empty.button}</button>
    </div></div>
  ))

  if (teams)
    return (
      <>
        {groupByTeam(people).map((g) => <Group key={g.team ?? '-'} name={`${g.team ? `Klasa ${g.team}` : 'Jeszcze bez klasy'} · ${g.players.length} ${plural(g.players.length, 'osoba', 'osoby', 'osób')}`}>{g.players.map(seat)}</Group>)}
        {shown > 0 && <Group name="Wolne miejsca">{empties}</Group>}
        <Extra room={room} more={room.kind === 'custom' && free > 0} />
      </>
    )
  return (
    <>
      <div className={`seats ${duo ? 'wp7-duo' : ''}`}>
        {people.map(seat)}
        {empties}
        {duo && <span aria-hidden className="wp7-vs"><WordArt text="VS" max={phone ? 34 : 48} tones={['c3', 'c2']} /></span>}
      </div>
      {bots.length > 0 && <Group name="Przeciwnik drużyny">{bots.map(seat)}</Group>}
      <Extra room={room} more={room.kind === 'custom' && free > 0} />
    </>
  )
}

function Group({ name, children }: { name: string; children: ReactNode }) {
  return <div role="group" aria-label={name}><p className="optl wp7-group">{name}</p><div className="seats">{children}</div></div>
}

/** How many empty cards to draw: enough to fill the rows of a small room, one row's worth at most in a big one. */
function freeCards(people: number, free: number, phone: boolean): number {
  const [cols, least] = phone ? [2, 4] : [3, 6]
  const cards = Math.max(least, Math.ceil((people + Math.min(1, free)) / cols) * cols)
  return Math.min(free, cards - people)
}

function Extra({ room, more }: { room: RoomState; /** somebody can still come */ more: boolean }) {
  const { xp, coins, gems, winners } = bonuses(room)
  return (
    <p className="wp7-extra">
      {xp > 0 && <span>+{xp}% XP</span>}
      {coins > 0 && <span>+{coins}% monet</span>}
      {gems > 0 && <span>+{gems}% diamentów</span>}
      {winners > 0 && <span>+{winners}% diamentów dla zwycięzców</span>}
      {more && <small>Każda kolejna osoba to +10% XP dla wszystkich.</small>}
    </p>
  )
}
