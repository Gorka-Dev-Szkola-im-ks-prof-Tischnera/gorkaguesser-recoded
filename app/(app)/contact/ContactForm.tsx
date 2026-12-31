'use client'

import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import Link from 'next/link'
import { useRef, useState, type FormEvent } from 'react'
import { money } from '@/components/redesign/Island'
import { Btn } from '@/components/redesign/ui'
import { CONTACT_MAIL } from '@/components/site/pages'
import { Away, Field, Paper } from '@/components/site/parts'
import { sfx } from '@/lib/redesign/sfx'
import { CONTACT_CATEGORIES, contactCategoryMeta, type ContactCategory } from './categories'

/** What the API takes, for every kind of message. */
const LONGEST = 5000

/** The icon of each category, and what its message box asks for: the details we always end up asking for anyway. */
const LOOKS: Record<ContactCategory, { icon: string; ask: string }> = {
  konto: { icon: 'a-key', ask: 'Co się dzieje? Na przykład: nie przyszedł kod. Nie podawaj hasła.' },
  blad: { icon: 'i-alert', ask: 'Co robiłeś, co się stało i co powinno się stać? Telefon czy komputer?' },
  pomysl: { icon: 'j-rocket', ask: 'Opisz pomysł. Im konkretniej, tym łatwiej go zrobić.' },
  gracz: { icon: 'i-flag', ask: 'Co się stało, kiedy i gdzie: mecz, czat, nick?' },
  inne: { icon: 'j-wink', ask: 'Opisz sprawę.' },
}

export interface Draft {
  name: string
  email: string
  category: ContactCategory | null
  /** the nick a report is about */
  about: string
  subject: string
  text: string
}
type Required = 'category' | 'name' | 'email' | 'about' | 'text'
type Wrong = Partial<Record<Required, string>>

/** The fields in the order they stand on the page; the first wrong one gets the focus. */
const FIELDS: readonly Required[] = ['category', 'name', 'email', 'about', 'text']
const idOf = (field: Required) => `kontakt-${field}`

/**
 * The address a ticket is about is the one thing we always ask for first, so a link that knows it (`?email=`) writes it into the message as well.
 * A guest can still change the reply address above it.
 */
export const draftFrom = (category: ContactCategory | null, email: string | null): Draft => ({
  name: '', email: email ?? '', category, about: '', subject: '', text: email ? `Adres, którego dotyczy zgłoszenie: ${email}\n\n` : '',
})

/** The nick without the @ people put in front of it. */
const nickIn = (typed: string) => typed.trim().replace(/^@+/, '')

function mistakes(d: Draft, guest: boolean): Wrong {
  const wrong: Wrong = {}
  if (!d.category) wrong.category = 'Wybierz, o co chodzi.'
  if (guest && !d.name.trim()) wrong.name = 'Wpisz imię albo nick.'
  if (guest && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) wrong.email = 'Bez poprawnego adresu nie odpiszemy.'
  if (d.category === 'gracz' && !nickIn(d.about)) wrong.about = 'Wpisz nick gracza, którego zgłaszasz.'
  if (!d.text.trim()) wrong.text = 'Napisz chociaż jedno zdanie.'
  return wrong
}

/** Build-time, like every NEXT_PUBLIC_ value. Without it (local work) no widget renders and the server skips the check outside production (lib/turnstile.ts). */
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY

/** A message to the team. A guest signs it and passes the bot check, a player only writes. */
export function ContactForm({ draft, change, guest, helpUrl, onSent }: { draft: Draft; change: (part: Partial<Draft>) => void; guest: boolean; /** GorkaAPI's step-by-step help, or null when the issuer is not configured */ helpUrl: string | null; onSent: () => void }) {
  const [wrong, setWrong] = useState<Wrong>({})
  const [refused, setRefused] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // A token works once: after every failed try the widget has to make a new one.
  const [token, setToken] = useState<string | null>(null)
  const widget = useRef<TurnstileInstance | undefined>(undefined)

  const put = (part: Partial<Draft>) => {
    change(part)
    setWrong((w) => ({ ...w, ...Object.fromEntries(Object.keys(part).map((k) => [k, undefined])) }))
  }
  const input = (field: Exclude<Required, 'category'>) => ({
    id: idOf(field),
    name: field,
    value: draft[field],
    onChange: (e: { target: { value: string } }) => put({ [field]: e.target.value }),
    'aria-invalid': wrong[field] ? true : undefined,
    'aria-describedby': wrong[field] ? `${idOf(field)}-blad` : undefined,
  })

  const refuse = (why: string) => {
    sfx.play('nope')
    setRefused(why)
    setToken(null)
    widget.current?.reset()
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const found = mistakes(draft, guest)
    const first = FIELDS.find((f) => found[f])
    setWrong(found)
    setRefused(null)
    if (first) {
      sfx.play('nope')
      document.getElementById(idOf(first))?.focus()
      return
    }
    const captchaToken = guest && SITE_KEY ? (token ?? widget.current?.getResponse()) : undefined
    if (guest && SITE_KEY && !captchaToken) return refuse('Poczekaj, aż sprawdzimy, że nie jesteś botem, i wyślij jeszcze raz.')

    setBusy(true)
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(guest ? { name: draft.name.trim(), email: draft.email.trim(), captchaToken } : {}),
        category: draft.category,
        subject: draft.subject.trim() || undefined,
        reportedPlayer: draft.category === 'gracz' ? nickIn(draft.about) : undefined,
        message: draft.text.trim(),
      }),
    }).catch(() => null)
    setBusy(false)
    if (res?.ok) {
      sfx.play('sent')
      onSent()
      return
    }
    const data = (await res?.json().catch(() => null)) as { error?: unknown } | null | undefined
    refuse(typeof data?.error === 'string' ? data.error : 'Nie udało się wysłać. Sprawdź internet i spróbuj jeszcze raz.')
  }

  const picked = draft.category && contactCategoryMeta(draft.category)
  return (
    <Paper>
      <h2>Napisz do nas</h2>
      <p>Odpowiada człowiek z Górka Dev, zwykle w dwa dni. {guest ? 'Konto nie jest potrzebne.' : 'Odpowiedź znajdziesz tutaj i w powiadomieniach.'}</p>
      <noscript>
        <style>{'#kontakt-form{display:none}'}</style>
        <p>Formularz działa tylko z włączonym JavaScriptem. Napisz na <a href={`mailto:${CONTACT_MAIL}`}>{CONTACT_MAIL}</a>.</p>
      </noscript>
      <form id="kontakt-form" onSubmit={submit} noValidate>
        <div className="gkat" role="radiogroup" aria-label="O co chodzi?" aria-required aria-invalid={wrong.category ? true : undefined} aria-describedby={wrong.category || picked ? 'kontakt-category-note' : undefined}>
          {CONTACT_CATEGORIES.map(({ slug, label }, k) => (
            <label key={slug} className={draft.category === slug ? 'on' : ''}>
              <input id={k ? undefined : idOf('category')} type="radio" name="category" value={slug} checked={draft.category === slug} onChange={() => put({ category: slug })} />
              <span aria-hidden className={`ic ${LOOKS[slug].icon}`} />{label}
            </label>
          ))}
        </div>
        {(wrong.category || picked) && <p id="kontakt-category-note" className={wrong.category ? 'codemsg wp12-refused' : 'wp12-hint'}>{wrong.category ?? `${picked?.hint}.`}</p>}
        {draft.category === 'konto' && (
          <p className="gbot wp12-first">
            <span>Zanim napiszesz, często wystarcza: <Link href="/forgot-password">Nie pamiętam hasła</Link>{helpUrl && <> albo <Away href={helpUrl}>Szkolne konto krok po kroku</Away></>}.</span>
          </p>
        )}
        <div className="gfm">
          {guest && (
            <div className="gf2">
              <Field id={idOf('name')} name="Imię albo nick" wrong={wrong.name}><input type="text" maxLength={100} placeholder="np. Kanapka 42" autoComplete="nickname" {...input('name')} /></Field>
              <Field id={idOf('email')} name="Twój e-mail" wrong={wrong.email}><input type="email" maxLength={254} placeholder="tu przyjdzie odpowiedź" autoComplete="email" {...input('email')} /></Field>
            </div>
          )}
          {draft.category === 'gracz' && (
            <Field id={idOf('about')} name="Nick gracza, którego zgłaszasz" wrong={wrong.about}><input type="text" maxLength={40} placeholder="dokładnie tak, jak w grze" autoComplete="off" autoCapitalize="none" spellCheck={false} {...input('about')} /></Field>
          )}
          <Field id="kontakt-temat" name="Temat, jeśli chcesz"><input id="kontakt-temat" type="text" name="subject" maxLength={200} placeholder={picked ? picked.subject : 'Krótko, o co chodzi'} autoComplete="off" value={draft.subject} onChange={(e) => change({ subject: e.target.value })} /></Field>
          <Field id={idOf('text')} name="Wiadomość" wrong={wrong.text}><textarea rows={5} maxLength={LONGEST} placeholder={LOOKS[draft.category ?? 'inne'].ask} {...input('text')} /></Field>
          {guest && SITE_KEY && (
            <div>
              <Turnstile ref={widget} siteKey={SITE_KEY} onSuccess={setToken} onExpire={() => setToken(null)} onError={() => setToken(null)} options={{ theme: 'light', language: 'pl', size: 'flexible', appearance: 'interaction-only' }} />
              <p className="gbot"><i aria-hidden>{token ? '✓' : '…'}</i><span>{token ? 'Sprawdziliśmy, że nie jesteś botem.' : 'Sprawdzamy, czy nie jesteś botem.'} Robi to Cloudflare Turnstile.</span></p>
            </div>
          )}
        </div>
        {refused && <p className="codemsg bad wp12-refused" role="alert">{refused}</p>}
        <div className="gcta">
          <Btn type="submit" data-sfx="none" off={busy}>{busy ? 'Wysyłam…' : 'Wyślij'}</Btn>
          {draft.text && <small className="wp12-count">{money(draft.text.length)} / {money(LONGEST)}</small>}
        </div>
      </form>
    </Paper>
  )
}
