'use client'

import { useRef, useState, type FormEvent } from 'react'
import { sfx } from '@/lib/redesign/sfx'
import { Btn } from '@/components/redesign/ui'
import { errorOf } from '@/features/states/errorOf'
import { Field } from './Field'
import { InPlace } from './InPlace'

/** Asks for the link that sets a new password. The answer is the same whether the address has an account or not. */
export function ForgotPassword({ focus, onBack }: { focus: boolean; onBack: () => void }) {
  const [wrong, setWrong] = useState('')
  const [state, setState] = useState<'' | 'busy' | 'sent'>('')
  const input = useRef<HTMLInputElement>(null)

  const fail = (what: string) => {
    setState('')
    setWrong(what)
    sfx.play('nope')
    input.current?.focus()
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (state === 'busy') return
    const email = input.current?.value.trim() ?? ''
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail('Wpisz mail z konta, np. ty@szkola.pl.')
    setWrong('')
    setState('busy')
    try {
      const res = await fetch('/api/auth/forgot-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) })
      if (!res.ok) return fail(await errorOf(res, 'Nie udało się wysłać maila. Spróbuj za chwilę.'))
      setState('sent')
      sfx.play('good')
    } catch {
      fail('Nie ma połączenia z serwerem. Spróbuj jeszcze raz.')
    }
  }

  return (
    <form method="post" className="wp11-form" onSubmit={submit} noValidate>
      <h2>Nowe hasło</h2>
      <p className="gtxt">Podaj mail z konta. Wyślemy link do ustawienia nowego hasła.</p>
      <Field ref={input} label="E-mail" name="email" type="email" error={wrong || undefined} onInput={() => setWrong('')} autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="ty@szkola.pl" autoFocus={focus} />
      {state === 'sent' && <p className="codemsg ok" role="status">Jeśli to mail z konta, link już leci. Działa 30 minut. Zajrzyj też do spamu.</p>}
      <Btn type="submit" off={state === 'busy'} style={{ width: '100%' }}>{state === 'busy' ? 'Wysyłam…' : state === 'sent' ? 'Wyślij jeszcze raz' : 'Wyślij link'}</Btn>
      <p className="lnote">Logujesz się szkolnym kontem? Ono nie ma tu hasła, zmienisz je w GorkaAPI.</p>
      <InPlace className="lnk wp11-mid" href="/login?haslo=1" onGo={onBack}>Wróć do logowania</InPlace>
    </form>
  )
}
