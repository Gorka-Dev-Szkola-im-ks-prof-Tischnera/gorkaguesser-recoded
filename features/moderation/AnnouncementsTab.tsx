'use client'

import { useState } from 'react'
import { EmailForm } from '@/features/admin/EmailForm'
import type { NewsData } from '@/features/admin/load/news'
import { Ask, Field, Note, Pager } from '@/features/admin/parts'
import { send } from '@/features/admin/send'
import { useDo } from '@/features/admin/useDo'
import { useList, type ListQuery } from '@/features/admin/useList'
import { moment } from '@/features/admin/when'
import { count, many } from '@/features/admin/words'

/** Ogłoszenia: one notification for everybody, or one e-mail for one person. */
export function AnnouncementsTab({ data, query }: { data: NewsData; query: ListQuery }) {
  const { pending, show } = useList(query)
  return (
    <div className="two wp13-halves wp13-top">
      <div>
        <NewAnnouncement accounts={data.accounts} />
        <section className="card wp13-below" aria-label="Wysłane ogłoszenia">
          <h2 className="h2">Wysłane ogłoszenia</h2>
          {data.rows.length ? (
            <div aria-busy={pending || undefined}>
              {data.rows.map((n) => (
                <article key={n.id} className="wp13-news">
                  <h3>{n.title}</h3>
                  <p>{n.body}</p>
                  <small className="wp13-quiet">{n.author}, {moment(n.createdAt, data.now)}</small>
                </article>
              ))}
            </div>
          ) : <p className="empty2">Jeszcze nic nie wysłano.</p>}
          <Pager page={data.page} pages={data.pages} disabled={pending} onPage={(strona) => show({ strona })} />
        </section>
      </div>
      <EmailForm people={data.people} query={query} />
    </div>
  )
}

const TITLE_MAX = 100
const BODY_MAX = 1000

function NewAnnouncement({ accounts }: { accounts: number }) {
  const { busy, note, setNote, run } = useDo<'publish'>()
  const [draft, setDraft] = useState({ title: '', body: '' })
  const [asking, setAsking] = useState(false)
  const set = (change: Partial<typeof draft>) => {
    setNote(null)
    setDraft({ ...draft, ...change })
  }
  const [title, body] = [draft.title.trim(), draft.body.trim()]

  const publish = async () => {
    if (!(await run('publish', () => send('/api/announcements', 'POST', { title, body }), 'Ogłoszenie wysłane. Każdy ma je w powiadomieniach.'))) return
    setAsking(false)
    setDraft({ title: '', body: '' })
  }

  return (
    <section className="card" aria-label="Nowe ogłoszenie">
      <h2 className="h2">Nowe ogłoszenie</h2>
      <form onSubmit={(e) => { e.preventDefault(); setAsking(true) }}>
        <Field name="Tytuł" wide><input className="inp" type="text" value={draft.title} maxLength={TITLE_MAX} onChange={(e) => set({ title: e.target.value })} placeholder="np. Nowe lokalizacje w WF" /></Field>
        <div className="wp13-gap"><Field name="Treść" note={`${count(draft.body.length)} z ${count(BODY_MAX)} znaków`} wide><textarea className="inp" rows={4} value={draft.body} maxLength={BODY_MAX} onChange={(e) => set({ body: e.target.value })} /></Field></div>
        <div className="row2 wp13-gap">
          <button type="submit" className="b" disabled={!title || !body || busy !== null}>Wyślij do wszystkich</button>
          <small className="wp13-quiet">Trafi do powiadomień każdego konta.</small>
        </div>
      </form>
      {asking && title && body && <Ask text={`Wysłać „${title}” do ${many(accounts, 'osoby', 'osób', 'osób')}? Tego nie da się cofnąć ani poprawić.`} yes="Tak, wyślij" busy={busy !== null} onYes={publish} onNo={() => setAsking(false)} />}
      <Note note={note} />
    </section>
  )
}
