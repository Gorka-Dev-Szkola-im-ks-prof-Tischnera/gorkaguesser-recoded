'use client'

import { useState } from 'react'
import type { PanelUser, UsersData } from './load/users'
import { Ask, Note, Pager, Pill, SearchBox, Segs, Side, Table } from './parts'
import { send } from './send'
import { useDo } from './useDo'
import { useList, type ListQuery } from './useList'
import { usePicked } from './usePicked'
import { UserPanel } from './UserPanel'
import { ago } from './when'
import { count, many } from './words'

const FILTERS = [{ id: '', name: 'Wszyscy' }, { id: 'online', name: 'Online' }, { id: 'zbanowani', name: 'Zbanowani' }]
const HEAD = ['Nick', 'Klasa', <span key="lvl" className="num">Poziom</span>, <span key="coins" className="num">Monety</span>, 'Status', 'Ostatnio']

function Status({ user }: { user: PanelUser }) {
  if (user.isBanned) return <Pill tone="bad">Zbanowany</Pill>
  return user.online ? <Pill tone="ok">Online</Pill> : <Pill>Offline</Pill>
}

/** Użytkownicy: find somebody, see who they are, change what needs changing. */
export function UsersTab({ data, query }: { data: UsersData; query: ListQuery }) {
  const { now, pending, show } = useList(query)
  const { row: user, open, pick, patch } = usePicked(data.rows)
  const look = (change: Partial<ListQuery>) => {
    pick(null)
    show(change)
  }

  return (
    <div className="cols">
      <div>
        <div className="bar2">
          <SearchBox name="Szukaj użytkownika" hint="Szukaj po nicku albo klasie" value={query.q} onSearch={(q) => look({ q })} />
          <Segs name="Filtr" value={now.stan} items={FILTERS} onPick={(stan) => look({ stan })} />
          <small className="wp13-quiet" role="status">{count(data.total)} z {count(data.all)}</small>
        </div>
        <Table cols="1.6fr .7fr .6fr .9fr .9fr .8fr" head={HEAD} busy={pending} empty={!data.rows.length && (query.stan === 'online' && !query.q ? 'Nikogo teraz nie ma.' : 'Nikt nie pasuje do wyszukiwania.')}>
          {data.rows.map((u) => (
            <button key={u.id} type="button" className={`tr ${u.id === user?.id ? 'sel' : ''} ${u.isBanned ? 'off' : ''}`} aria-pressed={u.id === user?.id} onClick={() => pick(u)}>
              <b>{u.username}{(u.isAdmin || u.isModerator) && <> <Pill>{u.isAdmin ? 'admin' : 'mod'}</Pill></>}</b>
              <span data-l="Klasa">{u.className ?? u.school?.className ?? 'brak'}</span>
              <span className="num" data-l="Poziom">{u.level}</span>
              <span className="num" data-l="Monety">{count(u.coins)}</span>
              <span><Status user={u} /></span>
              <span data-l="Ostatnio">{u.online ? 'teraz' : u.lastActiveAt ? ago(u.lastActiveAt, data.now) : 'nigdy'}</span>
            </button>
          ))}
        </Table>
        <Pager page={data.page} pages={data.pages} disabled={pending} onPage={(strona) => look({ strona })} />
        <VerifyReminder all={data.withEmail} />
      </div>
      <Side name="Szczegóły użytkownika" open={open} onClose={() => pick(null)}>
        {user ? <UserPanel key={user.id} user={user} now={data.now} onChange={patch} /> : <p>Wybierz kogoś z listy.</p>}
      </Side>
    </div>
  )
}

/** One notification and one e-mail to every account with an address, asking them to put it right. */
function VerifyReminder({ all }: { all: number }) {
  const { busy, note, run } = useDo<'remind'>()
  const [asking, setAsking] = useState(false)
  const remind = async () => {
    const done = await run('remind', () => send<{ notified: number; emailsSent: number }>('/api/admin/notify-verify', 'POST'), (d) => `Powiadomienie dostało ${many(d.notified, 'konto', 'konta', 'kont')}, maili wyszło ${count(d.emailsSent)}.`)
    if (done) setAsking(false)
  }
  return (
    <section className="card wp13-below">
      <div className="line2 wp13-flat">
        <span>Prośba o potwierdzenie e-maila<small>Powiadomienie w grze i mail do każdego konta z adresem</small></span>
        <button type="button" className="b g" aria-expanded={asking} disabled={busy !== null} onClick={() => setAsking(!asking)}>Wyślij do wszystkich</button>
      </div>
      {asking && <Ask text={`Napisać do ${many(all, 'osoby', 'osób', 'osób')}? Tego nie da się cofnąć, a wysyłanie maili może chwilę potrwać.`} yes="Tak, wyślij" busy={busy !== null} onYes={remind} onNo={() => setAsking(false)} />}
      <Note note={note} />
    </section>
  )
}
