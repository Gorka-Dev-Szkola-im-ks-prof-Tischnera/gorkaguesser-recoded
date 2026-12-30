'use client'

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { say } from '@/components/redesign/app/say'
import { Btn } from '@/components/redesign/ui'
import { sfx } from '@/lib/redesign/sfx'
import { PAUSE_S } from './codePause'

const LENGTH = 6

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** What went wrong, for the player. `soon`: the last code is too fresh for another one. */
export interface Refusal {
  text: string
  soon?: boolean
}

/**
 * Six digits out of an e-mail. `onCode` and `onResend` answer null when it worked.
 * One field, not six: a phone offers the code from the message, and a paste fills it in one go.
 */
export function CodeCard({ to, wait: waitAtStart, onCode, onResend }: {
  to: ReactNode
  /** seconds until another code can be sent */
  wait: number
  onCode: (code: string) => Promise<Refusal | null>
  onResend: () => Promise<Refusal | null>
}) {
  const [code, setCode] = useState('')
  const [wrong, setWrong] = useState('')
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(waitAtStart)
  const input = useRef<HTMLInputElement>(null)
  const id = useId()

  useEffect(() => {
    if (wait <= 0) return
    const tick = setTimeout(() => setWait((s) => s - 1), 1000)
    return () => clearTimeout(tick)
  }, [wait])

  const fail = (what: string) => {
    setWrong(what)
    sfx.play('nope')
    input.current?.focus()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (code.length < LENGTH) return fail(`Kod ma ${LENGTH} cyfr. Brakuje jeszcze ${LENGTH - code.length}.`)
    setBusy(true)
    const refusal = await onCode(code)
    setBusy(false)
    if (!refusal) return
    setCode('')
    fail(refusal.text)
  }

  async function again() {
    if (wait > 0) return
    setWait(PAUSE_S)
    const refusal = await onResend()
    if (refusal) {
      if (!refusal.soon) setWait(0)
      return fail(refusal.text)
    }
    setCode('')
    setWrong('')
    say('Nowy kod wysłany')
    input.current?.focus()
  }

  return (
    <div className="rww wp11-card">
      <form className="card2 symail" onSubmit={submit} noValidate>
        <div className="fl">
          <span><label htmlFor={id}>Kod z wiadomości wysłanej na <b className="wp11-mail">{to}</b></label></span>
          <span className="field sycode">
            <input
              ref={input} id={id} name="code" inputMode="numeric" autoComplete="one-time-code" placeholder="000000" autoFocus
              value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, LENGTH)); setWrong('') }}
              aria-invalid={wrong ? true : undefined} aria-describedby={wrong ? `${id}-wrong` : undefined}
            />
          </span>
        </div>
        {wrong && <p id={`${id}-wrong`} className="syerr" role="alert">{wrong}</p>}
        <div className="cta">
          <Btn type="submit" off={busy}>{busy ? 'Sprawdzam…' : 'Potwierdź'}</Btn>
          <button type="button" className={`lnk ${wait > 0 ? 'wait' : ''}`} aria-disabled={wait > 0 || undefined} onClick={again}>{wait > 0 ? `Nowy kod za ${clock(wait)}` : 'Wyślij kod ponownie'}</button>
        </div>
      </form>
    </div>
  )
}
