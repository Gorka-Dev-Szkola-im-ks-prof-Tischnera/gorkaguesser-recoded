'use client'

import { useState } from 'react'
import { say } from '@/components/redesign/app/say'
import { Btn, Sheet } from '@/components/redesign/ui'
import { radio, radioKeys } from '@/features/versus/Choice'
import { sfx } from '@/lib/redesign/sfx'
import { call } from './api'

/** The reasons POST /api/reports knows. */
const REASONS = [
  { id: 'offensive_username', name: 'Obraźliwa nazwa' },
  { id: 'harassment', name: 'Nęka' },
  { id: 'cheating', name: 'Oszukuje' },
  { id: 'spam', name: 'Spamuje' },
  { id: 'other', name: 'Coś innego' },
] as const
const DETAILS_MAX = 500

/** Telling the moderators about somebody. The player it is about does not learn who it was. */
export function ReportSheet({ id, name, onClose }: { id: number; name: string; onClose: () => void }) {
  const [reason, setReason] = useState<(typeof REASONS)[number]['id'] | null>(null)
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)
  const [no, setNo] = useState<string | null>(null)

  const send = async () => {
    if (busy) return
    if (!reason) {
      sfx.play('nope')
      return setNo('Wybierz, o co chodzi.')
    }
    setBusy(true)
    const answer = await call('POST', '/api/reports', { reportedId: id, reason, details: details.trim() || null })
    setBusy(false)
    if (!answer.ok) {
      sfx.play('nope')
      return setNo(answer.error)
    }
    onClose()
    say('Zgłoszenie trafi do moderatorów', { sound: 'sent' })
  }

  return (
    <Sheet name="Zgłoś gracza" note={name} width={520} onClose={onClose} footer={<><small>Nie powiemy, kto zgłosił.</small><Btn tone="k" off={busy} data-sfx="none" onClick={() => void send()}>{busy ? 'Wysyłam…' : 'Wyślij'}</Btn></>}>
      <div className="setg">
        <small className="optk">O co chodzi?</small>
        <div className="segx" role="radiogroup" aria-label="O co chodzi?" onKeyDown={radioKeys}>
          {REASONS.map((r, k) => <button key={r.id} {...radio(reason === r.id, !reason && k === 0)} className={reason === r.id ? 'on' : ''} onClick={() => { setReason(r.id); setNo(null) }}>{r.name}</button>)}
        </div>
      </div>
      <div className="setg">
        <small className="optk">Szczegóły<em>{details.length} / {DETAILS_MAX}, opcjonalne</em></small>
        <span className="field area"><textarea value={details} rows={3} maxLength={DETAILS_MAX} placeholder="Co się stało i kiedy?" aria-label={`Szczegóły, do ${DETAILS_MAX} znaków`} onChange={(e) => setDetails(e.target.value)} /></span>
      </div>
      {no && <p role="alert" className="wp6-no-text">{no}</p>}
    </Sheet>
  )
}
