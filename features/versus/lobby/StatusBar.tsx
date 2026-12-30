import { plural } from '@/lib/mapCoverage'
import { LOBBY_COUNTDOWN_MS, type RoomState } from '@/lib/versusTypes'
import type { LobbyState } from './people'

/** What the lobby is waiting for, in one line. The clock ticks next to the text and not in it, so a screen reader hears each state once. */
export function StatusBar({ room, state, secs, meReady }: { room: RoomState; state: LobbyState; /** of the countdown that is on */ secs: number | null; meReady: boolean }) {
  const { big, text } = say(room, state, secs, meReady)
  return (
    <div className={`statusbar ${state.all ? 'all' : ''}`}><b aria-hidden>{big}</b><span role="status">{text}</span></div>
  )
}

function say(room: RoomState, { seated, ready, missing, all }: LobbyState, secs: number | null, meReady: boolean): { big: string; text: string } {
  if (missing && room.kind === 'quick') return { big: '1/2', text: 'Rywal wyszedł. Nikt nowy tu nie trafi, więc szukaj dalej.' }
  if (missing) return { big: `${seated}/${seated + missing}`, text: `Brakuje jeszcze ${missing} ${plural(missing, 'osoby', 'osób', 'osób')}, żeby zacząć.` }
  if (room.startBlocker) return { big: '!', text: room.startBlocker }
  if (all) return { big: 'START', text: 'Wszyscy gotowi, startujemy.' }
  if (secs !== null) return { big: `0:${String(secs).padStart(2, '0')}`, text: `Gra ruszy po odliczaniu albo od razu, gdy wszyscy będą gotowi.${meReady ? '' : ' Zagrasz też bez kliknięcia.'}` }
  if (room.kind === 'bot') return { big: `${ready}/${seated}`, text: 'Bot już czeka. Kliknij GOTOWY i gracie.' }
  return { big: `${ready}/${seated}`, text: `Gdy dwie osoby są gotowe, rusza ${LOBBY_COUNTDOWN_MS / 1000}-sekundowe odliczanie. Gdy gotowi są wszyscy, start jest od razu.` }
}
