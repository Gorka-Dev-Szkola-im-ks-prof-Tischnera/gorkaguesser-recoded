'use client'

import { useId, useState, type ComponentProps, type ReactNode } from 'react'

/**
 * A labelled field on paper. `error` goes red under it and is read out with it; `hint` is there until something is wrong.
 * `end` is what sits inside the frame on the right: a counter, "pokaż".
 */
export function Field({ label, error, hint, end, ...input }: ComponentProps<'input'> & { label: string; error?: string; hint?: string; end?: ReactNode }) {
  const id = useId()
  const note = error ?? hint
  return (
    <div className={`fl ${error ? 'wp11-bad' : ''}`}>
      <span><label htmlFor={id}>{label}</label></span>
      <span className="field">
        <input id={id} aria-invalid={error ? true : undefined} aria-describedby={note ? `${id}-note` : undefined} {...input} />
        {end}
      </span>
      {note && <small id={`${id}-note`}>{note}</small>}
    </div>
  )
}

/** A password with "pokaż". Password managers find it by `autoComplete`: "current-password" or "new-password". */
export function PasswordField(props: Omit<ComponentProps<typeof Field>, 'type' | 'end'>) {
  const [seen, setSeen] = useState(false)
  return (
    <Field
      {...props}
      type={seen ? 'text' : 'password'}
      autoCapitalize="none"
      spellCheck={false}
      end={<button type="button" className="see" onClick={() => setSeen(!seen)}>{seen ? 'ukryj' : 'pokaż'}<span className="sr-only"> hasło</span></button>}
    />
  )
}

const WORDS = ['bardzo słabe', 'słabe', 'takie sobie', 'dobre', 'mocne']

/** 0 to 4: long enough, a digit, a sign that is neither letter nor digit, and longer still. Advice only, the server asks for 8 characters. */
const strengthOf = (password: string) => [password.length >= 8, /\d/.test(password), /[^a-zA-Z0-9]/.test(password), password.length >= 12].filter(Boolean).length

export function Strength({ password }: { password: string }) {
  const score = strengthOf(password)
  return (
    <p className={`wp11-str s${score}`} role="status">
      <span aria-hidden>{[1, 2, 3, 4].map((n) => <i key={n} className={n <= score ? 'on' : ''} />)}</span>
      Hasło: {WORDS[score]}
    </p>
  )
}
