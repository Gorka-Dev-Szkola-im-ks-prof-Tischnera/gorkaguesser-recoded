'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { contactCategoryMeta, DEFAULT_CONTACT_CATEGORY, parseContactCategory } from '@/app/(app)/contact/categories'
import { Failed, Loading, Note, Pill } from '@/features/admin/parts'
import { send } from '@/features/admin/send'
import { tabHref } from '@/features/admin/tabs'
import { useDo } from '@/features/admin/useDo'
import { useGet } from '@/features/admin/useGet'
import { moment } from '@/features/admin/when'
import { BugCatcher } from './BugCatcher'
import { THREAD_STATES } from './threadStates'

/** POST /api/contact/threads/[id]/messages takes no more. */
const LONGEST = 5000

interface Message {
  id: number
  body: string
  /** written by staff */
  isAdmin: boolean
  createdAt: string
  guestName: string | null
  author: { username: string } | null
}

interface Thread {
  id: number
  subject: string
  category: string
  status: string
  createdAt: string
  guestName: string | null
  guestEmail: string | null
  user: { username: string } | null
  messages: Message[]
}

/** One conversation: what was written, an answer, and what becomes of it. */
export function Talk({ id, now, isAdmin }: { id: number; now: string; isAdmin: boolean }) {
  const { data: thread, error, reload, put } = useGet<Thread>(`/api/contact/threads/${id}`)
  if (error) return <Failed text={error} onRetry={reload} />
  if (!thread) return <Loading what="Wczytuję rozmowę…" />
  return <Opened thread={thread} now={now} isAdmin={isAdmin} onChange={(change) => put({ ...thread, ...change })} />
}

function Opened({ thread, now, isAdmin, onChange }: { thread: Thread; now: string; isAdmin: boolean; onChange: (change: Partial<Thread>) => void }) {
  const { busy, note, run } = useDo<'reply' | 'status'>()
  const [text, setText] = useState('')
  const list = useRef<HTMLOListElement>(null)
  const last = thread.messages.at(-1)?.id
  useEffect(() => {
    const box = list.current
    if (box) box.scrollTop = box.scrollHeight
  }, [last])

  const who = thread.user?.username ?? thread.guestName ?? 'Gość'
  const state = THREAD_STATES[thread.status]
  const kind = contactCategoryMeta(parseContactCategory(thread.category) ?? DEFAULT_CONTACT_CATEGORY)

  const reply = async () => {
    const body = text.trim()
    if (!body) return
    const message = await run('reply', () => send<Message>(`/api/contact/threads/${thread.id}/messages`, 'POST', { body }))
    if (!message) return
    setText('')
    onChange({ messages: [...thread.messages, message] })
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
    e.preventDefault()
    void reply()
  }
  const move = async (status: string, said: string) => {
    if (await run('status', () => send(`/api/contact/threads/${thread.id}`, 'PATCH', { status }), said)) onChange({ status })
  }
  const turn = (status: string, name: string, said: string) => thread.status !== status && <button type="button" className="b g s" disabled={busy !== null} onClick={() => move(status, said)}>{name}</button>

  return (
    <div className="wp13-talk">
      <div>
        <h3>{thread.subject}</h3>
        <p>
          {thread.user ? <Link href={`/profile/${encodeURIComponent(thread.user.username)}`} target="_blank">{who}</Link> : who}
          {thread.guestEmail && `, ${thread.guestEmail}`}, {moment(thread.createdAt, now)}, {kind.label.toLowerCase()}
        </p>
        <div className="row2 wp13-gap">
          <Pill tone={state?.tone}>{state?.name ?? thread.status}</Pill>
          {turn('solved', 'Rozwiązana', 'Rozmowa oznaczona jako rozwiązana.')}
          {turn('closed', 'Zamknij rozmowę', 'Rozmowa zamknięta.')}
          {turn('open', 'Otwórz ponownie', 'Rozmowa znowu otwarta.')}
          {isAdmin && thread.user && <BugCatcher threadId={thread.id} who={who} />}
        </div>
      </div>
      <ol ref={list} tabIndex={0} aria-label="Wiadomości">
        {thread.messages.map((m) => (
          <li key={m.id} className={m.isAdmin ? 'ours' : ''}>
            <p>{m.body}</p>
            <small>{m.author?.username ?? m.guestName ?? (m.isAdmin ? 'Moderator' : who)}, {moment(m.createdAt, now)}</small>
          </li>
        ))}
      </ol>
      {!thread.user && (
        <p>Pisze ktoś bez konta, więc odpowiedzi stąd nie zobaczy. {thread.guestEmail ? isAdmin ? <Link href={tabHref('/admin', 'ogłoszenia', { do: thread.guestEmail })}>Napisz mu maila</Link> : 'Maila może wysłać admin.' : 'Nie zostawił też maila.'}</p>
      )}
      {thread.status === 'closed' ? <p>Rozmowa jest zamknięta. Otwórz ją ponownie, żeby odpisać.</p> : (
        <form onSubmit={(e) => { e.preventDefault(); void reply() }}>
          <textarea className="inp" rows={3} aria-label="Odpowiedź" placeholder="Napisz odpowiedź" value={text} maxLength={LONGEST} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} />
          <div className="row2">
            <button type="submit" className="b" disabled={!text.trim() || busy !== null}>{busy === 'reply' ? 'Wysyłam…' : 'Wyślij'}</button>
            <small className="wp13-quiet">Enter wysyła, Shift i Enter robi nową linię.</small>
          </div>
        </form>
      )}
      <Note note={note} />
    </div>
  )
}
