import { Btn, Sheet } from '@/components/redesign/ui'
import { BOT_ROSTER } from '@/lib/bots/roster'
import { MODE_RULES } from '@/lib/versusModes'
import type { RoomSettings } from '@/lib/versusTypes'

/** The two ways to play with a bot from a room: the whole room against Węglarz, or a rated match one on one, which is a room of its own. */
export function BotsSheet({ settings, isHost, onTeamUp, onLadder, onClose }: { settings: RoomSettings; isHost: boolean; /** switches the room, or asks the host to */ onTeamUp: () => void; onLadder: () => void; onClose: () => void }) {
  const { label, rule, minPlayers } = MODE_RULES.coop
  const already = settings.gamemode === 'coop'
  return (
    <Sheet name="Zagraj z botem" note="W tym pokoju albo sam na sam" onClose={onClose} width={560}>
      <div className="setg wp7-flat wp7-wide">
        <small className="optk">Cały pokój<em>{label}</em></small>
        <p className="wp7-note">{rule} Potrzeba co najmniej {minPlayers - 1} osób.</p>
        <div className="cta"><Btn tone="y" off={already} onClick={already ? undefined : () => { onTeamUp(); onClose() }}>{already ? 'Już w to gracie' : isHost ? 'Gramy na Węglarza' : 'Zaproponuj hostowi'}</Btn></div>
      </div>
      <div className="setg wp7-wide">
        <small className="optk">Ty kontra bot<em>rankingowy, zmienia ELO</em></small>
        <p className="wp7-note">{BOT_ROSTER.length} przeciwników, od łagodnych po bezlitosnych. To osobny mecz, więc wychodzisz z tego pokoju.</p>
        <div className="cta"><Btn tone="cy" onClick={onLadder}>Wybierz przeciwnika</Btn></div>
      </div>
    </Sheet>
  )
}
