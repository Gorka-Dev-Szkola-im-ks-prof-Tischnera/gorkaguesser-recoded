'use client'

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { signOut } from 'next-auth/react'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { sfx } from '@/lib/redesign/sfx'
import { CodeCard, type Refusal } from './CodeCard'
import { PAUSE_S } from './codePause'
import { DeadEnd, Ways } from './DeadEnd'
import { errorOf } from './errorOf'

/** How long "GOTOWE!" stands before the next page opens by itself. */
const DONE_MS = 2600

/** null when it worked. One of the answers is better with a word more. */
async function ask(url: string, method: 'POST' | 'PATCH', body: object): Promise<Refusal | null> {
  try {
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    if (res.ok) return null
    const said = await errorOf(res)
    return { text: said === 'Nieprawidłowy kod.' ? 'Nieprawidłowy kod. Sprawdź najnowszą wiadomość od nas.' : said, soon: res.status === 429 }
  } catch {
    return { text: 'Nie ma połączenia z serwerem. Spróbuj jeszcze raz.' }
  }
}

type Step = 'ask' | 'code' | 'address' | 'newcode' | 'done'

/**
 * Confirming an e-mail address with six digits, on two pages: /verify-email right after signing up with a password, and /verify-required
 * (`locked`), where proxy.ts sends an account that has not done it for three days. Until then it can wait, and a new player may go and play.
 * Whoever is signed in to the account can put another address in its place, because a typo in it is the usual reason for being here.
 */
export function ConfirmEmail({ email, wait, locked = false, mine, fresh, next = mine ? '/home' : '/login?verified=1' }: {
  email: string
  /** seconds until another code can go out, null when none has been sent */
  wait: number | null
  locked?: boolean
  /** signed in to the account this address belongs to */
  mine: boolean
  /** the nick of an account made a moment ago */
  fresh?: string
  /** the page after this one */
  next?: string
}) {
  const first: Step = wait === null ? 'ask' : 'code'
  const [step, setStep] = useState<Step>(first)
  const [pause, setPause] = useState(wait ?? 0)
  const [address, setAddress] = useState('')
  const [wrong, setWrong] = useState('')
  const [busy, setBusy] = useState(false)
  const field = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (step !== 'done') return
    sfx.play('good')
    // a full load: whoever was locked out is let in by the next request
    const go = setTimeout(() => window.location.assign(next), DONE_MS)
    return () => clearTimeout(go)
  }, [step, next])

  const to = (where: Step) => {
    setWrong('')
    setStep(where)
  }
  const resend = () => ask('/api/auth/verify-email', 'POST', { email, resend: true })
  const change = () => ask('/api/profile/email', 'PATCH', { email: address.trim() })
  const check = (url: string, body: object) => async (code: string) => {
    const refusal = await ask(url, 'POST', { ...body, code })
    if (!refusal) to('done')
    return refusal
  }

  async function send(e: FormEvent, how: () => Promise<Refusal | null>, where: Step) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    const refusal = await how()
    setBusy(false)
    if (refusal) {
      setWrong(refusal.text)
      sfx.play('nope')
      field.current?.focus()
      return
    }
    setPause(PAUSE_S)
    to(where)
  }

  if (step === 'done') {
    return (
      <DeadEnd
        arrive icon="ic-check" words={['GOTOWE!']} label="E-mail zweryfikowany" tape="E-mail zweryfikowany!" tint="rank" tones={['c3', 'c0', 'c2', 'c0']}
        text={mine ? 'Konto jest w pełni Twoje. Wracaj do gry.' : 'Konto jest w pełni Twoje. Teraz się zaloguj.'}
      >
        <Ways><BtnLink tone="y" href={next} prefetch={false}>{mine ? 'Gram dalej' : 'Zaloguj się'}</BtnLink></Ways>
      </DeadEnd>
    )
  }

  const card: Record<Exclude<Step, 'done'>, ReactNode> = {
    ask: (
      <Paper busy={busy} wrong={wrong} onSubmit={(e) => send(e, resend, 'code')}>
        <p>Wyślemy 6 cyfr na <b className="wp11-mail">{email}</b>. Kod działa 30 minut.</p>
      </Paper>
    ),
    code: <CodeCard key="code" to={email} wait={pause} onCode={check('/api/auth/verify-email', { email })} onResend={resend} />,
    address: (
      <Paper
        busy={busy} wrong={wrong} way={<button type="button" className="lnk" onClick={() => to(first)}>Zostaje stary</button>}
        onSubmit={(e) => send(e, async () => (/^\S+@\S+\.\S+$/.test(address.trim()) ? change() : { text: 'Wpisz adres e-mail, np. ty@szkola.pl.' }), 'newcode')}
      >
        <label className="fl">
          <span>Nowy adres e-mail</span>
          <span className="field wp11-white">
            <input
              ref={field} type="email" name="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="ty@szkola.pl" autoFocus
              value={address} onChange={(e) => { setAddress(e.target.value); setWrong('') }} aria-invalid={wrong ? true : undefined}
            />
          </span>
        </label>
      </Paper>
    ),
    newcode: <CodeCard key="newcode" to={address.trim()} wait={pause} onCode={check('/api/profile/email/verify', {})} onResend={change} />,
  }

  return (
    <DeadEnd
      icon="a-key"
      words={fresh ? ['KONTO', 'GOTOWE!'] : ['POTWIERDŹ', 'E-MAIL']}
      label={fresh ? 'Konto gotowe, potwierdź e-mail' : 'Potwierdź e-mail'}
      tape={locked ? 'Okres próbny wygasł' : fresh ? `Twój nick: @${fresh}` : 'Ostatni krok'}
      tint="rank"
      plain={!fresh}
      tones={fresh ? ['c3', 'c0', 'c2', 'c0'] : undefined}
      text={`${locked ? 'Zweryfikuj e-mail, aby grać dalej.' : fresh ? 'Jesteś już w grze.' : 'Zostało tylko potwierdzić adres.'} ${step === 'code' || step === 'newcode' ? `Wpisz 6 cyfr z ${fresh ? 'maila' : 'wiadomości'} od nas. Nie ma ${fresh ? 'go' : 'jej'}? Zajrzyj do spamu${fresh ? ' albo zrób to później, masz 3 dni' : ''}.` : 'Konto i postępy czekają.'}`}
    >
      {card[step]}
      {mine && !locked && <Ways><BtnLink tone={fresh ? 'y' : 'c'} href={next} prefetch={false}>{fresh ? 'Gram, kod wpiszę później' : 'Wpiszę później'}</BtnLink></Ways>}
      <nav className="wp11-lines" aria-label="Inne możliwości">
        {mine && step !== 'address' && <button type="button" className="lnk lt" onClick={() => to('address')}>Zmień adres e-mail</button>}
        {mine ? <button type="button" className="lnk lt" onClick={() => signOut({ redirectTo: '/login' })}>Wyloguj się</button> : <Link className="lnk lt" href="/login?haslo=1">Wróć do logowania</Link>}
        <Link className="lnk lt" href="/contact?kategoria=konto">Pomoc</Link>
      </nav>
    </DeadEnd>
  )
}

/** The same sheet of paper as the code's, before there is a code. `way` stands next to "Wyślij kod". */
function Paper({ busy, wrong, onSubmit, way, children }: { busy: boolean; wrong: string; onSubmit: (e: FormEvent) => void; way?: ReactNode; children: ReactNode }) {
  return (
    <div className="rww wp11-card">
      <form className="card2 symail" onSubmit={onSubmit} noValidate>
        {children}
        {wrong && <p className="syerr" role="alert">{wrong}</p>}
        <div className="cta"><Btn type="submit" off={busy}>{busy ? 'Wysyłam…' : 'Wyślij kod'}</Btn>{way}</div>
      </form>
    </div>
  )
}
