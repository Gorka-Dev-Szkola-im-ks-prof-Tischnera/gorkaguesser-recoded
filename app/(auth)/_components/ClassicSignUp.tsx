'use client'

import { useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import { say } from '@/components/redesign/app/say'
import { Btn } from '@/components/redesign/ui'
import { sfx } from '@/lib/redesign/sfx'
import { errorOf } from '@/features/states/errorOf'
import { Field, PasswordField, Strength } from './Field'

type Name = 'username' | 'displayName' | 'email' | 'password' | 'confirm' | 'terms'
type Wrong = Partial<Record<Name | 'form', string>>

const LONGEST_TAG = 20
const LONGEST_NAME = 32
const DIFFERENT = 'Hasła nie są identyczne.'

/** The rules of POST /api/auth/register, checked here first so the wrong field can say so itself. In the order of the fields. */
function check(data: FormData): Wrong {
  const text = (name: Name) => String(data.get(name) ?? '')
  const wrong: Wrong = {}
  const tag = text('username').trim()
  if (tag.length < 3) wrong.username = 'Co najmniej 3 znaki.'
  else if (!/^[a-zA-Z0-9_]+$/.test(tag)) wrong.username = 'Tylko litery bez ogonków, cyfry i _.'
  const name = text('displayName').trim()
  if (!name) wrong.displayName = 'Wpisz, jak mamy Cię wołać.'
  else if (!/^[\p{L}\p{N}\p{M}_\- ]+$/u.test(name)) wrong.displayName = 'Tylko litery, cyfry, spacje, - i _.'
  if (!/^\S+@\S+\.\S+$/.test(text('email').trim())) wrong.email = 'Wpisz adres e-mail, np. ty@szkola.pl.'
  if (text('password').length < 8) wrong.password = 'Co najmniej 8 znaków.'
  else if (text('confirm') !== text('password')) wrong.confirm = DIFFERENT
  if (!data.get('terms')) wrong.terms = 'Bez zgody na regulamin nie założymy konta.'
  return wrong
}

/** The field an answer of the server is about: it comes as a sentence only. */
const ABOUT: [RegExp, Name][] = [[/^(niedozwolona )?nazwa użytkownika/i, 'username'], [/^(niedozwolona )?nazwa wyświetlana/i, 'displayName'], [/^(nieprawidłowy )?email/i, 'email']]
/** Its words for "taken" name a field and a link that are called something else here. */
const TAKEN: Wrong = { username: 'Ten tag jest zajęty. Wymyśl inny.', email: 'Ten mail ma już konto. Zaloguj się na nie albo ustaw nowe hasło.' }

async function refusalOf(res: Response): Promise<Wrong> {
  const said = await errorOf(res, 'Nie udało się założyć konta. Spróbuj jeszcze raz.')
  const field = ABOUT.find(([words]) => words.test(said))?.[1] ?? 'form'
  return { [field]: (res.status === 409 && TAKEN[field]) || said }
}

/**
 * Signing up with a nick and a password. Only there when the server allows it (CLASSIC_REGISTRATION=on), and POST /api/auth/register
 * answers 410 otherwise, so hiding this form is a courtesy and not the gate.
 */
export function ClassicSignUp({ referralCode }: { referralCode: string | null }) {
  const router = useRouter()
  const [wrong, setWrong] = useState<Wrong>({})
  const [busy, setBusy] = useState(false)
  const [tag, setTag] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [captcha, setCaptcha] = useState<string | null>(null)
  const form = useRef<HTMLFormElement>(null)
  // A Turnstile token works once. After the server has looked at it the widget still shows its green tick, so every failed try asks for a new one.
  const widget = useRef<TurnstileInstance | undefined>(undefined)

  const fail = (what: Wrong) => {
    setWrong(what)
    sfx.play('nope')
    const first = Object.keys(what)[0]
    const input = form.current?.elements.namedItem(first)
    if (input instanceof HTMLInputElement) input.focus()
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const data = new FormData(e.currentTarget)
    const mistakes = check(data)
    if (Object.keys(mistakes).length) return fail(mistakes)
    // The widget may hold a token the state has missed: it renews itself when one runs out.
    const token = captcha ?? widget.current?.getResponse() ?? null
    if (!token) {
      widget.current?.reset()
      return fail({ form: 'Potwierdź, że nie jesteś robotem.' })
    }
    setWrong({})
    setBusy(true)
    const email = String(data.get('email')).trim()
    const again = (what: Wrong) => {
      setBusy(false)
      setCaptcha(null)
      widget.current?.reset()
      fail(what)
    }
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: String(data.get('username')).trim(),
          displayName: String(data.get('displayName')).trim(),
          email,
          password: data.get('password'),
          ...(referralCode ? { referralCode } : {}),
          captchaToken: token,
        }),
      })
      if (!res.ok) return again(await refusalOf(res))
      const made = await res.json().catch(() => null)
      if (made?.mailFailed) say('Kod nie wyszedł. Za minutę wyślij nowy.', { bad: true, ms: 9000 })
      router.push(`/verify-email?email=${encodeURIComponent(email)}&sent=${Math.floor(Date.now() / 1000)}`)
    } catch {
      again({ form: 'Nie ma połączenia z serwerem. Spróbuj jeszcze raz.' })
    }
  }

  const compare = (again: string) => { if (again && again !== password) setWrong((was) => ({ ...was, confirm: DIFFERENT })) }
  const clear = (name: Name) => () => setWrong((was) => (was[name] || was.form ? { ...was, [name]: undefined, form: undefined } : was))
  return (
    <form ref={form} method="post" className="wp11-form" onSubmit={submit} noValidate>
      <p className="gtxt">Konto na hasło. Szkolne połączysz później w Ustawieniach.</p>
      <div className="wp11-pair">
        <Field
          label="Tag, bez spacji" name="username" value={tag} onChange={(e) => setTag(e.target.value)} onInput={clear('username')}
          error={wrong.username} hint="Do logowania. Nie można go zmienić." placeholder="gracz_2137"
          maxLength={LONGEST_TAG} end={<i className="wp11-cnt">{tag.length}/{LONGEST_TAG}</i>}
          autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false}
        />
        <Field
          label="Nazwa wyświetlana" name="displayName" value={name} onChange={(e) => setName(e.target.value)} onInput={clear('displayName')}
          error={wrong.displayName} hint="Widzą ją inni. Możesz ją zmienić." placeholder="Jak mamy Cię wołać?"
          maxLength={LONGEST_NAME} end={<i className="wp11-cnt">{name.length}/{LONGEST_NAME}</i>}
          autoComplete="nickname"
        />
      </div>
      <Field label="E-mail" name="email" type="email" onInput={clear('email')} error={wrong.email} autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="ty@szkola.pl" />
      <div className="wp11-pair">
        <PasswordField
          label="Hasło" name="password" value={password} onChange={(e) => setPassword(e.target.value)} onInput={clear('password')}
          error={wrong.password} autoComplete="new-password" placeholder="min. 8 znaków"
        />
        <PasswordField
          label="Powtórz hasło" name="confirm" onInput={clear('confirm')} onBlur={(e) => compare(e.target.value)}
          error={wrong.confirm} autoComplete="new-password" placeholder="jeszcze raz"
        />
      </div>
      {password && <Strength password={password} />}
      <label className={`agree wp11-agree ${wrong.terms ? 'bad' : ''}`}>
        <input type="checkbox" name="terms" onChange={clear('terms')} aria-invalid={wrong.terms ? true : undefined} />
        <span>Akceptuję <Link href="/regulamin" target="_blank">Regulamin</Link> i <Link href="/privacy" target="_blank">Politykę prywatności</Link></span>
      </label>
      {wrong.terms && <small className="wp11-err" role="alert">{wrong.terms}</small>}
      <div className="wp11-cap">
        <Turnstile
          ref={widget} siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ''} options={{ theme: 'light', language: 'pl', size: 'flexible' }}
          onSuccess={setCaptcha} onExpire={() => setCaptcha(null)} onError={() => setCaptcha(null)}
        />
      </div>
      {wrong.form && <p className="codemsg bad" role="alert">{wrong.form}</p>}
      <Btn type="submit" off={busy} style={{ width: '100%' }}>{busy ? 'Zakładam…' : 'Zakładam konto'}</Btn>
    </form>
  )
}
