'use client'

import { useRef, useState, type FormEvent } from 'react'
import { signIn } from 'next-auth/react'
import Link from 'next/link'
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import { Btn } from '@/components/redesign/ui'
import { sfx } from '@/lib/redesign/sfx'
import { Field, PasswordField, Strength } from './Field'

type Name = 'nick' | 'email' | 'password' | 'terms'
type Wrong = Partial<Record<Name | 'form', string>>

const LONGEST_NICK = 32
/** Cloudflare is usually done before the first field is filled in. Past this something blocks it. */
const HUMAN_MS = 15_000
const NOT_SURE = 'Cloudflare nie potwierdził, że nie jesteś botem. Wyłącz blokadę reklam albo odśwież stronę i spróbuj jeszcze raz.'
const OFFLINE = 'Nie ma połączenia z serwerem. Spróbuj jeszcze raz.'

/** A full load, not a client one: every number on the next page belongs to somebody else now. */
const open = (page: string) => window.location.assign(page)

/** The rules of POST /api/auth/register, checked here first so the wrong field can say so itself. In the order of the fields. */
function check(data: FormData): Wrong {
  const text = (name: Name) => String(data.get(name) ?? '')
  const wrong: Wrong = {}
  const nick = text('nick').trim()
  if (!nick) wrong.nick = 'Wpisz, jak mamy Cię wołać.'
  else if (!/^[\p{L}\p{N}\p{M}_\- ]+$/u.test(nick)) wrong.nick = 'Tylko litery, cyfry, spacje, - i _.'
  if (!/^\S+@\S+\.\S+$/.test(text('email').trim())) wrong.email = 'Wpisz adres e-mail, np. ty@gmail.com.'
  if (text('password').length < 8) wrong.password = 'Co najmniej 8 znaków.'
  if (!data.get('terms')) wrong.terms = 'Bez zgody na regulamin nie założymy konta.'
  return wrong
}

/**
 * A new account in three fields, for whoever is here for the first time. Cloudflare Turnstile looks at the visitor in the background and
 * shows itself only when it wants a tap. Done means signed in: the next page asks for the code from the mail and lets it wait.
 */
export function SignUp({ siteKey, referralCode, returnTo }: { siteKey: string | null; referralCode: string | null; returnTo: string }) {
  const [wrong, setWrong] = useState<Wrong>({})
  const [state, setState] = useState<'' | 'busy' | 'in'>('')
  const [password, setPassword] = useState('')
  const [human, setHuman] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const cloud = useRef<HTMLDivElement>(null)
  // A token works once: after the server has looked at it the widget has to make a new one.
  const widget = useRef<TurnstileInstance | undefined>(undefined)

  const fail = (what: Wrong) => {
    setState('')
    setWrong(what)
    sfx.play('nope')
    const input = form.current?.elements.namedItem(Object.keys(what)[0])
    if (input instanceof HTMLInputElement) input.focus()
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (state) return
    const data = new FormData(e.currentTarget)
    const mistakes = check(data)
    if (Object.keys(mistakes).length) return fail(mistakes)
    setWrong({})
    setState('busy')

    let captchaToken: string | undefined
    if (siteKey) {
      captchaToken = await widget.current?.getResponsePromise(HUMAN_MS).catch(() => undefined)
      if (!captchaToken) {
        widget.current?.reset()
        return fail({ form: NOT_SURE })
      }
    }
    const email = String(data.get('email')).trim()
    const secret = String(data.get('password'))
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nick: String(data.get('nick')).trim(), email, password: secret, captchaToken, ...(referralCode ? { referralCode } : {}) }),
    }).catch(() => null)
    if (!res?.ok) {
      setHuman(false)
      widget.current?.reset()
      if (!res) return fail({ form: OFFLINE })
      const said: { error?: string; field?: Name } | null = await res.json().catch(() => null)
      return fail({ [said?.field ?? 'form']: said?.error || 'Nie udało się założyć konta. Spróbuj jeszcze raz.' })
    }

    const { username } = await res.json().catch(() => ({ username: email })) as { username: string }
    const entered = await signIn('credentials', { username, password: secret, redirect: false }).catch(() => null)
    // The account is there even if the sign-in did not get through: its form is one page away.
    if (!entered || entered.error) return open('/login?haslo=1')
    setState('in')
    sfx.play('good')
    open(`/verify-email?${new URLSearchParams({ nowe: '1', callbackUrl: returnTo })}`)
  }

  const clear = (name: Name) => () => setWrong((was) => (was[name] || was.form ? { ...was, [name]: undefined, form: undefined } : was))
  return (
    <form ref={form} method="post" className="wp11-form" onSubmit={submit} noValidate>
      <Field label="Nick" name="nick" onInput={clear('nick')} error={wrong.nick} placeholder="Jak mamy Cię wołać?" maxLength={LONGEST_NICK} autoComplete="nickname" autoCorrect="off" spellCheck={false} enterKeyHint="next" />
      <Field label="E-mail" name="email" type="email" inputMode="email" onInput={clear('email')} error={wrong.email} placeholder="ty@gmail.com" autoComplete="email" autoCapitalize="none" spellCheck={false} enterKeyHint="next" />
      <PasswordField
        label="Hasło" name="password" value={password} onChange={(e) => setPassword(e.target.value)} onInput={clear('password')}
        error={wrong.password} autoComplete="new-password" placeholder="min. 8 znaków" enterKeyHint="done"
      />
      {password && <Strength password={password} />}
      <label className={`agree wp11-agree ${wrong.terms ? 'bad' : ''}`}>
        <input type="checkbox" name="terms" onChange={clear('terms')} aria-invalid={wrong.terms ? true : undefined} />
        <span>Akceptuję <Link href="/regulamin" target="_blank">Regulamin</Link> i <Link href="/privacy" target="_blank">Politykę prywatności</Link></span>
      </label>
      {wrong.terms && <small className="wp11-err" role="alert">{wrong.terms}</small>}
      {siteKey && (
        <div ref={cloud}>
          <Turnstile
            ref={widget} siteKey={siteKey} options={{ theme: 'light', language: 'pl', size: 'flexible', appearance: 'interaction-only', action: 'register' }}
            onSuccess={() => setHuman(true)} onExpire={() => setHuman(false)} onError={() => setHuman(false)}
            onBeforeInteractive={() => cloud.current?.scrollIntoView({ block: 'nearest' })}
          />
        </div>
      )}
      {wrong.form && <p className="codemsg bad" role="alert">{wrong.form}</p>}
      <Btn type="submit" off={!!state} style={{ width: '100%' }}>{state === 'in' ? 'Wchodzisz…' : state ? 'Zakładam…' : 'Zakładam konto'}</Btn>
      {siteKey && <p className="wp11-bot"><i aria-hidden>{human ? '✓' : '…'}</i><span>{human ? 'Cloudflare potwierdza: nie jesteś botem.' : 'Cloudflare sprawdza, czy nie jesteś botem.'}</span></p>}
    </form>
  )
}
