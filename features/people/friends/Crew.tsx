'use client'

import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { BadgeRow } from '@/components/badges/BadgeRow'
import { sendChallenge, sendInvite, usePresenceSettings, useRealtimeStore } from '@/components/realtime'
import { Btn, BtnLink, Section } from '@/components/redesign/ui'
import { lastSeenLabel } from '@/features/profile/friendApi'
import type { FriendCard } from '@/lib/friendsShape'
import type { InvitePolicy } from '@/lib/socket/realtimeContract'
import { sfx } from '@/lib/redesign/sfx'
import { nick, Person, profileOf } from '../Person'
import { level, NOW } from '../words'
import { block, unblock, unfriend } from './deeds'
import { MayKnow } from './MayKnow'
import type { Friends, Mate } from './useFriends'
import type { MyRoom } from './useMyRoom'

/** What they do now, or when they were here last. In the grey rows under "offline" the time says it all, so only a screen reader gets the first word. */
function Seen({ mate: { status, friend } }: { mate: Mate }) {
  if (status !== 'offline') return NOW[status]
  const last = lastSeenLabel(friend.lastActiveAt)
  return !last ? 'Offline' : last === 'dawno' ? 'Dawno offline' : <><span className="sr-only">Ostatnio </span>{last}</>
}

/** The three dots at the end of a row. */
export const Dots = ({ who, open, onClick }: { who: FriendCard; open: boolean; onClick: () => void }) => (
  <button type="button" className={`fdots ${open ? 'on' : ''}`} aria-label={`Więcej: ${nick(who)}`} aria-expanded={open} data-sfx={open ? 'close' : 'open'} onClick={onClick}><i /><i /><i /></button>
)

/** What the dots open: the profile, the rarer things (`children`), and blocking, which asks first because it cuts both ways. */
export function Menu({ who, onBlocked, children }: { who: FriendCard; onBlocked: () => void; children?: ReactNode }) {
  const [step, setStep] = useState<'list' | 'asking' | 'back'>('list')
  const [busy, setBusy] = useState(false)
  if (step === 'asking')
    return (
      <div className="fmenu" role="group" aria-label={`Zablokować ${nick(who)}?`}>
        <p>Zablokować {nick(who)}? Znikniecie sobie z list, bez wyzwań i zaproszeń.</p>
        <div>
          <Btn small aria-disabled={busy} onClick={() => {
            if (busy) return
            setBusy(true)
            void block(who).then((ok) => (ok ? onBlocked() : setBusy(false)))
          }}>Zablokuj</Btn>
          <button type="button" className="lnk" autoFocus onClick={() => setStep('back')}>Anuluj</button>
        </div>
      </div>
    )
  return (
    <div className="fmenu">
      <div><Link className="lnk" href={profileOf(who)}>Profil</Link>{children}<button type="button" className="lnk bad" autoFocus={step === 'back'} onClick={() => setStep('asking')}>Zablokuj</button></div>
    </div>
  )
}

function MateRow({ mate, myRoom, load }: { mate: Mate; myRoom: MyRoom | null; load: Friends['load'] }) {
  const { friend, status, room } = mate
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const waiting = useRealtimeStore((s) => s.outgoing.some((c) => c.to.id === friend.id))
  const invited = useRealtimeStore((s) => s.sentInvites.get(friend.id))
  const here = status === 'online' || status === 'lobby'
  const inside = myRoom?.inside.has(friend.username)
  // asked while they were away: it waits in their notifications, so once they are here it can be said again
  const asked = invited !== undefined && invited.room === myRoom?.code && (invited.live || status === 'offline')

  const run = async (deed: () => Promise<unknown>) => {
    if (busy) return
    setBusy(true)
    await deed()
    setBusy(false)
  }
  const duel = () => void run(() => sendChallenge(friend.id))
  const invite = (into: MyRoom) => void run(() => sendInvite(friend.id, into.code))
  const close = () => {
    setOpen(false)
    sfx.play('close')
  }

  return (
    <Person
      who={friend}
      status={status}
      dim={status === 'offline'}
      line={<><Seen mate={mate} />{friend.schoolClass && ` · ${friend.schoolClass}`} · {level(friend)}</>}
      extra={<BadgeRow ids={friend.badges} max={2} size={17} />}
      menu={open && (
        <Menu who={friend} onBlocked={() => {
          close()
          void load()
        }}>
          {!myRoom && (status === 'offline' || (status === 'lobby' && room)) && <button type="button" className="lnk" data-sfx="none" onClick={duel}>Wyzwij</button>}
          {myRoom?.open && !here && !inside && !asked && <button type="button" className="lnk" data-sfx="none" onClick={() => invite(myRoom)}>Zaproś do pokoju</button>}
          <button type="button" className="lnk" onClick={() => unfriend(friend, load)}>Usuń z ekipy</button>
        </Menu>
      )}
    >
      {inside && <span className="sent">W pokoju</span>}
      {myRoom && here && !inside && (asked ? <span className="sent">Zaproszono</span> : myRoom.open && <Btn tone="l" small data-sfx="none" aria-disabled={busy} aria-label={`Zaproś do pokoju: ${nick(friend)}`} onClick={() => invite(myRoom)}>Do pokoju</Btn>)}
      {!myRoom && (waiting ? <span className="sent">Czekam…</span> : status === 'lobby' && room ? <BtnLink tone="l" small aria-label={`Dołącz do pokoju: ${nick(friend)}`} href={`/versus?join=${encodeURIComponent(room)}`}>Dołącz</BtnLink> : here && <Btn small data-sfx="none" aria-disabled={busy} aria-label={`Wyzwij: ${nick(friend)}`} onClick={duel}>Wyzwij</Btn>)}
      <Dots who={friend} open={open} onClick={() => setOpen(!open)} />
    </Person>
  )
}

const WHO: Record<InvitePolicy, string> = { everyone: 'każdy', friends: 'tylko znajomi', nobody: 'nikt' }

/** What others see about the player, and where that is changed. */
function Privacy() {
  const { value } = usePresenceSettings(true, true)
  if (!value) return null
  return (
    <p className="hint">
      {value.showOnline ? 'Ekipa widzi, kiedy grasz.' : 'Nikt nie widzi, że jesteś online.'} Wyzwać i zaprosić może Cię {WHO[value.invitePolicy]}. <Link className="lnk lt" href="/profile?tab=ustawienia">Zmień</Link>
    </p>
  )
}

function Blocked({ people, load }: { people: Friends['blocked']; load: Friends['load'] }) {
  const [open, setOpen] = useState(false)
  if (!people.length) return null
  return (
    <section aria-label="Zablokowani">
      <button type="button" className={`fblk ${open ? 'on' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)}>Zablokowani ({people.length})<i aria-hidden /></button>
      {open && (
        <ul className="flist">
          {people.map((p) => (
            <Person key={p.id} who={p} dim line="Nie widzicie się na listach">
              <Btn tone="c" small className="wp9-ink" aria-label={`Odblokuj: ${nick(p)}`} onClick={() => void unblock(p).then((ok) => (ok ? load() : undefined))}>Odblokuj</Btn>
            </Person>
          ))}
        </ul>
      )}
    </section>
  )
}

export function Crew({ friends, myRoom, onSearch, onInvite }: { friends: Friends; myRoom: MyRoom | null; onSearch: () => void; /** a phone has the link on a tab of its own */ onInvite?: () => void }) {
  const { crew, load } = friends
  const live = crew.filter((m) => m.status !== 'offline')
  const rest = crew.filter((m) => m.status === 'offline')
  const list = (name: string, note: string, mates: Mate[]) => mates.length > 0 && (
    <section aria-label={name}>
      <Section name={name} note={note} />
      <ul className="flist">{mates.map((m) => <MateRow key={m.friend.id} mate={m} myRoom={myRoom} load={load} />)}</ul>
    </section>
  )
  return (
    <>
      {list('Teraz grają', `${live.length} online`, live)}
      {list(live.length ? 'Reszta ekipy' : 'Ekipa', `${rest.length} offline`, rest)}
      {!crew.length && (
        <div className="empty">
          <span aria-hidden className="ic a-hand" style={{ width: 96, height: 96 }} />
          <b>Jeszcze nikogo w ekipie</b><p>Znajdź kogoś z klasy albo wyślij link.</p>
          <div className="wp9-two"><Btn tone="y" onClick={onSearch}>Szukaj</Btn>{onInvite && <Btn tone="c" onClick={onInvite}>Zaproś</Btn>}</div>
        </div>
      )}
      <MayKnow changed={load} />
      <Blocked people={friends.blocked} load={load} />
      <Privacy />
    </>
  )
}
