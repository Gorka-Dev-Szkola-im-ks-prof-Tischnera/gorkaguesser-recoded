'use client'

import Link from 'next/link'
import { useState } from 'react'
import { PlayerActions } from '@/features/moderation/PlayerActions'
import type { PanelUser } from './load/users'
import { Ask, Field, Note, Segs, Switch } from './parts'
import { send } from './send'
import { tabHref } from './tabs'
import { useDo } from './useDo'
import { UserBadges } from './UserBadges'
import { clock, day, longDay } from './when'
import { coins, count, gems } from './words'

/** POST /api/admin/users/[id]/grant takes that much at once, either way. */
const MOST = 100_000
const NICK = /^[a-zA-Z0-9_]{3,20}$/

/** What a change here did to the player, until the list brings it. */
type Change = (change: Partial<PanelUser>) => void

/** Everything about one player and everything an admin can change about them. */
export function UserPanel({ user, now, onChange }: { user: PanelUser; now: string; onChange: Change }) {
  const facts: [string, string][] = [
    ...(user.displayName && user.displayName !== user.username ? [['Nazwa', user.displayName] as [string, string]] : []),
    ['Klasa', user.className ?? 'bez klasy'],
    ['Poziom', String(user.level)],
    ['Monety', count(user.coins)],
    ['Klejnoty', count(user.gems)],
    ['Gry', count(user.games)],
    ['Gorka API', user.school ? ['połączone', user.school.className].filter(Boolean).join(', ') : 'brak'],
    ['Konto od', longDay(user.createdAt)],
    ['Ostrzeżenia', `${user.warnCount} z 3`],
    ...(user.mutedUntil ? [['Czat', `wyciszony do ${day(user.mutedUntil, now)}, ${clock(user.mutedUntil)}`] as [string, string]] : []),
    ...(user.isBanned ? [['Powód bana', user.banReason || 'nie podano'] as [string, string]] : []),
  ]
  return (
    <>
      <h3>{user.username}</h3>
      <p>{user.email ? `${user.email}${user.emailVerified ? '' : ' (niepotwierdzony)'}` : 'Konto bez maila'}</p>
      <div className="kv">{facts.flatMap(([name, value]) => [<span key={name}>{name}</span>, <span key={`${name}=`}>{value}</span>])}</div>
      <Grant user={user} onChange={onChange} />
      <section className="grp"><b>Konto</b><Account user={user} now={now} onChange={onChange} /></section>
      <section className="grp"><b>Moderator</b><Role user={user} onChange={onChange} /></section>
      <section className="grp"><b>Odznaki</b><UserBadges userId={user.id} /></section>
      <div className="grp row2">
        <Link className="b g" href={`/profile/${encodeURIComponent(user.username)}`}>Profil w grze</Link>
        {user.email && <Link className="b g" href={tabHref('/admin', 'ogłoszenia', { do: user.email })}>Napisz maila</Link>}
      </div>
    </>
  )
}

function Grant({ user, onChange }: { user: PanelUser; onChange: Change }) {
  const { busy, note, setNote, run } = useDo<'give' | 'take'>()
  const [typed, setTyped] = useState('')
  const [what, setWhat] = useState<'coins' | 'gems'>('coins')
  const has = user[what]
  const words = what === 'coins' ? coins : gems

  const move = async (way: 'give' | 'take') => {
    const amount = Number(typed)
    if (!Number.isInteger(amount) || amount <= 0) return setNote({ bad: true, text: 'Podaj kwotę większą od zera.' })
    if (amount > MOST) return setNote({ bad: true, text: `Najwięcej ${count(MOST)} za jednym razem.` })
    if (way === 'take' && amount > has) return setNote({ bad: true, text: `Nie da się zabrać więcej, niż ma: ${words(has)}.` })
    const done = await run(way, () => send(`/api/admin/users/${user.id}/grant`, 'POST', { [what]: way === 'give' ? amount : -amount }), `${way === 'give' ? 'Nadano' : 'Zabrano'} ${words(amount)}: ${user.username}.`)
    if (!done) return
    setTyped('')
    onChange({ [what]: has + (way === 'give' ? amount : -amount) })
  }

  return (
    <section className="grp">
      <b>Nadaj walutę</b>
      <div className="row2">
        <input className="inp" type="number" inputMode="numeric" min={1} max={MOST} style={{ width: 110 }} aria-label="Kwota" value={typed} onChange={(e) => setTyped(e.target.value)} />
        <Segs name="Waluta" value={what} items={[{ id: 'coins', name: 'Monety' }, { id: 'gems', name: 'Klejnoty' }]} onPick={setWhat} />
        <button type="button" className="b" disabled={busy !== null} onClick={() => move('give')}>Nadaj</button>
        <button type="button" className="b g" disabled={busy !== null} onClick={() => move('take')}>Zabierz</button>
      </div>
      <Note note={note} />
    </section>
  )
}

function Account({ user, now, onChange }: { user: PanelUser; now: string; onChange: Change }) {
  const { busy, note, setNote, run } = useDo<'reset' | 'rename'>()
  const [renaming, setRenaming] = useState(false)
  const [nick, setNick] = useState(user.username)

  const reset = () => run('reset', () => send('/api/auth/forgot-password', 'POST', { email: user.email }), `Link do resetu hasła wysłany do ${user.username}. Działa 30 minut.`)
  const rename = async () => {
    const username = nick.trim()
    if (!(await run('rename', () => send(`/api/admin/users/${user.id}/rename`, 'POST', { username }), `Od teraz to ${username}.`))) return
    setRenaming(false)
    onChange({ username })
  }

  return (
    <>
      <PlayerActions
        player={user}
        byAdmin
        now={now}
        onDone={onChange}
        more={
          <>
            {user.email && <button type="button" className="b g" disabled={busy !== null} onClick={reset}>Wyślij reset hasła</button>}
            <button type="button" className="b g" aria-expanded={renaming} disabled={busy !== null} onClick={() => { setNote(null); setNick(user.username); setRenaming(!renaming) }}>Zmień nick</button>
          </>
        }
      />
      {renaming && (
        <Ask text={`Nowy nick gracza ${user.username}. Stary link do profilu przestanie działać.`} yes="Zmień nick" busy={busy !== null} off={!NICK.test(nick.trim()) || nick.trim() === user.username} onYes={rename} onNo={() => setRenaming(false)}>
          <Field name="Nick, od 3 do 20 liter, cyfr i podkreślników" wide><input className="inp" type="text" value={nick} maxLength={20} autoComplete="off" spellCheck={false} onChange={(e) => setNick(e.target.value)} /></Field>
        </Ask>
      )}
      <Note note={note} />
    </>
  )
}

function Role({ user, onChange }: { user: PanelUser; onChange: Change }) {
  const { busy, note, run } = useDo<'role'>()
  const flip = async (isModerator: boolean) => {
    if (await run('role', () => send(`/api/admin/users/${user.id}`, 'PUT', { isModerator }), isModerator ? `${user.username} jest teraz moderatorem.` : `${user.username} nie jest już moderatorem.`)) onChange({ isModerator })
  }
  if (user.isAdmin) return <p>Ma konto admina, więc może wszystko.</p>
  return (
    <>
      <div className="line2 wp13-flat">
        <span>Pomaga pilnować porządku<small>Zgłoszenia, wiadomości, kary i panoramy</small></span>
        <Switch name={`Moderator: ${user.username}`} on={user.isModerator} disabled={busy !== null} onFlip={flip} />
      </div>
      <Note note={note} />
    </>
  )
}
