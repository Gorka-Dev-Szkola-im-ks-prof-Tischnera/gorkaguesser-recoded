'use client'

import Link, { useLinkStatus } from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { Paper, TapeTitle } from '@/components/site/parts'
import { ago } from '@/features/notifications/look'
import { sfx } from '@/lib/redesign/sfx'
import type { Line, Talk } from './talks'

const STATUS: Record<string, { name: string; cls: string }> = {
  open: { name: 'Otwarte', cls: '' },
  solved: { name: 'Rozwiązane', cls: 's' },
  closed: { name: 'Zamknięte', cls: 'z' },
}
const statusOf = (talk: Talk) => STATUS[talk.status] ?? STATUS.closed

/** "Ty · wczoraj", "Górka Dev (admin) · 2 godz. temu" */
function signature(line: Line, now: number) {
  const when = ago(line.at, now)
  return `${line.mine ? 'Ty' : `Górka Dev${line.by ? ` (${line.by})` : ''}`} · ${when[0].toLowerCase()}${when.slice(1)}`
}

/** The state of a conversation; while its page is on the way it says so. */
function Status({ talk }: { talk: Talk }) {
  const { pending } = useLinkStatus()
  const { name, cls } = statusOf(talk)
  return <span className={`gth ${cls}`}>{pending ? 'Otwieram…' : name}</span>
}

export function TalkList({ talks, now, staff }: { talks: Talk[]; now: number; staff: boolean }) {
  if (!talks.length && !staff) return null
  return (
    <>
      <TapeTitle>Twoje rozmowy</TapeTitle>
      <div className="gthr">
        {talks.map((talk) => (
          <div key={talk.id} className="rww">
            <Link className="rw wp12-talk" href={`/contact?rozmowa=${talk.id}`} prefetch={false}>
              <span className="gg-grow">
                <b>{talk.subject}</b>
                {talk.lines[0] && <small>{signature(talk.lines[0], now)}: {talk.lines[0].text}</small>}
              </span>
              <Status talk={talk} />
            </Link>
          </div>
        ))}
        {staff && <Link className="lnk lt" href="/moderate?tab=messages">Wiadomości od graczy są w moderacji</Link>}
      </div>
    </>
  )
}

/** A conversation the address names, but which is not there or belongs to somebody else. */
export function NoTalk() {
  return (
    <Paper>
      <h2>Nie ma takiej rozmowy</h2>
      <p>Mogła zostać usunięta albo jest z innego konta.</p>
      <div className="gcta"><BtnLink href="/contact" tone="y">Wszystkie rozmowy</BtnLink></div>
    </Paper>
  )
}

export function TalkView({ talk, now }: { talk: Talk; now: number }) {
  const router = useRouter()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [wrong, setWrong] = useState<string | null>(null)
  // what was written here since the page came, until the server's own list has it
  const [fresh, setFresh] = useState<Line[]>([])
  const lines = [...talk.lines, ...fresh.filter((f) => !talk.lines.some((l) => l.id === f.id))]
  const { name, cls } = statusOf(talk)

  // the list is gone and the conversation stands in its place: a keyboard and a screen reader go with it
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus({ preventScroll: true }), [talk.id])

  const send = async () => {
    const body = text.trim()
    if (!body || busy) return
    setBusy(true)
    setWrong(null)
    const res = await fetch(`/api/contact/threads/${talk.id}/messages`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body }) }).catch(() => null)
    const data = (await res?.json().catch(() => null)) as { id?: number; createdAt?: string; error?: unknown } | null | undefined
    setBusy(false)
    if (!res?.ok || !data?.id || !data.createdAt) {
      sfx.play('nope')
      setWrong(res && typeof data?.error === 'string' ? data.error : 'Nie poszło. Sprawdź internet i wyślij jeszcze raz.')
      return
    }
    sfx.play('sent')
    setFresh((f) => [...f, { id: data.id!, text: body, mine: true, by: null, at: data.createdAt! }])
    setText('')
    router.refresh()
  }

  return (
    <Paper labelledBy="rozmowa">
      <Link className="lnk wp12-back" href="/contact">‹ Wróć do rozmów</Link>
      <div className="wp12-head">
        <h2 id="rozmowa" ref={title} tabIndex={-1}>{talk.subject}</h2>
        <span className={`gth ${cls}`}>{name}</span>
      </div>
      <div className="gms" role="log" aria-label="Wiadomości">
        {lines.map((line) => <p key={line.id} className={line.mine ? 'me' : ''}>{line.text}<small>{signature(line, now)}</small></p>)}
      </div>
      {talk.status === 'closed' ? (
        <p>Ta rozmowa jest zamknięta. Jest coś nowego? <Link href="/contact">Napisz nową wiadomość</Link>.</p>
      ) : (
        <form
          className="wp12-reply"
          onSubmit={(e) => {
            e.preventDefault()
            void send()
          }}
        >
          <div className={`fl ${wrong ? 'bad' : ''}`}>
            <span><label htmlFor="odpowiedz">Odpowiedź</label></span>
            <span className="field">
              <textarea
                id="odpowiedz"
                rows={1}
                maxLength={5000}
                placeholder="Napisz odpowiedź"
                enterKeyHint="send"
                value={text}
                aria-describedby={wrong ? 'odpowiedz-blad' : undefined}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
                  e.preventDefault()
                  void send()
                }}
              />
            </span>
            {wrong && <em id="odpowiedz-blad" role="alert">{wrong}</em>}
          </div>
          <div className="gcta"><Btn type="submit" data-sfx="none" off={busy || !text.trim()}>{busy ? 'Wysyłam…' : 'Wyślij'}</Btn></div>
        </form>
      )}
    </Paper>
  )
}
