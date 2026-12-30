import { useState } from 'react'
import { QrCode } from '@/app/(app)/znajomi/QrCode'
import { PlayerName } from '@/components/player/PlayerName'
import { sendInvite } from '@/components/realtime/actions'
import { useOnlineList } from '@/components/realtime/usePresence'
import { Btn, Sheet } from '@/components/redesign/ui'
import { plural } from '@/lib/mapCoverage'
import { PRESENCE_LABELS, type OnlineListEntry } from '@/lib/socket/realtimeContract'
import { Face } from '../match/Face'

interface Props {
  code: string
  link: string
  free: number
  isPrivate: boolean
  copied: boolean
  onCopy: () => void
  onClose: () => void
}

/** Every way into this room: the link, the code to read out loud, the QR for whoever sits next to you, and the people who are in the game right now. */
export function InviteSheet({ code, link, free, isPrivate, copied, onCopy, onClose }: Props) {
  const { data, failed, refresh } = useOnlineList(true, { recent: true })
  const seen = new Set<number>()
  const people = data ? [...data.friends, ...data.recent, ...data.others].filter((p) => p.canInvite && !seen.has(p.player.id) && seen.add(p.player.id)) : []
  return (
    <Sheet name="Zaproś do pokoju" note={`${free} ${plural(free, 'wolne miejsce', 'wolne miejsca', 'wolnych miejsc')} · ${isPrivate ? 'pokój prywatny, wejście tylko z kodem' : 'pokój widać też na liście pokoi'}`} onClose={onClose}>
      <div className="setg wp7-flat">
        <small className="optk">Link i kod</small>
        <div className="linkbox"><span>{link}</span><Btn tone="y" small className="wp7-copy" data-sfx="none" onClick={onCopy}>{copied ? 'Skopiowano!' : 'Kopiuj link'}</Btn></div>
        <div className="wp7-qr">
          <QrCode value={link} size={150} label={`Kod QR do pokoju ${code}`} />
          <p><b className="wp7-big">{code}</b>Kto siedzi obok, skanuje kod. Kto ma otwartą grę, wpisuje te sześć znaków w Versus.</p>
        </div>
      </div>
      <div className="setg wp7-flat">
        <small className="optk">Kto jest teraz w grze</small>
        {people.length > 0 ? <div className="wp7-people">{people.map((p) => <Invitee key={p.player.id} who={p} code={code} />)}</div>
          : data ? <p className="wp7-note">Nikt z Twoich znajomych ani ostatnich rywali nie może teraz dołączyć. Skopiuj link i wyślij go sam.</p>
          : failed ? <p className="wp7-note">Nie udało się pobrać listy. Sprawdź połączenie. <button type="button" className="lnk" onClick={refresh}>Spróbuj jeszcze raz</button></p>
          : <p className="wp7-note" role="status">Sprawdzam, kto jest w grze…</p>}
      </div>
    </Sheet>
  )
}

function Invitee({ who: { player, status, friend }, code }: { who: OnlineListEntry; code: string }) {
  const [sent, setSent] = useState<'no' | 'busy' | 'yes'>('no')
  const invite = async () => {
    if (sent !== 'no') return
    setSent('busy')
    const res = await sendInvite(player.id, code)
    setSent(res?.ok ? 'yes' : 'no')
  }
  return (
    <div className="rw">
      <Face p={{ username: player.username, avatarUrl: player.avatarUrl, frameEffect: player.cosmetics.frameEffect }} size={44} />
      <span className="gg-grow">
        <b><PlayerName name={player.displayName} nameEffect={player.cosmetics.nameEffect} fontName={player.cosmetics.fontName} /></b>
        <small>{friend ? 'Z Twojej ekipy · ' : ''}{PRESENCE_LABELS[status]}</small>
      </span>
      <Btn small tone={sent === 'yes' ? 'l' : undefined} off={sent !== 'no'} data-sfx="none" aria-label={sent === 'yes' ? `Zaproszenie wysłane: ${player.displayName}` : `Zaproś: ${player.displayName}`} onClick={() => void invite()}>{sent === 'yes' ? 'Wysłane' : 'Zaproś'}</Btn>
    </div>
  )
}
