'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { signIn } from 'next-auth/react'
import { prefersReducedMotion } from '@/lib/reducedMotion'
import { sfx } from '@/lib/redesign/sfx'
import { Btn } from '@/components/redesign/ui'
import { Field, PasswordField } from './Field'
import { InPlace } from './InPlace'

interface Wrong {
  nick?: string
  password?: string
  /** the pair, not one of the two */
  both?: string
}

/** The paper of a phone slides up first (.3s in pages.css), so the place to scroll to is only known after that. */
const PAPER_MS = 320

/**
 * An account made with a nick and a password, before the school login. They work for good; no new ones are made this way.
 * `reveal`: it was just unfolded on a phone, where a low screen would leave its button under the edge.
 */
export function OldAccount({ returnTo, notice, focus, reveal, onForgot }: { returnTo: string; notice?: string; focus: boolean; reveal: boolean; onForgot: () => void }) {
  const [wrong, setWrong] = useState<Wrong>({})
  const [state, setState] = useState<'' | 'busy' | 'in'>('')
  const form = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (!reveal) return
    const timer = setTimeout(() => form.current?.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' }), PAPER_MS)
    return () => clearTimeout(timer)
  }, [reveal])

  const fail = (what: Wrong, field: 'username' | 'password') => {
    setWrong(what)
    sfx.play('nope')
    const input = form.current?.elements.namedItem(field)
    if (input instanceof HTMLInputElement) {
      input.focus()
      input.select()
    }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (state) return
    const data = new FormData(e.currentTarget)
    const username = String(data.get('username') ?? '').trim()
    const password = String(data.get('password') ?? '')
    if (!username) return fail({ nick: 'Wpisz nick z gry.' }, 'username')
    if (!password) return fail({ password: 'Wpisz hasło do tego konta.' }, 'password')
    setWrong({})
    setState('busy')
    // A wrong nick, a wrong password and too many tries all come back the same: the server does not say which accounts exist.
    const result = await signIn('credentials', { username, password, redirect: false }).catch(() => null)
    if (!result) {
      setState('')
      return fail({ both: 'Nie ma połączenia z serwerem. Spróbuj jeszcze raz.' }, 'password')
    }
    if (result.error) {
      setState('')
      return fail({ both: 'Zły nick albo hasło. Nick to ten z małpą (@), nie nazwa, którą widzą inni.' }, 'password')
    }
    setState('in')
    sfx.play('good')
    // a full load, not a client one: every number on the next page belongs to somebody else now
    window.location.assign(returnTo)
  }

  return (
    <form ref={form} method="post" className="wp11-form" onSubmit={submit} onInput={() => setWrong({})} noValidate>
      <Field label="Nick" name="username" error={wrong.nick} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="nick z gry" autoFocus={focus} />
      <PasswordField label="Hasło" name="password" error={wrong.password} autoComplete="current-password" placeholder="Twoje hasło" />
      {wrong.both && <p className="codemsg bad" role="alert">{wrong.both}</p>}
      {state === 'in' ? <p className="codemsg ok" role="status">Zalogowano. Wchodzisz do gry.</p> : notice && !wrong.both && <p className="codemsg ok" role="status">{notice}</p>}
      <div className="logl wp11-end">
        <InPlace className="lnk" href="/forgot-password" onGo={onForgot}>Nie pamiętam hasła</InPlace>
        <Btn type="submit" off={!!state}>{state ? 'Loguję…' : 'Zaloguj'}</Btn>
      </div>
    </form>
  )
}
