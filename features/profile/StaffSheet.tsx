'use client'

import { useState } from 'react'
import { say } from '@/components/redesign/app/say'
import { Btn, BtnLink, Sheet } from '@/components/redesign/ui'
import { Choice, radio, radioKeys } from '@/features/versus/Choice'
import { CHAT_MUTE_OPTIONS, formatMuteUntil } from '@/lib/chatMute'
import type { PublicProfileAnswer } from '@/lib/profileSocialTypes'
import { sfx } from '@/lib/redesign/sfx'
import { call } from './api'

/** Three warnings and the account closes itself (POST /api/moderate/users/[id]/warn). */
const WARNINGS = 3
const REASON_MAX = 500
const TIMES = CHAT_MUTE_OPTIONS.map((o) => ({ value: o.minutes, name: o.label }))

type Act = 'warn' | 'mute' | 'ban' | 'remove-avatar' | 'remove-banner'
interface Done {
  warnCount?: number
  isBanned?: boolean
  mutedUntil?: string | null
}

/** What each of them does, said before it is done: the player hears of it at once, with the reason. */
const ACTS: readonly { id: Act; name: string; yes: string; about: string; reason?: true }[] = [
  { id: 'warn', name: 'Ostrzeż', yes: 'Daj ostrzeżenie', about: `Gracz dostanie powiadomienie z powodem. Po ${WARNINGS} ostrzeżeniach konto blokuje się samo.`, reason: true },
  { id: 'mute', name: 'Wycisz czat', yes: 'Wycisz', about: 'Gra dalej, ale nic nie napisze na czacie.', reason: true },
  { id: 'ban', name: 'Zbanuj', yes: 'Zbanuj', about: 'Wyleci z gry i zobaczy stronę z powodem. Bana zdejmiesz tylko w panelu.', reason: true },
  { id: 'remove-avatar', name: 'Usuń avatar', yes: 'Usuń avatar', about: 'Wróci domyślny. Tego zdjęcia nie da się przywrócić.' },
  { id: 'remove-banner', name: 'Usuń cover', yes: 'Usuń cover', about: 'Wróci cover z motywu. Tego obrazka nie da się przywrócić.' },
]

/** The moderators' tools on a profile. The panel has the rest: who has been banned or muted, and the way back. */
export function StaffSheet({ who, byAdmin, onDone, onClose }: { who: PublicProfileAnswer; /** the one who looks is an admin */ byAdmin: boolean; /** the profile looks different now */ onDone: () => void; onClose: () => void }) {
  const [act, setAct] = useState<Act | null>(null)
  const [reason, setReason] = useState('')
  const [minutes, setMinutes] = useState<number>(CHAT_MUTE_OPTIONS[1].minutes)
  const [busy, setBusy] = useState(false)
  const [no, setNo] = useState<string | null>(null)
  const { username } = who
  const chosen = ACTS.find((a) => a.id === act)
  const acts = ACTS.filter((a) => (a.id === 'remove-avatar' ? who.avatarUrl : a.id === 'remove-banner' ? who.bannerUrl : true))

  const refuse = (why: string) => {
    sfx.play('nope')
    setNo(why)
  }
  const send = async (path: string, body: object | undefined, said: (done: Done) => string) => {
    if (busy) return
    setBusy(true)
    const answer = await call<Done>('POST', `/api/moderate/users/${who.id}/${path}`, body)
    setBusy(false)
    if (!answer.ok) return refuse(answer.error)
    onClose()
    say(said(answer.data))
    onDone()
  }
  const go = () => {
    if (!chosen) return
    if (chosen.reason && !reason.trim()) return refuse('Napisz powód. Gracz go zobaczy.')
    const body = chosen.id === 'mute' ? { minutes, reason: reason.trim() } : chosen.reason ? { reason: reason.trim() } : undefined
    void send(chosen.id, body, (done) => {
      switch (chosen.id) {
        case 'warn': return done.isBanned ? `To ${WARNINGS}. ostrzeżenie, więc konto ${username} jest zablokowane` : `Ostrzeżenie wysłane (${done.warnCount}/${WARNINGS})`
        case 'mute': return done.mutedUntil ? `Czat zablokowany do ${formatMuteUntil(done.mutedUntil)}` : 'Czat zablokowany'
        case 'ban': return `${username}: konto zbanowane`
        case 'remove-avatar': return 'Avatar usunięty'
        default: return 'Cover usunięty'
      }
    })
  }

  return (
    <Sheet name="Moderacja" note={`@${username}`} width={560} onClose={onClose} footer={chosen ? <><small>Zapisuje się od razu.</small><Btn tone="k" off={busy} data-sfx="none" onClick={go}>{busy ? 'Chwila…' : chosen.yes}</Btn></> : <><small>Kto ma bana albo wyciszony czat, widać w panelu.</small><BtnLink tone="c" small className="wp6-ink" href={byAdmin ? `/admin?tab=użytkownicy&q=${encodeURIComponent(username)}` : '/moderate'}>Panel</BtnLink></>}>
      <div className="setg">
        <small className="optk">Co zrobić?</small>
        <div className="segx" role="radiogroup" aria-label="Co zrobić?" onKeyDown={radioKeys}>
          {acts.map((a, k) => <button key={a.id} {...radio(act === a.id, !act && k === 0)} className={act === a.id ? 'on' : ''} onClick={() => { setAct(a.id); setNo(null) }}>{a.name}</button>)}
        </div>
      </div>
      {chosen && <p className="gtxt wp6-about">{chosen.about}</p>}
      {act === 'mute' && (
        <div className="setg">
          <small className="optk">Na jak długo<em><button type="button" className="lnk" onClick={() => void send('mute', { minutes: 0 }, () => 'Blokada czatu zdjęta')}>Zdejmij blokadę</button></em></small>
          <Choice label="Na jak długo" options={TIMES} value={minutes} onPick={setMinutes} />
        </div>
      )}
      {chosen?.reason && (
        <div className="setg">
          <small className="optk">Powód<em>gracz go zobaczy</em></small>
          <span className="field area"><textarea value={reason} rows={2} maxLength={REASON_MAX} placeholder="np. obrażanie innych na czacie" aria-label="Powód, gracz go zobaczy" onChange={(e) => { setReason(e.target.value); setNo(null) }} /></span>
        </div>
      )}
      {no && <p role="alert" className="wp6-no-text">{no}</p>}
    </Sheet>
  )
}
