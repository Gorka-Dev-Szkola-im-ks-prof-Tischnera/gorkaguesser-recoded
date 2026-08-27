'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import Footer from '@/components/Footer'
import { ggArt, ggIcon } from '@/lib/ggAssets'
import {
  GGEmptyState,
  GGHeading,
  GGLabel,
  GGMeta,
  GGPanel,
  GGSticker,
} from '@/components/gg'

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

/** Subject chips. The `value` is the exact string the API has always received. */
const SUBJECTS = [
  { label: 'Błąd w grze', value: 'Zgłoszenie błędu' },
  { label: 'Pomysł', value: 'Sugestia / pomysł' },
  { label: 'Konto', value: 'Problem z kontem' },
  { label: 'Pytanie o grę', value: 'Pytanie o grę' },
  { label: 'Współpraca', value: 'Współpraca' },
  { label: 'Inne', value: 'Inne' },
]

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
      className={`inline-block flex-none -rotate-2 border-2 border-[var(--gg-edge)] px-2 py-0.5 font-mono text-[8px] font-bold uppercase tracking-[1px] shadow-[1px_1px_0_var(--gg-shadow)] ${STATUS_STYLES[status] ?? STATUS_STYLES.closed} ${className}`}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  )
}

const FIELD_CLASS =
  'w-full border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-[13px] py-[11px] text-[var(--gg-ink)] outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)] focus:shadow-[0_0_0_3px_rgb(255_61_154_/_0.25)]'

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

/** Four bouncing die-cut squares — the design's loading tell. */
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
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    fetch(`/api/contact/threads/${threadId}`)
      .then(r => r.json())
      .then(setThread)
  }, [threadId])

  async function sendReply() {
    if (!reply.trim() || !thread) return
    setSending(true)
    const res = await fetch(`/api/contact/threads/${thread.id}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: reply.trim() }),
    })
    if (res.ok) {
      const msg = await res.json()
      setThread(t => t ? { ...t, messages: [...t.messages, msg] } : t)
      setReply('')
    }
    setSending(false)
  }

  if (!thread) return <LoadingBlocks />

  return (
    <GGPanel
      title={<h1 className="m-0 inline">{thread.subject}</h1>}
      tilt="l"
      action={<StatusTape status={thread.status} />}
      bodyClassName="p-5"
    >
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex cursor-pointer items-center gap-2 border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-1.5 font-ui text-[12px] font-bold uppercase tracking-[0.5px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ggIcon('ui', 'arrow-left')} alt="" aria-hidden draggable={false} className="w-3.5" />
        Powrót
      </button>

      <div className="mb-4 max-h-80 space-y-3 overflow-y-auto">
        {thread.messages.map(msg => (
          <div key={msg.id} className={`flex ${msg.isAdmin ? 'justify-end' : ''}`}>
            <div
              className={`max-w-[80%] border-[3px] border-[var(--gg-edge)] px-3.5 py-2.5 text-sm shadow-[3px_3px_0_var(--gg-shadow)] ${
                msg.isAdmin
                  ? 'rotate-[0.4deg] bg-[var(--gg-purple)] text-white'
                  : '-rotate-[0.4deg] bg-[var(--gg-paper)] text-[var(--gg-ink)]'
              }`}
            >
              <p className="m-0 font-ui leading-relaxed">{msg.body}</p>
              <p className={`m-0 mt-1.5 font-mono text-[9px] font-bold uppercase tracking-[1px] ${msg.isAdmin ? 'text-white/70' : 'text-[var(--gg-meta)]'}`}>
                {msg.isAdmin ? (msg.author?.username ?? 'Moderator') : (msg.author?.username ?? msg.guestName ?? 'Ty')}
                {' · '}{timeAgo(msg.createdAt)}
              </p>
            </div>
          </div>
        ))}
      </div>

      {thread.status !== 'closed' ? (
        <div className="flex gap-2.5 border-t-2 border-dashed border-[var(--gg-rule)] pt-4">
          <textarea
            value={reply}
            onChange={e => setReply(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendReply() } }}
            placeholder="Napisz odpowiedź…"
            aria-label="Odpowiedź"
            rows={2}
            className={`${FIELD_CLASS} flex-1 resize-none font-ui text-sm`}
          />
          <button
            type="button"
            onClick={sendReply}
            disabled={sending || !reply.trim()}
            aria-label="Wyślij odpowiedź"
            className="-rotate-1 flex-none cursor-pointer self-end rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-4 py-3 font-display text-sm uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
            style={{ textShadow: '1px 1px 0 var(--gg-pink-deep)' }}
          >
            Wyślij →
          </button>
        </div>
      ) : (
        <GGMeta className="border-t-2 border-dashed border-[var(--gg-rule)] pt-4 text-center">
          Wątek zamknięty
        </GGMeta>
      )}
    </GGPanel>
  )
}

export default function ContactPage() {
  const { data: session, status } = useSession()
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [errors, setErrors] = useState<Partial<typeof form>>({})
  const [threads, setThreads] = useState<ThreadSummary[]>([])
  const [activeThreadId, setActiveThreadId] = useState<number | null>(null)

  useEffect(() => {
    if (session?.user?.id) {
      fetch('/api/contact').then(r => r.json()).then(d => setThreads(Array.isArray(d) ? d : []))
    }
  }, [session])

  function validate() {
    const e: Partial<typeof form> = {}
    if (!session && !form.name.trim()) e.name = 'Pole wymagane'
    if (!session && !form.email.trim()) e.email = 'Pole wymagane'
    else if (!session && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Nieprawidłowy email'
    if (!form.subject.trim()) e.subject = 'Pole wymagane'
    if (!form.message.trim()) e.message = 'Pole wymagane'
    return e
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length > 0) { setErrors(errs); return }
    setErrors({})
    setLoading(true)
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    setLoading(false)
    if (res.ok) {
      const { threadId } = await res.json()
      setSent(true)
      if (session?.user?.id) {
        fetch('/api/contact').then(r => r.json()).then(d => setThreads(Array.isArray(d) ? d : []))
        setActiveThreadId(threadId)
      }
    }
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    setForm(f => ({ ...f, [e.target.name]: e.target.value }))
    if (errors[e.target.name as keyof typeof errors]) setErrors(er => ({ ...er, [e.target.name]: undefined }))
  }

  /** Same state write as `handleChange` would do for `name="subject"`. */
  function pickSubject(value: string) {
    setForm(f => ({ ...f, subject: value }))
    if (errors.subject) setErrors(er => ({ ...er, subject: undefined }))
  }

  if (activeThreadId) {
    return (
      <>
        <div className="mx-auto max-w-[720px] px-4 py-12 pb-24 sm:px-[clamp(1rem,4vw,2.5rem)]">
          <ThreadView threadId={activeThreadId} onBack={() => setActiveThreadId(null)} />
        </div>
        <Footer />
      </>
    )
  }

  return (
    <>
      <div className="mx-auto max-w-[1050px] px-4 py-9 pb-24 sm:px-[clamp(1rem,4vw,2.5rem)]">

        {/* ── HEADER ───────────────────────────────────────────────────── */}
        <div className="mb-2 flex flex-wrap items-end gap-4">
          <GGHeading level={1} className="m-0" style={{ textShadow: '3px 3px 0 var(--gg-cyan)' }}>
            Kontakt
          </GGHeading>
          <GGSticker art="blobThinking" rotate={5} float={4.4} className="w-[64px]" />
        </div>
        <p className="m-0 mb-7 max-w-[640px] font-ui text-[15px] text-[var(--gg-muted)]">
          Coś nie działa? Masz pomysł? Pisz śmiało — odpiszemy w ciągu 24–48 godzin.
        </p>

        <div className="grid items-start gap-[26px] lg:grid-cols-[minmax(0,1fr)_320px]">

          {/* ── FORM ───────────────────────────────────────────────────── */}
          <GGPanel title={<h2 className="m-0 inline">Napisz do nas</h2>} tilt="l" bodyClassName="p-[18px]">
            {sent ? (
              <div className="flex flex-col items-center gap-4 py-10 text-center">
                <GGSticker art="blobCelebrate" rotate={-5} float={3.8} className="w-[92px]" />
                <div>
                  <GGHeading level={3} className="m-0" style={{ textShadow: '3px 3px 0 var(--gg-lime)' }}>
                    Wiadomość wysłana!
                  </GGHeading>
                  <p className="m-0 mt-2 max-w-sm font-ui text-sm text-[var(--gg-muted)]">
                    {session ? 'Możesz śledzić swoją rozmowę poniżej.' : 'Odpiszemy na Twój adres e-mail w ciągu 24–48 godzin.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => { setSent(false); setForm({ name: '', email: '', subject: '', message: '' }) }}
                  className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-2 font-ui text-[13px] font-bold uppercase tracking-[0.5px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
                >
                  Wyślij kolejną wiadomość
                </button>
              </div>
            ) : status === 'loading' ? (
              <LoadingBlocks />
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-3.5" noValidate>
                {!session && (
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5">
                      <GGLabel>Imię / nick *</GGLabel>
                      <input
                        type="text" name="name" value={form.name} onChange={handleChange}
                        placeholder="Twoje imię lub nick"
                        className={`${FIELD_CLASS} font-ui text-sm font-bold ${errors.name ? 'border-solid border-[var(--gg-pink)]' : ''}`}
                      />
                      {errors.name && <span className="font-ui text-xs font-bold text-[var(--gg-pink)]">{errors.name}</span>}
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <GGLabel>E-mail *</GGLabel>
                      <input
                        type="email" name="email" value={form.email} onChange={handleChange}
                        placeholder="twoj@email.pl"
                        className={`${FIELD_CLASS} font-mono text-xs ${errors.email ? 'border-solid border-[var(--gg-pink)]' : ''}`}
                      />
                      {errors.email && <span className="font-ui text-xs font-bold text-[var(--gg-pink)]">{errors.email}</span>}
                    </label>
                  </div>
                )}

                {/* Subject chips */}
                <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
                  <legend className="p-0">
                    <GGLabel>Temat *</GGLabel>
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {SUBJECTS.map(({ label, value }) => {
                      const active = form.subject === value
                      return (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => pickSubject(value)}
                          className={
                            active
                              ? '-rotate-1 cursor-pointer border-2 border-[var(--gg-edge)] bg-[var(--gg-yellow)] px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.5px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]'
                              : 'cursor-pointer border-2 border-dashed border-[var(--gg-sketch)] bg-transparent px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.5px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]'
                          }
                        >
                          {label}
                        </button>
                      )
                    })}
                  </div>
                  {errors.subject && <span className="font-ui text-xs font-bold text-[var(--gg-pink)]">{errors.subject}</span>}
                </fieldset>

                <label className="flex flex-col gap-1.5">
                  <GGLabel>Wiadomość *</GGLabel>
                  <textarea
                    name="message" value={form.message} onChange={handleChange} rows={5}
                    placeholder="Opisz sprawę…"
                    className={`${FIELD_CLASS} resize-y font-ui text-sm ${errors.message ? 'border-solid border-[var(--gg-pink)]' : ''}`}
                  />
                  {errors.message && <span className="font-ui text-xs font-bold text-[var(--gg-pink)]">{errors.message}</span>}
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="-rotate-1 mt-1 flex cursor-pointer items-center gap-2 self-end rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-6 py-3 font-display text-base uppercase tracking-[1px] text-white shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-edge)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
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
                  ) : 'Wyślij →'}
                </button>
              </form>
            )}
          </GGPanel>

          {/* ── SIDEBAR ────────────────────────────────────────────────── */}
          <aside className="flex flex-col gap-[18px]">
            <h2 className="sr-only">Znajdź nas</h2>
            {CONTACT_CARDS.map(({ icon, label, value, href, tilt }) => (
              <a
                key={label}
                href={href}
                className={`gg-lift flex items-center gap-3 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-3.5 no-underline shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)] ${tilt}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={icon} alt="" aria-hidden draggable={false} className="w-[34px] flex-none select-none" />
                <span className="min-w-0">
                  <span className="block font-ui text-[13px] font-bold text-[var(--gg-ink)]">{label}</span>
                  <span className="block truncate font-mono text-[10px] text-[var(--gg-meta)]">{value}</span>
                </span>
              </a>
            ))}

            <div className="flex rotate-[0.4deg] items-center gap-3 rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-lime)] p-3.5 shadow-[0_0_0_2px_var(--gg-halo),4px_5px_0_var(--gg-shadow)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ggIcon('fun', 'hourglass')} alt="" aria-hidden draggable={false} className="w-[30px] flex-none select-none" />
              <span className="font-ui text-[13px] font-bold leading-snug text-[#141118]">
                Odpisujemy zwykle w 24–48 h. W weekendy może być dłużej.
              </span>
            </div>

            {session && (
              <GGPanel title={<h2 className="m-0 inline">Twoje zgłoszenia</h2>} tilt="l">
                {threads.length > 0 ? (
                  threads.map((t, i) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveThreadId(t.id)}
                      className={`flex w-full cursor-pointer items-start gap-2.5 border-0 bg-transparent px-3.5 py-3 text-left transition-colors hover:bg-[var(--gg-paper)] ${i < threads.length - 1 ? 'border-b-2 border-dashed border-[var(--gg-rule)]' : ''}`}
                    >
                      <StatusTape status={t.status} className="mt-0.5" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-ui text-xs font-bold text-[var(--gg-ink)]">{t.subject}</span>
                        <span className="block truncate font-ui text-[11px] text-[var(--gg-muted)]">{t.messages[0]?.body ?? ''}</span>
                        <GGMeta className="mt-1">{timeAgo(t.updatedAt)}</GGMeta>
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

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ggArt('flipphone')}
              alt=""
              aria-hidden
              draggable={false}
              className="pointer-events-none mx-auto hidden w-[110px] select-none lg:block"
              style={{ ['--r' as string]: '-8deg', animation: 'ggfloat 4.6s ease-in-out infinite', filter: 'drop-shadow(5px 7px 0 var(--gg-shadow))' }}
            />
          </aside>
        </div>
      </div>
      <Footer />
    </>
  )
}
