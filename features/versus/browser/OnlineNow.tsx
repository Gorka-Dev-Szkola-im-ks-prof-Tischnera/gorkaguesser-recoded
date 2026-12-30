'use client'

import { useState } from 'react'
import { cancelChallenge, sendChallenge } from '@/components/realtime/actions'
import { useRealtimeStore } from '@/components/realtime/realtimeStore'
import { useOnlineList } from '@/components/realtime/usePresence'
import { PlayerName } from '@/components/player/PlayerName'
import { Btn, Section } from '@/components/redesign/ui'
import { plural } from '@/lib/mapCoverage'
import { sfx } from '@/lib/redesign/sfx'
import { PRESENCE_LABELS, type OnlineListEntry } from '@/lib/socket/realtimeContract'
import { Face } from '../match/Face'

/** More than this and the rest hides behind a button: the queue next to it is the shorter way to a match. */
const SHOWN = 4

/** Who could play right now: friends first. One tap challenges a person or walks into a friend's open room. */
export function OnlineNow({ onJoin, onCrew, onBots }: { onJoin: (code: string) => void; onCrew: () => void; onBots: () => void }) {
  const { data, failed, refresh } = useOnlineList(true)
  const [all, setAll] = useState(false)
  const people = data ? [...data.friends, ...data.others] : []
  const count = data?.count ?? 0
  const note = data ? `${count} ${plural(count, 'osoba', 'osoby', 'osób')} razem z Tobą` : undefined

  return (
    <section aria-label="Teraz online">
      <Section name="Teraz online" note={note} />
      {people.length > 0 ? (
        <>
          <div className="slist">
            {(all ? people : people.slice(0, SHOWN)).map((p) => <Person key={p.player.id} who={p} myRoom={data?.myRoom ?? null} onJoin={onJoin} />)}
            {people.length > SHOWN && !all && <button type="button" className="lnk lt" onClick={() => setAll(true)}>Pokaż wszystkich ({people.length})</button>}
          </div>
          <div className="rww wp7-crew"><div className="set"><span className="gg-grow"><b>Kogoś brakuje?</b><p>Wyślij swój link. Gdy ktoś się z niego wkręci, nagrodę dostajecie oboje.</p></span><Btn tone="c" small data-sfx="open" onClick={onCrew}>Mój link</Btn></div></div>
        </>
      ) : (
        <div className="rww wp7-row"><div className="card2">
          {data ? (
            <>
              <h2>Nikogo teraz nie ma</h2>
              <p>Jesteś w grze sam. Zagraj z botem ze swojego poziomu albo podeślij ekipie link.</p>
              <div className="cta"><Btn tone="y" onClick={onCrew}>Zawołaj ekipę</Btn><button type="button" className="lnk" onClick={onBots}>Graj z botem</button></div>
            </>
          ) : failed ? (
            <>
              <h2>Nie wiem, kto jest w grze</h2>
              <p>Nie udało się pobrać listy. Sprawdź połączenie.</p>
              <div className="cta"><Btn tone="c" small onClick={refresh}>Spróbuj jeszcze raz</Btn></div>
            </>
          ) : <p role="status">Sprawdzam, kto jest w grze…</p>}
        </div></div>
      )}
    </section>
  )
}

function Person({ who, myRoom, onJoin }: { who: OnlineListEntry; myRoom: string | null; onJoin: (code: string) => void }) {
  const { player, status, friend } = who
  const challenge = useRealtimeStore((s) => s.outgoing.find((c) => c.to.id === player.id)?.id)
  const [busy, setBusy] = useState(false)
  const room = friend && status === 'lobby' && !myRoom ? who.room : null

  const send = async () => {
    if (busy) return
    setBusy(true)
    // what it sounds like comes with the card that waits for the answer, or with the line on the tape
    await sendChallenge(player.id)
    setBusy(false)
  }
  const takeBack = async () => {
    if (challenge && (await cancelChallenge(challenge))?.ok) sfx.play('close')
  }

  return (
    <div className="rww"><div className={`rw ${challenge ? 'mine' : ''}`}>
      <Face p={{ username: player.username, avatarUrl: player.avatarUrl, frameEffect: player.cosmetics.frameEffect }} size={44} />
      <span className="gg-grow">
        <b><PlayerName name={player.displayName} nameEffect={player.cosmetics.nameEffect} fontName={player.cosmetics.fontName} /></b>
        <small>{challenge ? 'Wyzwanie wysłane · czeka na odpowiedź' : `${friend ? 'Z Twojej ekipy · ' : ''}${PRESENCE_LABELS[status]}`}</small>
      </span>
      {!challenge && <span className="when">Poz. {player.level}</span>}
      {challenge ? <button type="button" className="btn sm c" data-sfx="none" aria-label={`Cofnij wyzwanie dla: ${player.displayName}`} onClick={takeBack}>Cofnij</button>
        : room ? <button type="button" className="btn sm l" aria-label={`Dołącz do pokoju: ${player.displayName}`} onClick={() => onJoin(room)}>Dołącz</button>
        : who.canChallenge && status !== 'game' ? <button type="button" className="btn sm" data-sfx="none" aria-disabled={busy || undefined} aria-label={`Wyzwij: ${player.displayName}`} onClick={send}>Wyzwij</button>
        : null}
    </div></div>
  )
}
