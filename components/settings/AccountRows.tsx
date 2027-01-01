'use client'

import { signOut } from 'next-auth/react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Field, PasswordField } from '@/app/(auth)/_components/Field'
import { say } from '@/components/redesign/app/say'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { call } from '@/features/profile/api'
import { sfx } from '@/lib/redesign/sfx'
import { Row } from './parts'

/** The rule of POST /api/profile/password. */
const PASSWORD_MIN = 8
const CODE_LENGTH = 6

/** A form inside a row: its fields, what the server had against them, the button and the way back. */
function RowForm({ no, busy, send, sending, back = 'Anuluj', onSend, onBack, children }: { no: string | null; busy: boolean; send: string; sending: string; back?: string; onSend: () => void; onBack: () => void; children: ReactNode }) {
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!busy) onSend()
  }
  return (
    <form className="logc wp6-form" onSubmit={submit} noValidate>
      {children}
      {no && <p role="alert" className="wp6-no-text">{no}</p>}
      <div className="wp6-send"><Btn type="submit" tone="y" small off={busy}>{busy ? sending : send}</Btn><button type="button" className="lnk" onClick={onBack}>{back}</button></div>
    </form>
  )
}

/** Changes the password, or sets the first one: an account that came from GorkaAPI has none, so there is no old one to ask for. */
export function PasswordRow({ has, username, onSaved }: { has: boolean; username: string; onSaved: () => void }) {
  const [open, setOpen] = useState(false)
  const [old, setOld] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [wrong, setWrong] = useState<{ old?: string; next?: string; again?: string }>({})
  const [no, setNo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const close = () => {
    setOpen(false)
    setOld('')
    setNext('')
    setAgain('')
    setWrong({})
    setNo(null)
  }
  const send = async () => {
    const found = {
      old: has && !old ? 'Wpisz obecne hasło.' : undefined,
      next: next.length < PASSWORD_MIN ? `Hasło musi mieć przynajmniej ${PASSWORD_MIN} znaków.` : undefined,
      again: next !== again ? 'Hasła nie są identyczne.' : undefined,
    }
    setWrong(found)
    setNo(null)
    if (found.old || found.next || found.again) return void sfx.play('nope')
    setBusy(true)
    const answer = await call('POST', '/api/profile/password', { ...(has ? { currentPassword: old } : {}), newPassword: next })
    setBusy(false)
    if (!answer.ok) {
      sfx.play('nope')
      return answer.error === 'Nieprawidłowe obecne hasło' ? setWrong({ old: 'To nie jest obecne hasło.' }) : setNo(answer.error)
    }
    close()
    onSaved()
    say(has ? 'Hasło zmienione' : 'Hasło ustawione', { sound: 'good' })
  }
  const field = (name: 'old' | 'next' | 'again', label: string, value: string, set: (text: string) => void) => (
    <PasswordField
      label={label}
      name={name}
      autoComplete={name === 'old' ? 'current-password' : 'new-password'}
      autoFocus={name === (has ? 'old' : 'next')}
      value={value}
      error={wrong[name]}
      hint={name === 'next' ? `Przynajmniej ${PASSWORD_MIN} znaków` : undefined}
      onChange={(e) => {
        set(e.target.value)
        setWrong({ ...wrong, [name]: undefined })
      }}
    />
  )
  return (
    <Row
      icon="a-key"
      title="Hasło"
      hint={has ? 'Zmień je, jeśli mógł je zobaczyć ktoś poza Tobą.' : 'Wchodzisz szkolnym kontem i nie masz jeszcze hasła. Z nim wejdziesz też wtedy, gdy GorkaAPI nie działa.'}
      end={!open && <button type="button" className="lnk" aria-label={has ? 'Zmień hasło' : 'Ustaw hasło'} onClick={() => setOpen(true)}>{has ? 'Zmień' : 'Ustaw'}</button>}
    >
      {open && (
        <RowForm no={no} busy={busy} send={has ? 'Zmień hasło' : 'Ustaw hasło'} sending="Zapisuję…" onSend={() => void send()} onBack={close}>
          <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
          {has && field('old', 'Obecne hasło', old, setOld)}
          {field('next', 'Nowe hasło', next, setNext)}
          {field('again', 'Nowe hasło jeszcze raz', again, setAgain)}
        </RowForm>
      )}
    </Row>
  )
}

/** Changes the address, or adds the first one: six digits go to the new one, and it is put in only once they are typed in here. */
export function EmailRow({ email, verifyDaysLeft, onChanged }: { /** null when the account has none: a school account made through Librus */ email: string | null; /** null when it is confirmed */ verifyDaysLeft: number | null; onChanged: (email: string) => void }) {
  const [step, setStep] = useState<'address' | 'code' | null>(null)
  const [address, setAddress] = useState('')
  const [code, setCode] = useState('')
  const [no, setNo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const go = (to: typeof step) => {
    setStep(to)
    setCode('')
    setNo(null)
    if (!to) setAddress('')
  }
  const ask = async <T,>(request: () => ReturnType<typeof call<T>>): Promise<boolean> => {
    setBusy(true)
    setNo(null)
    const answer = await request()
    setBusy(false)
    if (answer.ok) return true
    sfx.play('nope')
    setNo(answer.error)
    return false
  }
  const sendCode = async () => {
    if (!/^\S+@\S+\.\S+$/.test(address.trim())) {
      sfx.play('nope')
      return setNo('Wpisz adres e-mail, np. ty@szkola.pl.')
    }
    if (await ask(() => call('PATCH', '/api/profile/email', { email: address.trim() }))) {
      go('code')
      say(email ? 'Kod poleciał na nowy adres' : 'Kod poleciał na Twój adres', { sound: 'sent' })
    }
  }
  const check = async () => {
    if (code.length < CODE_LENGTH) {
      sfx.play('nope')
      return setNo(`Kod ma ${CODE_LENGTH} cyfr. Brakuje jeszcze ${CODE_LENGTH - code.length}.`)
    }
    if (await ask(() => call('POST', '/api/profile/email/verify', { code }))) {
      onChanged(address.trim())
      go(null)
      say(email ? 'Adres e-mail zmieniony' : 'Adres e-mail dodany', { sound: 'good' })
    }
  }

  return (
    <Row
      icon="wp6-plane"
      title="E-mail"
      hint={email ? <><span className="wp6-mail">{email}</span>{verifyDaysLeft !== null && <> Niepotwierdzony.</>}</> : 'Nie masz tu maila i możesz bez niego grać. Przyda się, gdy ustawisz hasło i je zapomnisz.'}
      end={!step && <button type="button" className="lnk" aria-label={email ? 'Zmień adres e-mail' : 'Dodaj adres e-mail'} onClick={() => go('address')}>{email ? 'Zmień' : 'Dodaj'}</button>}
    >
      {verifyDaysLeft !== null && !step && <div className="wp6-send"><BtnLink tone="y" small href="/verify-required">Potwierdź adres</BtnLink></div>}
      {step === 'address' && (
        <RowForm no={no} busy={busy} send="Wyślij kod" sending="Wysyłam…" onSend={() => void sendCode()} onBack={() => go(null)}>
          <Field label={email ? 'Nowy adres e-mail' : 'Adres e-mail'} type="email" name="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="ty@szkola.pl" autoFocus value={address} hint={`Wyślemy na niego ${CODE_LENGTH} cyfr.`} onChange={(e) => setAddress(e.target.value)} />
        </RowForm>
      )}
      {step === 'code' && (
        <RowForm key="code" no={no} busy={busy} send="Potwierdź" sending="Sprawdzam…" back="Inny adres" onSend={() => void check()} onBack={() => go('address')}>
          <p>Wysłaliśmy kod na <b className="wp6-mail">{address.trim()}</b>. Nie ma go? Zajrzyj do spamu.</p>
          <Field label="Kod z wiadomości" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={CODE_LENGTH} placeholder="000000" autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
        </RowForm>
      )}
    </Row>
  )
}

export function SignOutRow() {
  const [busy, setBusy] = useState(false)
  return (
    <Row
      icon="j-point"
      title="Wylogowanie"
      hint="Tylko w tej przeglądarce. Postępy zostają na koncie."
      end={<Btn tone="k" small off={busy} onClick={() => {
        if (busy) return
        setBusy(true)
        void signOut({ redirectTo: '/login' })
      }}>{busy ? 'Wychodzę…' : 'Wyloguj'}</Btn>}
    />
  )
}
