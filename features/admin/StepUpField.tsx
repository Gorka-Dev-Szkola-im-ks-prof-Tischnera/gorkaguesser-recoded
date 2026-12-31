'use client'

import { useEffect, useState } from 'react'
import { useGorkaApiPopup } from '@/features/auth/gorkaapi/useGorkaApiPopup'
import { useGet } from './useGet'

/**
 * The confirmation an irreversible admin action asks for (season reset, shop reset). It mirrors lib/adminAuth.ts verifyStepUp:
 *
 * - an account with a password types the password;
 * - an account created through GorkaAPI has no password, so it logs in again through GorkaAPI (the login counts for 10 minutes) and then
 *   retypes a fixed phrase, so a stray click on a fresh session cannot wipe a season.
 *
 * With `always` a password account retypes the phrase too. The method comes from GET /api/admin/step-up, never from the client, so a
 * password account cannot be talked into the phrase path.
 */

export interface StepUpValue {
  password?: string
  phrase?: string
  /** Everything the route asks for is there. */
  ready: boolean
}

export const EMPTY_STEP_UP: StepUpValue = { ready: false }

type Method = { method: 'password' } | { method: 'gorkaapi'; freshUntil: number | null }

/** As lib/adminAuth.ts compares it: neither the case nor the spaces matter. */
const same = (typed: string | undefined, phrase: string) => typed?.trim().replace(/\s+/g, ' ').toLocaleUpperCase('pl') === phrase

interface Props {
  /** The phrase from STEP_UP_PHRASES that this action asks for. */
  phrase: string
  always?: boolean
  value: StepUpValue
  onChange: (value: StepUpValue) => void
  /** id of the line with the server's refusal, when there is one. */
  errorId?: string
  /** Where a phone lands after the full-page GorkaAPI login. */
  returnTo: string
}

export default function StepUpField({ phrase, always = false, value, onChange, errorId, returnTo }: Props) {
  const asked = useGet<Method>('/api/admin/step-up')
  const [now, setNow] = useState(() => Date.now())

  const school = asked.data?.method === 'gorkaapi' ? asked.data : null
  const freshUntil = school?.freshUntil ?? null
  const fresh = freshUntil !== null && freshUntil > now

  // Looks at the clock while a login is counting down, so the field asks for a new one when its ten minutes are over.
  useEffect(() => {
    if (freshUntil === null) return
    const id = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(id)
  }, [freshUntil])

  // What was typed leaned on the login that has gone stale.
  const stale = school !== null && !fresh && value.ready
  useEffect(() => {
    if (stale) onChange(EMPTY_STEP_UP)
  }, [stale, onChange])

  const popup = useGorkaApiPopup({
    intent: 'login',
    returnTo,
    // Never carry a stored invite code into a re-login of an existing admin.
    referralCode: '',
    onResult: (result) => {
      if (result.status === 'ok') asked.reload()
    },
  })

  if (asked.error) {
    return (
      <div className="row2" role="alert">
        <span className="wp13-quiet">Nie udało się sprawdzić, jak masz to potwierdzić. {asked.error}</span>
        <button type="button" className="b g s" onClick={() => asked.reload()}>Spróbuj jeszcze raz</button>
      </div>
    )
  }
  if (!asked.data) return <p className="wp13-quiet" role="status">Sprawdzam, jak potwierdzić…</p>

  if (school && !fresh) {
    return (
      <div>
        <p className="wp13-quiet">Twoje konto nie ma hasła, więc potwierdzasz ponownym logowaniem przez Gorka API. Potem masz 10 minut.</p>
        <div className="row2 wp13-gap">
          <button type="button" className="b g" disabled={popup.pending} onClick={popup.start}>{popup.pending ? 'Czekam na logowanie…' : 'Zaloguj się jeszcze raz'}</button>
          {popup.pending && <button type="button" className="b g" onClick={popup.cancel}>Anuluj</button>}
        </div>
      </div>
    )
  }

  const change = (next: Partial<StepUpValue>) => {
    const all = { ...value, ...next }
    onChange({ ...all, ready: (school !== null || !!all.password) && (!(school || always) || same(all.phrase, phrase)) })
  }
  const wrong = { 'aria-invalid': errorId ? true : undefined, 'aria-describedby': errorId }
  return (
    <div className="row2">
      {(school || always) && (
        <input
          className="inp w" type="text" name="step-up-phrase" aria-label={`Przepisz: ${phrase}`} placeholder={`Wpisz: ${phrase}`}
          autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={100}
          value={value.phrase ?? ''} onChange={(e) => change({ phrase: e.target.value })} {...wrong}
        />
      )}
      {!school && (
        <input
          className="inp w" type="password" name="password" aria-label="Twoje hasło, dla potwierdzenia" placeholder="Twoje hasło" autoComplete="current-password"
          value={value.password ?? ''} onChange={(e) => change({ password: e.target.value })} {...wrong}
        />
      )}
      {freshUntil !== null && <span className="wp13-quiet">Zalogowano przez Gorka API, zostało {Math.max(1, Math.ceil((freshUntil - now) / 60_000))} min.</span>}
    </div>
  )
}
