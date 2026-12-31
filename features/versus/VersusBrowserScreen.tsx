'use client'

import { useState } from 'react'
import { AppPage } from '@/components/redesign/app/AppPage'
import { useLayout } from '@/components/redesign/useLayout'
import type { CoopLevel, Gamemode } from '@/lib/versusTypes'
import { BotSheet } from './browser/BotSheet'
import { CreateRoomSheet } from './browser/CreateRoomSheet'
import { CrewSheet } from './browser/CrewSheet'
import { ModeDetails, ModePicker } from './browser/ModePicker'
import { OnlineNow } from './browser/OnlineNow'
import { OpenRooms } from './browser/OpenRooms'
import { QuickMatchCard, type QuickMatch } from './browser/QuickMatchCard'
import { PowerUpsSheet } from './lobby/PowerUpsSheet'
import { freshRoom, type RoomFormValues } from './lobby/roomForm'
import type { RoomInfo } from './versusTypes'

interface Props {
  quick: QuickMatch
  /** the rating against bots, null until it is known */
  elo: number | null
  /** null until the first answer */
  rooms: RoomInfo[] | null
  loadingRooms: boolean
  onRefresh: () => void
  onJoin: (code: string) => void
  creating: boolean
  onCreate: (values: RoomFormValues) => void
  onBot: (key: string, mode: Gamemode) => void
}

/** /versus: a quick match, who is online, a room of your own and the rooms that are open. */
export function VersusBrowserScreen({ quick, elo, rooms, loadingRooms, onRefresh, onJoin, creating, onCreate, onBot }: Props) {
  const { phone } = useLayout()
  const [mode, setMode] = useState<Gamemode>('standard')
  const [level, setLevel] = useState<CoopLevel>('normal')
  const [sheet, setSheet] = useState<'room' | 'crew' | { bots: Gamemode } | null>(null)
  const [powerUps, showPowerUps] = useState(false)
  const start = { ...freshRoom(mode), coopLevel: level }
  const close = () => setSheet(null)

  const details = (
    <ModeDetails
      mode={mode} level={level} busy={creating} onLevel={setLevel}
      onCreate={() => onCreate({ ...start, name: 'Pokój', isPrivate: false })}
      onSetUp={() => setSheet('room')}
      onBots={() => setSheet({ bots: mode })}
    />
  )

  return (
    <AppPage
      name="Versus" title="VERSUS" icon="ic-fist" look="me" cls="p-lobby" tape="Na żywo · do 10 graczy" max={[66, 96]}
      aside={
        <aside className="aside wp7-aside" aria-label="Wybrany tryb">
          <span aria-hidden className="stks wp7-asidet"><span className="tp">Wybrany tryb</span></span>
          {details}
        </aside>
      }
      overlay={
        <>
          {sheet === 'room' && <CreateRoomSheet start={start} busy={creating} onCreate={onCreate} onClose={close} onPowerUps={() => showPowerUps(true)} />}
          {sheet === 'crew' && <CrewSheet onClose={close} />}
          {sheet && typeof sheet === 'object' && <BotSheet elo={elo} picked={quick.offer} mode={sheet.bots} busy={quick.botBusy} onPlay={onBot} onClose={close} />}
          {powerUps && <PowerUpsSheet settings={start} onClose={() => showPowerUps(false)} />}
        </>
      }
    >
      <div className="vq2">
        <QuickMatchCard elo={elo} quick={quick} onBots={() => setSheet({ bots: 'standard' })} />
        <OnlineNow onJoin={onJoin} onCrew={() => setSheet('crew')} onBots={() => setSheet({ bots: 'standard' })} />
      </div>
      <section aria-label="Własny pokój">
        <ModePicker value={mode} onPick={setMode} />
        {phone && <div className="rww wp7-under">{details}</div>}
      </section>
      <OpenRooms rooms={rooms} loading={loadingRooms} onRefresh={onRefresh} onJoin={onJoin} />
    </AppPage>
  )
}
