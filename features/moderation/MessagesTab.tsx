'use client'

import { useEffect, useState, useRef } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { GGIcon, GGEmptyState, ggTabClass } from '@/components/gg'
import { cn } from '@/lib/utils'
import { CategoryTape } from '@/app/(app)/contact/CategoryTape'
import { BugCatcherButton } from '@/components/badges/BugCatcherButton'
import { CONTACT_CATEGORIES, parseContactCategory, type ContactCategory } from '@/app/(app)/contact/categories'

interface ThreadSummary {
  id: number
  subject: string
  /** konto | blad | pomysl | gracz | inne. What the player picked on /contact. */
  category?: string
  status: string
  createdAt: string
  updatedAt: string
  guestName: string | null
  guestEmail: string | null
  user: { id: number; username: string; avatarUrl: string | null } | null
  messages: { body: string; isAdmin: boolean; createdAt: string }[]
}

interface Message {
  id: number
  body: string
  isAdmin: boolean
  createdAt: string
  guestName: string | null
  author: { id: number; username: string; avatarUrl: string | null; isAdmin: boolean } | null
}

interface Thread extends ThreadSummary {
  messages: Message[]
}

/** Status tape — hard colour block, black edge, offset shadow. */
const TAPE =
  'inline-flex items-center border-2 border-[var(--gg-edge)] px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] shadow-[2px_2px_0_var(--gg-shadow)]'

const STATUS_STYLES: Record<string, string> = {
  open: 'bg-[var(--gg-lime)] text-[#141118]',
  closed: 'bg-[var(--gg-track)] text-[var(--gg-muted)]',
  solved: 'bg-[var(--gg-cyan)] text-[#141118]',
}
const STATUS_LABELS: Record<string, string> = { open: 'Otwarte', closed: 'Zamknięte', solved: 'Rozwiązane' }

/** Mono micro-caption that must keep its own casing (nicks, timestamps). */
const META_LINE = 'font-mono text-[11px] font-bold tracking-[1px] text-[var(--gg-meta)]'

/** Square die-cut icon control on the thread header bar. */
const HEAD_BTN =
  'flex cursor-pointer items-center justify-center border-2 border-[var(--gg-edge)] p-1.5 shadow-[2px_2px_0_rgb(0_0_0_/_0.4)] transition-transform duration-150 hover:-translate-x-px hover:-translate-y-px disabled:opacity-50'

/** Short chip labels for the category filter ("Zgłoszenie gracza" is long for a chip). */
const FILTER_LABEL: Record<ContactCategory, string> = {
  konto: 'Konto',
  blad: 'Błąd',
  pomysl: 'Pomysł',
  gracz: 'Gracz',
  inne: 'Inne',
}

/** A thread's category slug; anything unknown counts as 'inne', the column default. */
function threadCategory(t: ThreadSummary): ContactCategory {
  return parseContactCategory(t.category) ?? 'inne'
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'przed chwilą'
  if (m < 60) return `${m} min temu`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} godz. temu`
  return `${Math.floor(h / 24)} dni temu`
}

export default function MessagesTab({ defaultThreadId }: { defaultThreadId?: number }) {
  const [threads, setThreads] = useState<ThreadSummary[]>([])
  const [loading, setLoading] = useState(true)
  /** Category filter for the list; null shows every thread. */
  const [categoryFilter, setCategoryFilter] = useState<ContactCategory | null>(null)
  const [activeThread, setActiveThread] = useState<Thread | null>(null)
  const [threadLoading, setThreadLoading] = useState(false)
  const [reply, setReply] = useState('')
  const [sending, setSending] = useState(false)
  const [statusUpdating, setStatusUpdating] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => { fetchThreads() }, [])

  useEffect(() => {
    if (defaultThreadId && threads.length > 0) openThread(defaultThreadId)
  }, [defaultThreadId, threads])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeThread?.messages])

  async function fetchThreads() {
    setLoading(true)
    const res = await fetch('/api/contact')
    const data = await res.json()
    setThreads(Array.isArray(data) ? data : [])
    setLoading(false)
  }

  async function openThread(id: number) {
    setThreadLoading(true)
    const res = await fetch(`/api/contact/threads/${id}`)
    const data = await res.json()
    setActiveThread(data)
    setThreadLoading(false)
  }

  async function sendReply() {
    if (!reply.trim() || !activeThread) return
    setSending(true)
    const res = await fetch(`/api/contact/threads/${activeThread.id}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: reply.trim() }),
    })
    if (res.ok) {
      const msg = await res.json()
      setActiveThread(t => t ? { ...t, messages: [...t.messages, msg] } : t)
      setReply('')
      setThreads(ts => ts.map(t => t.id === activeThread.id ? { ...t, updatedAt: new Date().toISOString() } : t))
    } else {
      const err = await res.json()
      toast.error(err.error ?? 'Błąd wysyłania')
    }
    setSending(false)
  }

  async function setStatus(status: string) {
    if (!activeThread) return
    setStatusUpdating(true)
    const res = await fetch(`/api/contact/threads/${activeThread.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    if (res.ok) {
      setActiveThread(t => t ? { ...t, status } : t)
      setThreads(ts => ts.map(t => t.id === activeThread.id ? { ...t, status } : t))
      toast.success(STATUS_LABELS[status])
    } else {
      toast.error('Błąd aktualizacji')
    }
    setStatusUpdating(false)
  }

  if (activeThread) {
    return (
      <div className="gg-surface mt-4 flex h-[70vh] flex-col overflow-hidden">
        {/* Thread header */}
        <div className="gg-panel-head flex-none flex-wrap">
          <div className="flex min-w-0 items-start gap-2.5">
            <button
              onClick={() => setActiveThread(null)}
              aria-label="Wróć do listy wątków"
              className="mt-0.5 flex-none cursor-pointer border-0 bg-transparent p-0 transition-transform duration-150 hover:-translate-x-0.5"
            >
              <GGIcon group="ui" name="arrow-left" size={18} alt="Wróć" />
            </button>
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-2">
                <CategoryTape category={activeThread.category} className="border-[#9587AE] text-[#E7DBFA]" />
                <p className="truncate font-ui text-[13px] font-bold text-white">{activeThread.subject}</p>
              </div>
              <p className={META_LINE}>
                {activeThread.user ? activeThread.user.username : (activeThread.guestName ?? 'Anonim')}
                {activeThread.guestEmail && ` · ${activeThread.guestEmail}`}
                {' · '}{timeAgo(activeThread.createdAt)}
              </p>
            </div>
          </div>
          <div className="flex flex-none items-center gap-2">
            <span className={`${TAPE} ${STATUS_STYLES[activeThread.status]}`}>
              {STATUS_LABELS[activeThread.status]}
            </span>
            {activeThread.status !== 'solved' && (
              <button onClick={() => setStatus('solved')} disabled={statusUpdating}
                className={`${HEAD_BTN} bg-[var(--gg-lime)]`} title="Oznacz jako rozwiązane" aria-label="Oznacz jako rozwiązane">
                <GGIcon group="fun" name="checkmark" size={14} />
              </button>
            )}
            {activeThread.status !== 'closed' ? (
              <button onClick={() => setStatus('closed')} disabled={statusUpdating}
                className={`${HEAD_BTN} bg-[var(--gg-pink)]`} title="Zamknij" aria-label="Zamknij wątek">
                <GGIcon group="fun" name="cross" size={14} />
              </button>
            ) : (
              <button onClick={() => setStatus('open')} disabled={statusUpdating}
                className={`${HEAD_BTN} bg-[var(--gg-yellow)]`} title="Otwórz ponownie" aria-label="Otwórz wątek ponownie">
                <GGIcon group="ui" name="refresh" size={14} />
              </button>
            )}
          </div>
          <BugCatcherButton threadId={activeThread.id} className="w-full justify-center" />
        </div>

        {/* Messages */}
        <div className="gg-graph-lite flex-1 space-y-3 overflow-y-auto p-4">
          {threadLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-[var(--gg-pink)]" /></div>
          ) : activeThread.messages.map(msg => (
            <div key={msg.id} className={`flex gap-2.5 ${msg.isAdmin ? 'flex-row-reverse' : ''}`}>
              <span className="mt-0.5 flex h-7 w-7 flex-none items-center justify-center border-2 border-[var(--gg-edge)] bg-[var(--gg-track)] shadow-[2px_2px_0_var(--gg-shadow)]">
                <GGIcon group="emoji" name="smiley" size={15} />
              </span>
              <div className={`flex max-w-[75%] flex-col gap-1 ${msg.isAdmin ? 'items-end' : 'items-start'}`}>
                <div className={`border-2 border-[var(--gg-edge)] px-3.5 py-2.5 font-ui text-[13px] leading-relaxed shadow-[3px_3px_0_var(--gg-shadow)] ${
                  msg.isAdmin
                    ? 'bg-[var(--gg-pink)] text-white'
                    : 'bg-[var(--gg-card)] text-[var(--gg-ink)]'
                }`}>
                  {msg.body}
                </div>
                <span className={META_LINE}>
                  {msg.isAdmin ? (msg.author?.username ?? 'Moderator') : (msg.author?.username ?? msg.guestName ?? 'Użytkownik')}
                  {' · '}{timeAgo(msg.createdAt)}
                </span>
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        {/* Reply box */}
        {activeThread.status !== 'closed' ? (
          <div className="flex flex-none gap-2 border-t-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] p-3">
            <textarea
              value={reply}
              onChange={e => setReply(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendReply() } }}
              placeholder="Napisz odpowiedź… (Enter = wyślij)"
              rows={2}
              className="flex-1 resize-none border-[3px] border-dashed border-[var(--gg-sketch)] bg-[var(--gg-paper)] px-3 py-2 font-ui text-sm text-[var(--gg-ink)] outline-none placeholder:text-[var(--gg-meta)] focus:border-solid focus:border-[var(--gg-pink)]"
            />
            <button onClick={sendReply} disabled={sending || !reply.trim()}
              aria-label="Wyślij odpowiedź"
              className="flex-none cursor-pointer self-end rounded-[4px] border-[3px] border-[var(--gg-edge)] bg-[var(--gg-pink)] px-3.5 py-2.5 text-white shadow-[0_0_0_2px_var(--gg-halo),3px_4px_0_var(--gg-shadow)] transition-transform duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <GGIcon group="fun" name="rocket" size={16} alt="Wyślij" />}
            </button>
          </div>
        ) : (
          <p className="flex-none border-t-[3px] border-[var(--gg-edge)] bg-[var(--gg-card)] py-3 text-center">
            <span className="gg-meta">WĄTEK ZAMKNIĘTY · OTWÓRZ PONOWNIE, ABY ODPOWIEDZIEĆ</span>
          </p>
        )}
      </div>
    )
  }

  const visible = categoryFilter ? threads.filter((t) => threadCategory(t) === categoryFilter) : threads
  const counts = threads.reduce<Partial<Record<ContactCategory, number>>>((acc, t) => {
    const c = threadCategory(t)
    acc[c] = (acc[c] ?? 0) + 1
    return acc
  }, {})

  return (
    <div className="mt-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="gg-meta">
          <span className="font-num text-base text-[var(--gg-ink)] tabular-nums">{visible.length}</span> ZGŁOSZEŃ
        </span>
        <button
          onClick={fetchThreads}
          className="inline-flex cursor-pointer items-center gap-1.5 border-2 border-dashed border-[var(--gg-sketch)] px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[1px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
        >
          <GGIcon group="ui" name="refresh" size={13} /> Odśwież
        </button>
      </div>

      {threads.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtruj po kategorii">
          <button
            type="button"
            aria-pressed={categoryFilter === null}
            onClick={() => setCategoryFilter(null)}
            className={cn(ggTabClass(categoryFilter === null, 'yellow', 'sm'), 'min-h-11 text-[11px]')}
          >
            Wszystkie <span className="tabular-nums opacity-70">{threads.length}</span>
          </button>
          {CONTACT_CATEGORIES.map((c) => (
            <button
              key={c.slug}
              type="button"
              aria-pressed={categoryFilter === c.slug}
              onClick={() => setCategoryFilter(c.slug)}
              className={cn(ggTabClass(categoryFilter === c.slug, 'yellow', 'sm'), 'min-h-11 text-[11px]')}
            >
              {FILTER_LABEL[c.slug]} <span className="tabular-nums opacity-70">{counts[c.slug] ?? 0}</span>
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-[var(--gg-pink)]" /></div>
      ) : visible.length === 0 ? (
        <div className="gg-sketch">
          <GGEmptyState
            className="py-12"
            icon={<GGIcon group="ui" name="bubble-dots" size={44} className="opacity-60" />}
            title="skrzynka pusta"
            hint={categoryFilter ? `BRAK ZGŁOSZEŃ W KATEGORII ${FILTER_LABEL[categoryFilter].toUpperCase()}` : 'BRAK WIADOMOŚCI KONTAKTOWYCH'}
          />
        </div>
      ) : (
        <div className="gg-surface overflow-hidden">
          {visible.map(t => (
            <button key={t.id} onClick={() => openThread(t.id)}
              className="block w-full cursor-pointer border-0 border-b-2 border-dashed border-[var(--gg-rule)] bg-transparent p-3.5 text-left transition-colors last:border-b-0 hover:bg-[var(--gg-paper)]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span className={`${TAPE} ${STATUS_STYLES[t.status]}`}>
                      {STATUS_LABELS[t.status]}
                    </span>
                    <CategoryTape category={t.category} />
                    <span className="truncate font-ui text-[13px] font-bold text-[var(--gg-ink)]">{t.subject}</span>
                  </div>
                  <p className="truncate font-ui text-[12px] text-[var(--gg-muted)]">
                    {t.messages[0]?.body ?? ''}
                  </p>
                </div>
                <div className="flex-none text-right">
                  <p className="font-mono text-[11px] font-bold text-[var(--gg-ink)]">{t.user?.username ?? t.guestName ?? 'Anonim'}</p>
                  <p className={META_LINE}>{timeAgo(t.updatedAt)}</p>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
