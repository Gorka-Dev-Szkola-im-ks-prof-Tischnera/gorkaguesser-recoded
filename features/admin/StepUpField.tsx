'use client'

import { useCallback, useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useGorkaApiPopup } from '@/features/auth/gorkaapi/useGorkaApiPopup'
import { SKETCH_BTN } from './styleTokens'

/**
 * The confirmation an irreversible admin action asks for (season reset, shop
 * reset). It mirrors lib/adminAuth.ts verifyStepUp:
 *
 * - an account with a password types the password, exactly as before;
 * - an account created through GorkaAPI has no password, so it logs in again
 *   through GorkaAPI (the login counts for 10 minutes) and then retypes a
 *   fixed phrase, so a stray click on a fresh session cannot wipe a season.
 *
 * The method comes from GET /api/admin/step-up, never from the client, so a
 * password account cannot be talked into the phrase path.
 */

export interface StepUpValue {
  password?: string
  phrase?: string
  /** True once the field holds what the route needs to be asked at all. */
  ready: boolean
}

type Status =
  | { state: 'loading' }
  | { state: 'error' }
  | { state: 'password' }
  | { state: 'gorkaapi'; freshUntil: number | null }

interface Props {
  /** The phrase from STEP_UP_PHRASES that this action asks for. */
  phrase: string
  value: StepUpValue
  onChange: (value: StepUpValue) => void
  /** id of the error line under the form, for aria-describedby. */
  errorId?: string
  invalid?: boolean
  /** Where a phone lands after the full-page GorkaAPI login. */
  returnTo?: string
}

const LABEL = 'font-mono text-[11px] font-bold uppercase tracking-[1.5px] text-[var(--gg-meta)]'
const INPUT = 'gg-field min-h-11 px-3.5 py-2.5 font-mono text-sm'
const NOTE = 'font-ui text-[12px] leading-[1.5] text-[var(--gg-muted)]'

export const EMPTY_STEP_UP: StepUpValue = { ready: false }

export default function StepUpField({ phrase, value, onChange, errorId, invalid, returnTo = '/admin' }: Props) {
  const [status, setStatus] = useState<Status>({ state: 'loading' })
  const [now, setNow] = useState(() => Date.now())

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/step-up', { cache: 'no-store' })
      if (!res.ok) { setStatus({ state: 'error' }); return }
      const j = await res.json()
      if (j?.method === 'gorkaapi') {
        setStatus({ state: 'gorkaapi', freshUntil: typeof j.freshUntil === 'number' ? j.freshUntil : null })
      } else {
        setStatus({ state: 'password' })
      }
    } catch {
      setStatus({ state: 'error' })
    }
  }, [])

  useEffect(() => {
    // The fetch settles after mount, so the state update is not synchronous.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load])

  // A once-a-15-seconds clock, only while a GorkaAPI login is counting down,
  // so the field flips back to "zaloguj się ponownie" when the window closes.
  const fresh = status.state === 'gorkaapi' && status.freshUntil !== null && status.freshUntil > now
  useEffect(() => {
    if (status.state !== 'gorkaapi' || status.freshUntil === null) return
    const id = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(id)
  }, [status])

  // Drop a typed phrase once the login it leaned on has gone stale.
  useEffect(() => {
    if (status.state === 'gorkaapi' && !fresh && value.ready) onChange(EMPTY_STEP_UP)
  }, [status.state, fresh, value.ready, onChange])

  const popup = useGorkaApiPopup({
    intent: 'login',
    returnTo,
    // Never carry a stored invite code into a re-login of an existing admin.
    referralCode: '',
    onResult: (result) => {
      if (result.status === 'ok') void load()
    },
  })

  if (status.state === 'loading') {
    return (
      <p className={`${NOTE} flex min-h-11 items-center gap-2`}>
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Sprawdzam, jak potwierdzić…
      </p>
    )
  }

  if (status.state === 'error') {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p className={NOTE}>Nie udało się sprawdzić sposobu potwierdzenia.</p>
        <button type="button" onClick={() => { setStatus({ state: 'loading' }); void load() }} className={`${SKETCH_BTN} min-h-11`}>
          Spróbuj ponownie
        </button>
      </div>
    )
  }

  if (status.state === 'password') {
    return (
      <label className="flex max-w-sm flex-col gap-1.5">
        <span className={LABEL}>TWOJE HASŁO (POTWIERDZENIE)</span>
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          value={value.password ?? ''}
          onChange={(e) => onChange({ password: e.target.value, ready: e.target.value.length > 0 })}
          aria-invalid={invalid ? true : undefined}
          aria-describedby={invalid ? errorId : undefined}
          className={INPUT}
        />
      </label>
    )
  }

  if (!fresh) {
    return (
      <div className="flex max-w-md flex-col gap-2">
        <span className={LABEL}>POTWIERDZENIE PRZEZ GORKAAPI</span>
        <p className={NOTE}>
          Twoje konto nie ma hasła, więc potwierdzasz ponownym logowaniem przez GorkaAPI.
          Po zalogowaniu masz 10 minut na tę operację.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={popup.start}
            disabled={popup.pending}
            className={`${SKETCH_BTN} min-h-11`}
          >
            {popup.pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            Zaloguj się ponownie przez GorkaAPI
          </button>
          {popup.pending && (
            <button type="button" onClick={popup.cancel} className="min-h-11 px-3 font-ui text-[12px] font-bold text-[var(--gg-muted)] underline">
              Anuluj
            </button>
          )}
        </div>
      </div>
    )
  }

  const minutesLeft = Math.max(1, Math.ceil(((status.freshUntil ?? now) - now) / 60_000))
  return (
    <label className="flex max-w-sm flex-col gap-1.5">
      <span className={LABEL}>PRZEPISZ: {phrase}</span>
      <input
        type="text"
        name="step-up-phrase"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        value={value.phrase ?? ''}
        onChange={(e) => onChange({ phrase: e.target.value, ready: e.target.value.trim().length > 0 })}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={invalid ? errorId : undefined}
        className={INPUT}
      />
      <span className={NOTE}>Logowanie GorkaAPI potwierdzone · zostało {minutesLeft} min.</span>
    </label>
  )
}
