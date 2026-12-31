'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Ask, Dialog, Failed, Field, Loading, Note, Pill } from '@/features/admin/parts'
import { send } from '@/features/admin/send'
import { useDo } from '@/features/admin/useDo'
import { useGet } from '@/features/admin/useGet'
import { longDay, moment } from '@/features/admin/when'
import { count, many } from '@/features/admin/words'
import { BOT_SIGNAL_LABEL } from '@/lib/botSignals'
import type { BotFlag } from './AntiCheatTab'

/** Why a player was flagged, and the ban for botting. */
export function BotCard({ flag, startWithBan, now, onBan, onClose }: { flag: BotFlag; startWithBan: boolean; now: string; onBan: () => void; onClose: () => void }) {
  const { user } = flag
  const [banning, setBanning] = useState(startWithBan)
  const [banned, setBanned] = useState(user.isBanned)
  const { busy, note, run } = useDo<'ban'>()

  const ban = async (reason: string) => {
    const done = await run('ban', () => send<{ banned: string[] }>(`/api/moderate/users/${user.id}/bot-ban`, 'POST', { reason }), (d) => `Zbanowano: ${d.banned.join(', ')}.`)
    if (!done) return
    setBanning(false)
    setBanned(true)
    onBan()
  }

  return (
    <Dialog name={user.username} note={flag.severity === 'high' ? 'Mocne sygnały. Punkty dla klasy z tych gier czekają na decyzję.' : 'Do sprawdzenia. Punkty dla klasy liczą się normalnie.'} onClose={onClose}>
      <div className="kv">
        <span>Klasa</span><span>{user.clan ?? 'bez klasy'}</span>
        <span>Gry</span><span>{count(user.gamesPlayed)}</span>
        <span>Konto od</span><span>{longDay(user.createdAt)}</span>
        <span>Złapany</span><span>{many(flag.hits, 'raz', 'razy', 'razy')}, ostatnio {moment(flag.lastSeenAt, now)}</span>
      </div>
      <div className="grp">
        <b>Sygnały</b>
        {flag.signals.map((s, k) => (
          <div key={k} className="wp13-signal">
            <div className="row2"><b>{BOT_SIGNAL_LABEL[s.kind] ?? s.kind}</b><Pill tone={s.severity === 'high' ? 'bad' : 'w2'}>{s.severity === 'high' ? 'mocny' : 'do sprawdzenia'}</Pill><small className="wp13-quiet">{moment(s.at, now)}{s.sessionId ? `, gra ${s.sessionId}` : ''}</small></div>
            <p>{s.detail}</p>
          </div>
        ))}
      </div>
      <div className="grp row2">
        <Link className="b g" href={`/profile/${encodeURIComponent(user.username)}`} target="_blank">Profil w grze</Link>
        {!banned && <button type="button" className="b g" aria-expanded={banning} onClick={() => setBanning(!banning)}>Ban za botowanie</button>}
      </div>
      {banning && !banned && <BanQuestion user={user} busy={busy !== null} onYes={ban} onNo={() => setBanning(false)} />}
      <Note note={note} />
    </Dialog>
  )
}

interface Reach {
  linked: { username: string; isBanned: boolean; staff: boolean }[]
}

/** Names every account the ban takes along: the ones a moderator has confirmed as the same person. */
function BanQuestion({ user, busy, onYes, onNo }: { user: BotFlag['user']; busy: boolean; onYes: (reason: string) => void; onNo: () => void }) {
  const { data, error, reload } = useGet<Reach>(`/api/moderate/users/${user.id}/bot-ban`)
  const [reason, setReason] = useState('')
  if (error) return <Failed text={error} onRetry={reload} />
  if (!data) return <Loading what="Sprawdzam powiązane konta…" />
  const others = data.linked.filter((x) => !x.staff).map((x) => x.username)
  const text = others.length
    ? `Zbanować ${user.username} i konta, które są tą samą osobą: ${others.join(', ')}? Stracą punkty dla klasy z tego sezonu i wypadną z niej.`
    : `Zbanować ${user.username}? Straci punkty dla klasy z tego sezonu i z niej wypadnie. Żadne inne konto nie jest z nim powiązane.`
  return (
    <Ask text={text} yes={others.length ? 'Tak, zbanuj wszystkie' : 'Tak, zbanuj'} busy={busy} off={reason.trim().length < 3} onYes={() => onYes(reason.trim())} onNo={onNo}>
      {data.linked.some((x) => x.staff) && <p className="wp13-quiet">Powiązane konta moderatorów i adminów zostają nietknięte.</p>}
      <Field name="Co wykazało botowanie, gracz to zobaczy" wide><input className="inp" type="text" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="np. 40 gier na godzinę bez przerwy" /></Field>
    </Ask>
  )
}
