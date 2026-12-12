'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import Footer from '@/components/Footer'
import { ggArt, ggIcon, type GGIconGroup } from '@/lib/ggAssets'
import { GGEmptyState, GGHeading, GGPanel, GGSticker } from '@/components/gg'
import {
  CONTACT_CATEGORIES,
  contactCategoryMeta,
  type ContactCategory,
} from './categories'
import { CategoryTape } from './CategoryTape'
import './contact.css'

const CONTACT_CARDS = [
  {
    icon: ggIcon('emoji', 'alien'),
    label: 'Discord',
    value: 'discord.gg/8ZwGyV73E8',
    href: 'https://discord.gg/8ZwGyV73E8',
    tilt: 'rotate-[0.5deg]',
  },
  {
    icon: ggIcon('object', 'book'),
    label: 'E-mail',
    value: 'kontakt@gorkaguesser.pl',
    href: 'mailto:kontakt@gorkaguesser.pl',
    tilt: '-rotate-[0.5deg]',
  },
]

/** One picture per category, so the tiles read at a glance on a phone. */
const CATEGORY_ICON: Record<ContactCategory, [GGIconGroup, string]> = {
  konto: ['object', 'key'],
  blad: ['emoji', 'ladybug'],
  pomysl: ['fun', 'rocket'],
  gracz: ['fun', 'flag'],
  inne: ['ui', 'bubble-dots'],
}

/** What the message box asks for, per category: the details we always end up asking for anyway. */
const MESSAGE_PLACEHOLDER: Record<ContactCategory, string> = {
  konto:
    'Co się dzieje? Na przykład: nie mogę się zalogować, szkolny mail ma już konto, nie przyszedł kod.',
  blad: 'Co robiłeś, co się stało i co powinno się stać? Telefon czy komputer?',
  pomysl: 'Opisz pomysł. Im konkretniej, tym łatwiej go zrobić.',
  gracz: 'Co się stało, kiedy i gdzie (tryb gry, czat, mecz)?',
  inne: 'Opisz sprawę…',
}

const STATUS_STYLES: Record<string, string> = {
  open: 'bg-[var(--gg-yellow)] text-[#141118]',
  closed: 'bg-[var(--gg-track)] text-[var(--gg-ink)]',
  solved: 'bg-[var(--gg-lime)] text-[#141118]',
}
const STATUS_LABELS: Record<string, string> = { open: 'Otwarte', closed: 'Zamknięte', solved: 'Rozwiązane' }

/** The hard-bordered status tape used on every ticket row. */
function StatusTape({ status, className = '' }: { status: string; className?: string }) {
  return (
    <span
      className={`inline-block flex-none -rotate-2 border-2 border-[var(--gg-edge)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[0.5px] shadow-[1px_1px_0_var(--gg-shadow)] ${STATUS_STYLES[status] ?? STATUS_STYLES.closed} ${className}`}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  )
}

/** Field labels. The shared GGLabel is 9 px, under this page's 11 px floor. */
function FieldLabel({ children, htmlFor, as = 'label' }: { children: React.ReactNode; htmlFor?: string; as?: 'label' | 'span' }) {
  const className = 'font-mono text-[12px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]'
  if (as === 'span') return <span className={className}>{children}</span>
  return (
    <label htmlFor={htmlFor} className={className}>
      {children}
    </label>
  )
}

function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null
  return (
    <span id={id} className="font-ui text-[13px] font-bold text-[var(--gg-pink)]">
      {children}
    </span>
  )
}

const FIELD_CLASS =
  'w-full min-h-[48px] border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-[13px] py-[11px] text-[16px] text-[var(--gg-ink)] outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)] focus:shadow-[0_0_0_3px_rgb(255_61_154_/_0.25)]'
const FIELD_ERROR_CLASS = 'border-solid border-[var(--gg-pink)]'

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'przed chwilą'
  if (m < 60) return `${m} min temu`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} godz. temu`
  return `${Math.floor(h / 24)} dni temu`
}

interface ThreadSummary {
  id: number
  subject: string
  status: string
  category?: string | null
  updatedAt: string
  messages: { body: string }[]
}

interface Message {
  id: number
  body: string
  isAdmin: boolean
  createdAt: string
  author: { username: string } | null
  guestName: string | null
}

interface Thread extends ThreadSummary {
  messages: Message[]
}

/** Four bouncing die-cut squares: the design's loading tell. */
function LoadingBlocks() {
  return (
    <div className="flex items-center justify-center gap-2.5 py-12">
      {['var(--gg-pink)', 'var(--gg-yellow)', 'var(--gg-lime)', 'var(--gg-cyan)'].map((colour, i) => (
        <span
          key={colour}
          aria-hidden
          className="h-3 w-3 border-2 border-[var(--gg-edge)]"
          style={{ background: colour, animation: `ggbounce 1s ease-in-out ${i * 0.15}s infinite` }}
        />
      ))}
      <span className="sr-only">Ładowanie…</span>
    </div>
  )
}

function ThreadView({ threadId, onBack }: { threadId: number; onBack: () => void }) {
  const [thread, setThread] = useState<Thread | null>(null)
  const [failed, setFailed] = useState(false)
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)
  const [replyError, setReplyError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    fetch(`/api/contact/threads/${threadId}`)
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status))
        return (await r.json()) as Thread
      })
      .then((t) => {
        if (alive) setThread(t)
      })
      .catch(() => {
        if (alive) setFailed(true)
      })
    return () => {
      alive = false
    }
  }, [threadId])

  async function sendReply() {
    if (!reply.trim() || !thread || sending) return
    setSending(true)
    setReplyError(null)
    try {
      const res = await fetch(`/api/contact/threads/${thread.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: reply.trim() }),
      })
      if (res.ok) {
        const msg = (await res.json()) as Message
        setThread((t) => (t ? { ...t, messages: [...t.messages, msg] } : t))
        setReply('')
        return
      }
      const data = (await res.json().catch(() => null)) as { error?: unknown } | null
      setReplyError(typeof data?.error === 'string' ? data.error : 'Nie udało się wysłać odpowiedzi.')
    } catch {
      setReplyError('Nie udało się wysłać odpowiedzi. Sprawdź połączenie.')
    } finally {
      setSending(false)
    }
  }

  const backButton = (
    <button
      type="button"
      onClick={onBack}
      className="mb-4 inline-flex min-h-11 cursor-pointer items-center gap-2 border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-1.5 font-ui text-[13px] font-bold uppercase tracking-[0.5px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={ggIcon('ui', 'arrow-left')} alt="" aria-hidden draggable={false} className="w-3.5" />
      Powrót
    </button>
  )

  if (failed) {
    return (
      <GGPanel title={<h1 className="m-0 inline">Zgłoszenie</h1>} tilt="l" bodyClassName="p-5">
        {backButton}
        <p role="alert" className="m-0 font-ui text-[15px] text-[var(--gg-ink)]">
          Nie udało się wczytać tej rozmowy. Odśwież stronę albo wróć do listy.
        </p>
      </GGPanel>
    )
  }

  if (!thread) return <LoadingBlocks />

  return (
    <GGPanel
      title={<h1 className="m-0 inline">{thread.subject}</h1>}
      tilt="l"
      action={<StatusTape status={thread.status} />}
      bodyClassName="p-4 sm:p-5"
    >
      {backButton}

      <div className="mb-4 max-h-[60vh] space-y-3 overflow-y-auto sm:max-h-80">
        {thread.messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.isAdmin ? 'justify-end' : ''}`}>
            <div
              className={`max-w-[85%] border-[3px] border-[var(--gg-edge)] px-3.5 py-2.5 text-[15px] shadow-[3px_3px_0_var(--gg-shadow)] ${
                msg.isAdmin
                  ? 'rotate-[0.4deg] bg-[var(--gg-purple)] text-white'
                  : '-rotate-[0.4deg] bg-[var(--gg-paper)] text-[var(--gg-ink)]'
              }`}
            >
              <p className="m-0 whitespace-pre-wrap break-words font-ui leading-relaxed">{msg.body}</p>
              <p
                className={`m-0 mt-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.5px] ${msg.isAdmin ? 'text-white/75' : 'text-[var(--gg-meta)]'}`}
              >
                {msg.isAdmin ? (msg.author?.username ?? 'Moderator') : (msg.author?.username ?? msg.guestName ?? 'Ty')}
                {' · '}
                {timeAgo(msg.createdAt)}
              </p>
            </div>
          </div>
        ))}
      </div>

      {thread.status !== 'closed' ? (
        <div className="flex flex-col gap-2 border-t-2 border-dashed border-[var(--gg-rule)] pt-4">
          <div className="flex gap-2.5">
            <textarea
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void sendReply()
                }
              }}
              placeholder="Napisz odpowiedź…"
              aria-label="Odpowiedź"
              rows={2}
              maxLength={5000}
              className={`${FIELD_CLASS} flex-1 resize-none font-ui`}
            />
            <button
              type="button"
              onClick={() => void sendReply()}
              disabled={sending || !reply.trim()}
              aria-label="Wyślij odpowiedź"
              className="gg-contact-submit min-h-12 flex-none -rotate-1 cursor-pointer self-end rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-4 py-3 font-display text-sm uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-edge)] disabled:cursor-not-allowed disabled:opacity-50"
              style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
            >
              Wyślij →
            </button>
          </div>
          {replyError && (
            <p role="alert" className="m-0 font-ui text-[13px] font-bold text-[var(--gg-pink)]">
              {replyError}
            </p>
          )}
        </div>
      ) : (
        <p className="m-0 border-t-2 border-dashed border-[var(--gg-rule)] pt-4 text-center font-mono text-[12px] font-bold uppercase tracking-[1px] text-[var(--gg-meta)]">
          Wątek zamknięty
        </p>
      )}
    </GGPanel>
  )
}

/**
 * Build-time, like every NEXT_PUBLIC_ value. Without it (local dev) no widget
 * renders and the server skips the check outside production (lib/turnstile.ts).
 */
const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY

type FormState = {
  name: string
  email: string
  category: ContactCategory | null
  subject: string
  reportedPlayer: string
  message: string
}
type FieldName = 'name' | 'email' | 'category' | 'reportedPlayer' | 'message'
type FormErrors = Partial<Record<FieldName, string>>

/** The order a failed submit looks for the first field to focus. */
const FIELD_ORDER: FieldName[] = ['name', 'email', 'category', 'reportedPlayer', 'message']
const FIELD_ID: Record<FieldName, string> = {
  name: 'contact-name',
  email: 'contact-email',
  category: 'contact-category-first',
  reportedPlayer: 'contact-reported',
  message: 'contact-message',
}

function initialForm(category: ContactCategory | null, email: string | null): FormState {
  return {
    name: '',
    email: email ?? '',
    category,
    subject: '',
    reportedPlayer: '',
    // The address a ticket is about is the one thing support always asks for
    // first, so a link that already knows it (GorkaAPI's "napisz do nas" sends
    // ?kategoria=konto&email=...) writes it into the message as well. A guest
    // can still change the reply address above it.
    message: email ? `Adres, którego dotyczy zgłoszenie: ${email}\n\n` : '',
  }
}

export interface ContactClientProps {
  /** From `?kategoria=`, already validated by the server page. */
  initialCategory: ContactCategory | null
  /** From `?email=`, already validated by the server page. */
  initialEmail: string | null
  /** GorkaAPI's step-by-step help, or null when the issuer is not configured. */
  helpUrl: string | null
}

export function ContactClient({ initialCategory, initialEmail, helpUrl }: ContactClientProps) {
  const { data: session, status } = useSession()
  const [form, setForm] = useState<FormState>(() => initialForm(initialCategory, initialEmail))
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  // Guests only: the page is public (proxy.ts), and a logged-out POST has to
  // carry a Turnstile token. A token is single-use, so the widget is reset
  // after every failed submit.
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const turnstileRef = useRef<TurnstileInstance | undefined>(undefined)
  const [threads, setThreads] = useState<ThreadSummary[]>([])
  const [activeThreadId, setActiveThreadId] = useState<number | null>(null)

  const signedIn = Boolean(session?.user?.id)

  useEffect(() => {
    if (!session?.user?.id) return
    let alive = true
    fetch('/api/contact')
      .then((r) => r.json())
      .then((d) => {
        if (alive) setThreads(Array.isArray(d) ? d : [])
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [session])

  function validate(): FormErrors {
    const e: FormErrors = {}
    if (!signedIn && !form.name.trim()) e.name = 'Wpisz imię albo nick'
    if (!signedIn && !form.email.trim()) e.email = 'Wpisz e-mail, na który mamy odpisać'
    else if (!signedIn && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = 'To nie wygląda na adres e-mail'
    if (!form.category) e.category = 'Wybierz, czego dotyczy wiadomość'
    if (form.category === 'gracz' && !form.reportedPlayer.trim().replace(/^@+/, '')) {
      e.reportedPlayer = 'Wpisz nick gracza, którego zgłaszasz'
    }
    if (!form.message.trim()) e.message = 'Napisz, w czym pomóc'
    return e
  }

  function focusFirstError(errs: FormErrors) {
    const first = FIELD_ORDER.find((f) => errs[f])
    if (!first) return
    // Next frame: the field may only now be rendered with its error state.
    requestAnimationFrame(() => document.getElementById(FIELD_ID[first])?.focus())
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (loading) return
    const errs = validate()
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      focusFirstError(errs)
      return
    }
    setErrors({})
    setSubmitError(null)

    const isGuest = !signedIn
    const token = isGuest && TURNSTILE_SITE_KEY ? captchaToken ?? turnstileRef.current?.getResponse() ?? null : null
    if (isGuest && TURNSTILE_SITE_KEY && !token) {
      setSubmitError('Potwierdź, że nie jesteś robotem.')
      turnstileRef.current?.reset()
      return
    }

    const payload = {
      ...(isGuest ? { name: form.name.trim(), email: form.email.trim() } : {}),
      category: form.category ?? undefined,
      subject: form.subject.trim() || undefined,
      reportedPlayer: form.category === 'gracz' ? form.reportedPlayer.trim().replace(/^@+/, '') : undefined,
      message: form.message.trim(),
      ...(token ? { captchaToken: token } : {}),
    }

    setLoading(true)
    let res: Response | null = null
    try {
      res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
    } catch {
      res = null
    }
    setLoading(false)

    if (res?.ok) {
      const { threadId } = (await res.json()) as { threadId: number }
      setSent(true)
      setCaptchaToken(null)
      if (signedIn) {
        fetch('/api/contact')
          .then((r) => r.json())
          .then((d) => setThreads(Array.isArray(d) ? d : []))
          .catch(() => {})
        setActiveThreadId(threadId)
      }
      return
    }

    const data = res ? ((await res.json().catch(() => null)) as { error?: unknown } | null) : null
    setSubmitError(
      typeof data?.error === 'string'
        ? data.error
        : 'Nie udało się wysłać wiadomości. Sprawdź połączenie i spróbuj ponownie.',
    )
    // Whatever went wrong, that token is spent now.
    setCaptchaToken(null)
    turnstileRef.current?.reset()
  }

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }))
    if (key in FIELD_ID && errors[key as FieldName]) setErrors((er) => ({ ...er, [key]: undefined }))
  }

  if (activeThreadId) {
    return (
      <>
        <div className="mx-auto max-w-[720px] px-4 py-8 pb-28 sm:px-[clamp(1rem,4vw,2.5rem)] sm:py-12">
          <ThreadView threadId={activeThreadId} onBack={() => setActiveThreadId(null)} />
        </div>
        <Footer />
      </>
    )
  }

  const picked = form.category ? contactCategoryMeta(form.category) : null

  return (
    <>
      <div className="mx-auto max-w-[1050px] px-4 py-7 pb-28 sm:px-[clamp(1rem,4vw,2.5rem)] sm:py-9">
        {/* ── HEADER ───────────────────────────────────────────────────── */}
        <div className="mb-2 flex flex-wrap items-end gap-4">
          <GGHeading level={1} className="m-0" style={{ textShadow: '3px 3px 0 var(--gg-cyan)' }}>
            Kontakt
          </GGHeading>
          <GGSticker art="blobThinking" rotate={5} float={4.4} className="w-[64px]" />
        </div>
        <p className="m-0 mb-6 max-w-[640px] font-ui text-[15px] text-[var(--gg-muted)]">
          Coś nie działa? Masz pomysł? Wybierz, o co chodzi, i napisz. Odpisujemy w ciągu 24–48 godzin.
        </p>

        <div className="grid items-start gap-[26px] lg:grid-cols-[minmax(0,1fr)_320px]">
          {/* ── FORM ───────────────────────────────────────────────────── */}
          <GGPanel title={<h2 className="m-0 inline">Napisz do nas</h2>} tilt="l" bodyClassName="p-4 sm:p-[18px]">
            {sent ? (
              <div className="flex flex-col items-center gap-4 py-10 text-center" role="status">
                <GGSticker art="blobCelebrate" rotate={-5} float={3.8} className="w-[92px]" />
                <div>
                  <GGHeading level={3} className="m-0" style={{ textShadow: '3px 3px 0 var(--gg-lime)' }}>
                    Wiadomość wysłana!
                  </GGHeading>
                  <p className="m-0 mt-2 max-w-sm font-ui text-[15px] text-[var(--gg-muted)]">
                    {signedIn
                      ? 'Odpowiedź zobaczysz tutaj, w „Twoich zgłoszeniach”.'
                      : 'Odpiszemy na Twój adres e-mail w ciągu 24–48 godzin. Zajrzyj też do spamu.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSent(false)
                    setForm(initialForm(null, null))
                  }}
                  className="min-h-11 cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-2 font-ui text-[13px] font-bold uppercase tracking-[0.5px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
                >
                  Wyślij kolejną wiadomość
                </button>
              </div>
            ) : status === 'loading' ? (
              <LoadingBlocks />
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
                {/* Step 1: what is it about. Real radios under the tiles, so the
                    arrow keys and screen readers get a proper group. */}
                <fieldset
                  className="m-0 flex flex-col gap-2 border-0 p-0"
                  aria-describedby={errors.category ? 'contact-category-error' : picked ? 'contact-category-hint' : undefined}
                >
                  <legend className="mb-2 p-0">
                    <FieldLabel as="span">Czego dotyczy? *</FieldLabel>
                  </legend>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {CONTACT_CATEGORIES.map(({ slug, label }, i) => {
                      const active = form.category === slug
                      const [group, name] = CATEGORY_ICON[slug]
                      return (
                        <label
                          key={slug}
                          className={`gg-contact-tile ${slug === 'inne' ? 'col-span-2 sm:col-span-1' : ''}`}
                          data-picked={active}
                        >
                          <input
                            id={i === 0 ? FIELD_ID.category : undefined}
                            type="radio"
                            name="category"
                            value={slug}
                            checked={active}
                            onChange={() => setField('category', slug)}
                            className="sr-only"
                          />
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={ggIcon(group, name)}
                            alt=""
                            aria-hidden
                            draggable={false}
                            className="gg-contact-tile-icon"
                          />
                          <span className="font-ui text-[14px] font-bold leading-tight">{label}</span>
                        </label>
                      )
                    })}
                  </div>
                  {errors.category ? (
                    <FieldError id="contact-category-error">{errors.category}</FieldError>
                  ) : picked ? (
                    <span id="contact-category-hint" className="font-ui text-[13px] text-[var(--gg-muted)]">
                      {picked.hint}
                    </span>
                  ) : null}
                </fieldset>

                {form.category === 'konto' && (
                  <div className="flex flex-col gap-2 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-cyan)] p-3.5 text-[#141118] shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
                    <p className="m-0 font-ui text-[14px] font-bold">Zanim napiszesz, to często wystarcza:</p>
                    <ul className="m-0 flex list-none flex-col gap-1 p-0">
                      <li>
                        <Link
                          href="/forgot-password"
                          className="inline-flex min-h-11 items-center font-ui text-[14px] font-bold text-[#141118] underline decoration-2 underline-offset-4"
                        >
                          Nie pamiętam hasła
                        </Link>
                      </li>
                      {helpUrl && (
                        <li>
                          <a
                            href={helpUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-11 items-center font-ui text-[14px] font-bold text-[#141118] underline decoration-2 underline-offset-4"
                          >
                            Szkolne konto GorkaAPI krok po kroku
                            <span className="sr-only"> (otwiera się w nowej karcie)</span>
                          </a>
                        </li>
                      )}
                    </ul>
                  </div>
                )}

                {!signedIn && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <FieldLabel htmlFor={FIELD_ID.name}>Imię albo nick *</FieldLabel>
                      <input
                        id={FIELD_ID.name}
                        type="text"
                        name="name"
                        autoComplete="nickname"
                        maxLength={100}
                        value={form.name}
                        onChange={(e) => setField('name', e.target.value)}
                        placeholder="Jak mamy się zwracać?"
                        aria-invalid={errors.name ? true : undefined}
                        aria-describedby={errors.name ? 'contact-name-error' : undefined}
                        className={`${FIELD_CLASS} font-ui font-bold ${errors.name ? FIELD_ERROR_CLASS : ''}`}
                      />
                      <FieldError id="contact-name-error">{errors.name}</FieldError>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <FieldLabel htmlFor={FIELD_ID.email}>E-mail do odpowiedzi *</FieldLabel>
                      <input
                        id={FIELD_ID.email}
                        type="email"
                        name="email"
                        autoComplete="email"
                        inputMode="email"
                        maxLength={254}
                        value={form.email}
                        onChange={(e) => setField('email', e.target.value)}
                        placeholder="twoj@email.pl"
                        aria-invalid={errors.email ? true : undefined}
                        aria-describedby={errors.email ? 'contact-email-error' : undefined}
                        className={`${FIELD_CLASS} font-mono ${errors.email ? FIELD_ERROR_CLASS : ''}`}
                      />
                      <FieldError id="contact-email-error">{errors.email}</FieldError>
                    </div>
                  </div>
                )}

                {form.category === 'gracz' && (
                  <div className="flex flex-col gap-1.5">
                    <FieldLabel htmlFor={FIELD_ID.reportedPlayer}>Nick zgłaszanego gracza *</FieldLabel>
                    <div className="flex items-stretch">
                      <span
                        aria-hidden
                        className="flex items-center border-[3px] border-r-0 border-dashed border-[var(--gg-sketch)] bg-[var(--gg-card)] px-3 font-mono text-[16px] font-bold text-[var(--gg-meta)]"
                      >
                        @
                      </span>
                      <input
                        id={FIELD_ID.reportedPlayer}
                        type="text"
                        name="reportedPlayer"
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        maxLength={40}
                        value={form.reportedPlayer}
                        onChange={(e) => setField('reportedPlayer', e.target.value)}
                        placeholder="nick"
                        aria-invalid={errors.reportedPlayer ? true : undefined}
                        aria-describedby={errors.reportedPlayer ? 'contact-reported-error' : undefined}
                        className={`${FIELD_CLASS} font-mono ${errors.reportedPlayer ? FIELD_ERROR_CLASS : ''}`}
                      />
                    </div>
                    <FieldError id="contact-reported-error">{errors.reportedPlayer}</FieldError>
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <FieldLabel htmlFor="contact-subject">Temat (nieobowiązkowy)</FieldLabel>
                  <input
                    id="contact-subject"
                    type="text"
                    name="subject"
                    maxLength={200}
                    value={form.subject}
                    onChange={(e) => setField('subject', e.target.value)}
                    placeholder={picked ? picked.subject : 'Krótko, o co chodzi'}
                    className={`${FIELD_CLASS} font-ui`}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <FieldLabel htmlFor={FIELD_ID.message}>Wiadomość *</FieldLabel>
                  <textarea
                    id={FIELD_ID.message}
                    name="message"
                    value={form.message}
                    onChange={(e) => setField('message', e.target.value)}
                    rows={6}
                    maxLength={5000}
                    placeholder={MESSAGE_PLACEHOLDER[form.category ?? 'inne']}
                    aria-invalid={errors.message ? true : undefined}
                    aria-describedby={errors.message ? 'contact-message-error' : undefined}
                    className={`${FIELD_CLASS} resize-y font-ui ${errors.message ? FIELD_ERROR_CLASS : ''}`}
                  />
                  <FieldError id="contact-message-error">{errors.message}</FieldError>
                </div>

                {!signedIn && TURNSTILE_SITE_KEY && (
                  <div className="flex justify-center sm:justify-end">
                    <Turnstile
                      ref={turnstileRef}
                      siteKey={TURNSTILE_SITE_KEY}
                      onSuccess={(t) => setCaptchaToken(t)}
                      onExpire={() => setCaptchaToken(null)}
                      onError={() => setCaptchaToken(null)}
                      options={{ theme: 'auto' }}
                    />
                  </div>
                )}

                {submitError && (
                  <p role="alert" className="m-0 font-ui text-[14px] font-bold text-[var(--gg-pink)] sm:self-end">
                    {submitError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="gg-contact-submit mt-1 flex min-h-[56px] cursor-pointer items-center justify-center gap-2 self-stretch rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-7 py-3 font-display text-[18px] uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-edge)] disabled:cursor-not-allowed disabled:opacity-60 sm:-rotate-1 sm:self-end"
                  style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
                >
                  {loading ? (
                    <>
                      <span
                        aria-hidden
                        className="h-4 w-4 flex-none border-[3px] border-white/30 border-t-white"
                        style={{ animation: 'ggspin 0.9s linear infinite' }}
                      />
                      Wysyłanie…
                    </>
                  ) : (
                    'Wyślij →'
                  )}
                </button>
              </form>
            )}
          </GGPanel>

          {/* ── SIDEBAR ────────────────────────────────────────────────── */}
          <aside className="flex flex-col gap-[18px]">
            {session && (
              <GGPanel title={<h2 className="m-0 inline">Twoje zgłoszenia</h2>} tilt="l">
                {threads.length > 0 ? (
                  threads.map((t, i) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveThreadId(t.id)}
                      className={`flex min-h-14 w-full cursor-pointer items-start gap-2.5 border-0 bg-transparent px-3.5 py-3 text-left transition-colors hover:bg-[var(--gg-paper)] ${i < threads.length - 1 ? 'border-b-2 border-dashed border-[var(--gg-rule)]' : ''}`}
                    >
                      <StatusTape status={t.status} className="mt-0.5" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-ui text-[14px] font-bold text-[var(--gg-ink)]">{t.subject}</span>
                        <span className="block truncate font-ui text-[13px] text-[var(--gg-muted)]">
                          {t.messages[0]?.body ?? ''}
                        </span>
                        <span className="mt-1 flex flex-wrap items-center gap-2">
                          <CategoryTape category={t.category} />
                          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.5px] text-[var(--gg-meta)]">
                            {timeAgo(t.updatedAt)}
                          </span>
                        </span>
                      </span>
                    </button>
                  ))
                ) : (
                  <GGEmptyState
                    icon={
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={ggIcon('ui', 'bubble-dots')} alt="" aria-hidden draggable={false} className="w-[38px] opacity-60" />
                    }
                    title="cisza w eterze"
                    hint="Brak zgłoszeń"
                    className="py-6"
                  />
                )}
              </GGPanel>
            )}

            <h2 className="sr-only">Znajdź nas</h2>
            {CONTACT_CARDS.map(({ icon, label, value, href, tilt }) => (
              <a
                key={label}
                href={href}
                className={`gg-lift flex min-h-14 items-center gap-3 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-3.5 no-underline shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)] ${tilt}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={icon} alt="" aria-hidden draggable={false} className="w-[34px] flex-none select-none" />
                <span className="min-w-0">
                  <span className="block font-ui text-[14px] font-bold text-[var(--gg-ink)]">{label}</span>
                  <span className="block truncate font-mono text-[12px] text-[var(--gg-meta)]">{value}</span>
                </span>
              </a>
            ))}

            <div className="flex rotate-[0.4deg] items-center gap-3 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] p-3.5 shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggIcon('fun', 'hourglass')} alt="" aria-hidden draggable={false} className="w-[30px] flex-none select-none" />
              <span className="font-ui text-[14px] font-bold leading-snug text-[#141118]">
                Odpisujemy zwykle w 24–48 h. W weekendy może być dłużej.
              </span>
            </div>

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ggArt('flipphone')}
              alt=""
              aria-hidden
              draggable={false}
              className="pointer-events-none mx-auto hidden w-[110px] select-none lg:block"
              style={{
                ['--r' as string]: '-8deg',
                animation: 'ggfloat 4.6s ease-in-out infinite',
                filter: 'drop-shadow(5px 7px 0 var(--gg-shadow))',
              }}
            />
          </aside>
        </div>
      </div>
      <Footer />
    </>
  )
}
