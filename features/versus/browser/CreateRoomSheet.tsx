'use client'

import { useState } from 'react'
import { Btn, Sheet } from '@/components/redesign/ui'
import { modeRule } from '@/lib/versusModes'
import { RoomForm } from '../lobby/RoomForm'
import { useRounds } from '../lobby/SettingsSheet'
import type { RoomDraft, RoomFormValues } from '../lobby/roomForm'

/** A new room with everything set before anybody comes in: its name, whether it is on the list, and all the settings. */
export function CreateRoomSheet({ start, busy, onCreate, onClose, onPowerUps }: { start: RoomDraft; busy: boolean; onCreate: (values: RoomFormValues) => void; onClose: () => void; onPowerUps: () => void }) {
  const [draft, setDraft] = useState(start)
  const [name, setName] = useState('')
  const [isPrivate, setPrivate] = useState(false)
  const { remember, enter } = useRounds(start)
  const apply = (next: RoomDraft) => {
    setDraft(next)
    remember(next)
  }
  const create = () => !busy && onCreate({ ...draft, name: name.trim() || 'Pokój', isPrivate })

  return (
    <Sheet name="Nowy pokój" note="Wszystko zmienisz też później, w pokoju" onClose={onClose} footer={<><small>{modeRule(draft.gamemode, draft)}</small><Btn off={busy} onClick={create}>{busy ? 'Tworzę…' : 'Stwórz pokój'}</Btn></>}>
      <RoomForm
        draft={draft}
        role="host"
        put={(patch) => apply({ ...draft, ...patch })}
        pickMode={(mode) => apply(enter(draft, mode))}
        onPowerUps={onPowerUps}
        top={
          <div className="wp7-wide wp7-newroom">
            <label className="setg gg-grow"><small className="optk">Nazwa pokoju</small><span className="field"><input type="text" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && create()} maxLength={32} placeholder="Górka ze znajomymi" autoComplete="off" /></span></label>
            <div className="set"><span className="gg-grow"><b>Prywatny</b><p>Nie ma go na liście, wchodzi się po kodzie.</p></span><button type="button" className={`tog ${isPrivate ? 'on' : ''}`} role="switch" aria-checked={isPrivate} aria-label="Pokój prywatny, tylko po kodzie" onClick={() => setPrivate(!isPrivate)}><i /></button></div>
          </div>
        }
      />
    </Sheet>
  )
}
