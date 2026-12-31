'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLayout } from '@/components/redesign/useLayout'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { WordArt } from '@/components/redesign/WordArt'
import { sfx } from '@/lib/redesign/sfx'
import { errorOf } from '@/features/states/errorOf'
import { AuthScreen } from './AuthScreen'
import { PasswordField, Strength } from './Field'
import { pictureOf, type QuizPlace } from './useQuiz'

/** What POST /api/auth/reset-password asks for. */
const SHORTEST = 8
const LOGIN = '/login?haslo=1'
/** How long "Hasło zmienione!" stands before the login opens by itself. */
const DONE_MS = 2500

/** The end of the link from the e-mail: a new password, twice. The link works once and for 30 minutes. */
export function NewPassword({ token, place }: { token: string | null; place: QuizPlace | null }) {
  const { phone } = useLayout()
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [wrong, setWrong] = useState<{ password?: string; again?: string; link?: string }>({})
  const [state, setState] = useState<'' | 'busy' | 'done'>('')
  const form = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state !== 'done') return
    const go = setTimeout(() => router.push(LOGIN), DONE_MS)
    return () => clearTimeout(go)
  }, [state, router])

  const fail = (what: typeof wrong) => {
    setState('')
    setWrong(what)
    sfx.play('nope')
    const input = form.current?.elements.namedItem(what.again ? 'again' : 'password')
    if (input instanceof HTMLInputElement && !what.link) input.focus()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (state) return
    if (password.length < SHORTEST) return fail({ password: `Co najmniej ${SHORTEST} znaków.` })
    if (password !== again) return fail({ again: 'Hasła nie są identyczne.' })
    setWrong({})
    setState('busy')
    try {
      const res = await fetch('/api/auth/reset-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, password }) })
      if (!res.ok) return fail({ link: await errorOf(res) })
      setState('done')
      sfx.play('good')
    } catch {
      fail({ link: 'Nie ma połączenia z serwerem. Spróbuj jeszcze raz.' })
    }
  }

  const matches = again.length > 0 && again === password
  return (
    <AuthScreen src={place && pictureOf(place)} up wall={!phone && <WordArt text="NOWE HASŁO" cut max={60} width={620} />}>
      <h1 className="sr-only">Nowe hasło</h1>
      {!token ? (
        <div className="wp11-form">
          <h2>Ten link nie działa</h2>
          <p className="gtxt">Jest niepełny albo minęło już 30 minut. Wyślij sobie nowy, przyjdzie na mail z konta.</p>
          <BtnLink href="/forgot-password">Wyślij nowy link</BtnLink>
          <Link className="lnk wp11-mid" href={LOGIN} prefetch={false}>Wróć do logowania</Link>
        </div>
      ) : state === 'done' ? (
        <div className="wp11-form" role="status">
          <h2>Hasło zmienione!</h2>
          <p className="codemsg ok">Za chwilę otworzy się logowanie. Wejdź nickiem i nowym hasłem.</p>
          <BtnLink href={LOGIN} prefetch={false}>Zaloguj się teraz</BtnLink>
        </div>
      ) : (
        <form ref={form} method="post" className="wp11-form" onSubmit={submit} noValidate>
          <h2>Ustaw nowe hasło</h2>
          <PasswordField label="Nowe hasło" name="password" value={password} onChange={(e) => { setPassword(e.target.value); setWrong({}) }} error={wrong.password} autoComplete="new-password" placeholder={`min. ${SHORTEST} znaków`} autoFocus={!phone} />
          {password && <Strength password={password} />}
          <PasswordField label="Powtórz nowe hasło" name="again" value={again} onChange={(e) => { setAgain(e.target.value); setWrong({}) }} error={wrong.again} autoComplete="new-password" placeholder="jeszcze raz" />
          <ul className="wp11-need" aria-label="Wymagania">
            <Need met={password.length >= SHORTEST}>co najmniej {SHORTEST} znaków</Need>
            <Need met={matches}>oba pola takie same</Need>
          </ul>
          {wrong.link && <p className="codemsg bad" role="alert">{wrong.link} <Link href="/forgot-password">Wyślij nowy link</Link></p>}
          <Btn type="submit" off={state === 'busy'} style={{ width: '100%' }}>{state === 'busy' ? 'Zapisuję…' : 'Zapisz nowe hasło'}</Btn>
          <Link className="lnk wp11-mid" href={LOGIN} prefetch={false}>Wróć do logowania</Link>
        </form>
      )}
    </AuthScreen>
  )
}

/** One rule, ticked while somebody types. */
function Need({ met, children }: { met: boolean; children: React.ReactNode }) {
  return <li className={met ? 'on' : ''}><i aria-hidden className="ic ic-check" /><span className="sr-only">{met ? 'Jest: ' : 'Brakuje: '}</span><span>{children}</span></li>
}
