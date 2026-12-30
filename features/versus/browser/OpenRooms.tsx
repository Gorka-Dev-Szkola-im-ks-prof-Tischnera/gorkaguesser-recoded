'use client'

import { useState, type CSSProperties } from 'react'
import { Btn, Section } from '@/components/redesign/ui'
import { isRoomCode, readCode } from '@/features/play/room'
import { plural } from '@/lib/mapCoverage'
import { modeRules } from '@/lib/versusModes'
import { modeFace } from '../versusMeta'
import type { RoomInfo } from '../versusTypes'

/** Public rooms, and the way into a private one. */
export function OpenRooms({ rooms, loading, onRefresh, onJoin }: { /** null until the first answer */ rooms: RoomInfo[] | null; loading: boolean; onRefresh: () => void; onJoin: (code: string) => void }) {
  const [code, setCode] = useState('')
  const seated = rooms?.reduce((sum, r) => sum + r.currentPlayers, 0) ?? 0
  const note = rooms?.length ? `${rooms.length} ${plural(rooms.length, 'pokój', 'pokoje', 'pokoi')} · ${seated} ${plural(seated, 'gracz', 'graczy', 'graczy')}` : undefined
  const enter = () => {
    if (isRoomCode(code)) onJoin(code)
  }

  return (
    <section aria-label="Pokoje na żywo">
      <Section name="Pokoje na żywo" note={note}><button type="button" className={`lnk lt ${loading ? 'wait' : ''}`} aria-disabled={loading || undefined} onClick={() => !loading && onRefresh()}>{loading ? 'Sprawdzam…' : 'Odśwież'}</button></Section>
      {rooms?.length ? <div className="slist">{rooms.map((r) => <Room key={r.code} room={r} onJoin={onJoin} />)}</div> : (
        <div className="empty"><b>{rooms ? 'Nikt nie ma teraz otwartego pokoju' : 'Szukam pokoi…'}</b>{rooms && <p>Stwórz pierwszy. Prywatny znajdziesz tylko po kodzie.</p>}</div>
      )}
      <div className="coderow wp7-code">
        <label className="gg-grow"><span className="field"><input
          type="text" value={code} aria-label="Kod pokoju" placeholder="Kod pokoju, np. 3FA9C1" autoComplete="off" autoCapitalize="characters" spellCheck={false}
          onChange={(e) => setCode(readCode(e.target.value))} onKeyDown={(e) => e.key === 'Enter' && enter()}
        /></span></label>
        <Btn tone="cy" off={!isRoomCode(code)} onClick={enter}>Wejdź</Btn>
      </div>
    </section>
  )
}

function Room({ room, onJoin }: { room: RoomInfo; onJoin: (code: string) => void }) {
  const { key, label, short } = modeRules(room.gamemode)
  const face = modeFace(key)
  const name = room.name || `Pokój ${room.code}`
  const shut = room.status !== 'waiting' ? 'W grze' : room.currentPlayers >= room.maxPlayers ? 'Pełny' : null
  return (
    <div className="rww"><div className={`rw ${shut ? 'dim' : ''}`}>
      <span aria-hidden className="mgi" style={{ '--mc': face.color } as CSSProperties}><span className={`ic ${face.icon}`} /></span>
      <span className="gg-grow"><b className="wp7-cut">{name}</b><small>{label} · {short}</small></span>
      <span className="when" aria-label={`Miejsca: ${room.currentPlayers} z ${room.maxPlayers}`}>{room.currentPlayers}/{room.maxPlayers}</span>
      {shut ? <span className="btn sm off" role="note">{shut}</span> : <button type="button" className="btn sm y" aria-label={`Dołącz do: ${name}`} onClick={() => onJoin(room.code)}>Dołącz</button>}
    </div></div>
  )
}
