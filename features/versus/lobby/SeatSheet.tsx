import { useState } from 'react'
import Link from 'next/link'
import { PlayerName } from '@/components/player/PlayerName'
import { PlayerTag } from '@/components/player/PlayerTag'
import { Btn, Sheet } from '@/components/redesign/ui'
import { cosmeticsFromSeat } from '@/lib/playerCosmetics'
import type { VersusPlayer } from '@/lib/versusTypes'
import { Face } from '../match/Face'
import { nameOf } from './people'

/** One player of the room and what can be done about them: quiet on this device for everybody, quiet for the room and out of the room for the host, a ban for the staff. */
export function SeatSheet({ p, muted, isHost, isStaff, onLocalMute, onMute, onKick, onBan, onClose }: {
  p: VersusPlayer
  muted: boolean
  isHost: boolean
  isStaff: boolean
  onLocalMute: () => void
  onMute: () => void
  onKick: () => void
  onBan: () => void
  onClose: () => void
}) {
  const name = nameOf(p)
  const act = (go: () => void) => () => {
    go()
    onClose()
  }
  return (
    <Sheet name={name} note={p.disconnected ? 'Rozłączony, miejsce jeszcze czeka' : p.ready ? 'Gotowy do gry' : 'Jeszcze nie jest gotowy'} onClose={onClose} width={520}>
      <div className="wp7-wide wp7-who2">
        <Face p={p} size={64} />
        <span className="gg-grow"><b><PlayerName name={name} nameEffect={p.nameEffect} fontName={p.fontName} /></b><PlayerTag title={cosmeticsFromSeat(p).title} /></span>
        <Link href={`/profile/${encodeURIComponent(p.username)}`} className="lnk">Profil</Link>
      </div>
      <div className="set wp7-wide"><span className="gg-grow"><b>Wycisz u siebie</b><p>Nie zobaczysz wiadomości tego gracza. Nikt się o tym nie dowie.</p></span><button type="button" className={`tog ${muted ? 'on' : ''}`} role="switch" aria-checked={muted} aria-label={`Wycisz u siebie: ${name}`} onClick={onLocalMute}><i /></button></div>
      {isHost && <div className="set wp7-wide"><span className="gg-grow"><b>Wycisz dla wszystkich</b><p>Do końca tego pokoju nikt nie przeczyta, co pisze. Tego nie cofniesz.</p></span><Btn tone="k" small onClick={act(onMute)}>Wycisz</Btn></div>}
      {isHost && <div className="set wp7-wide"><span className="gg-grow"><b>Wyrzuć z pokoju</b><p>Miejsce się zwolni. Kto ma kod, może wrócić.</p></span><Btn tone="k" small onClick={act(onKick)}>Wyrzuć</Btn></div>}
      {isStaff && <div className="set wp7-wide"><span className="gg-grow"><b>Zablokuj konto</b><p>Dla obsługi gry: gracz nie zaloguje się, dopóki ktoś nie zdejmie blokady.</p></span><Btn tone="k" small onClick={onBan}>Zablokuj…</Btn></div>}
    </Sheet>
  )
}

/** A block has no end of its own (app/api/moderate/users/[id]/ban), so it asks for the reason that the player will read. */
export function BanSheet({ p, onBan, onClose }: { p: VersusPlayer; /** resolves to true once it is done */ onBan: (reason: string) => Promise<boolean>; onClose: () => void }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const said = reason.trim()
  const go = async () => {
    if (!said || busy) return
    setBusy(true)
    const done = await onBan(said)
    setBusy(false)
    if (done) onClose()
  }
  return (
    <Sheet name={`Zablokować: ${nameOf(p)}?`} note="Blokada całego konta, do odwołania" onClose={onClose} width={520} footer={<><small>Zdejmiesz ją w panelu admina.</small><Btn tone="k" off={!said || busy} onClick={() => void go()}>{busy ? 'Blokuję…' : 'Zablokuj konto'}</Btn></>}>
      <label className="wp7-wide wp7-reason"><small className="optk">Powód, gracz go przeczyta</small><textarea data-focus value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} rows={3} placeholder="Np. wulgaryzmy na czacie mimo ostrzeżenia" /></label>
    </Sheet>
  )
}
