'use client'

import { useState } from 'react'
import { BadgeRow } from '@/components/badges/BadgeRow'
import { useLayout } from '@/components/redesign/useLayout'
import { Btn, Section } from '@/components/redesign/ui'
import type { FriendCard, RequestEntry } from '@/lib/friendsShape'
import { sfx } from '@/lib/redesign/sfx'
import { goes, comesBack } from '../later'
import { nick, Person } from '../Person'
import { level } from '../words'
import { Dots, Menu } from './Crew'
import { accept, decline, withdraw } from './deeds'
import type { Friends } from './useFriends'

const about = (p: FriendCard) => [p.schoolClass && `klasa ${p.schoolClass}`, level(p)].filter(Boolean).join(' · ')

function Asking({ who, load }: { who: RequestEntry; load: Friends['load'] }) {
  const { phone } = useLayout()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const yes = async () => {
    if (busy) return
    setBusy(true)
    if (await accept(who)) {
      goes(who.id)
      await load()
      comesBack(who.id)
    }
    setBusy(false)
  }
  return (
    <Person
      wide
      who={who}
      line={about(who)}
      extra={<BadgeRow ids={who.badges} max={2} size={17} />}
      menu={open && <Menu who={who} onBlocked={() => {
        setOpen(false)
        sfx.play('close')
        void load()
      }} />}
    >
      <Btn tone="l" small data-sfx="none" aria-disabled={busy} aria-label={`Przyjmij zaproszenie od ${nick(who)}`} onClick={yes}>Przyjmij</Btn>
      <Btn tone="c" small className={`wp9-ink ${phone ? 'wp9-x' : ''}`} data-sfx="none" aria-label={`Odrzuć zaproszenie od ${nick(who)}`} onClick={() => decline(who, load)}>{phone ? 'X' : 'Odrzuć'}</Btn>
      <Dots who={who} open={open} onClick={() => setOpen(!open)} />
    </Person>
  )
}

/** Requests to the player and those they have sent. */
export function Requests({ friends }: { friends: Friends }) {
  const { incoming, outgoing, load } = friends
  if (!incoming.length && !outgoing.length)
    return (
      <div className="empty">
        <span aria-hidden className="ic a-hand" style={{ width: 96, height: 96 }} />
        <b>Cisza w skrzynce</b><p>Nikt nie czeka na odpowiedź i nic nie wisi po Twojej stronie.</p>
      </div>
    )
  return (
    <>
      {incoming.length > 0 && (
        <section aria-label="Do Ciebie">
          <Section name="Do Ciebie" note="Czekają na odpowiedź" />
          <ul className="flist">{incoming.map((p) => <Asking key={p.id} who={p} load={load} />)}</ul>
        </section>
      )}
      {outgoing.length > 0 && (
        <section aria-label="Wysłane">
          <Section name="Wysłane" note="Czekają na drugą stronę" />
          <ul className="flist">
            {outgoing.map((p) => (
              <Person key={p.id} who={p} line={about(p)} extra={<BadgeRow ids={p.badges} max={2} size={17} />}>
                <Btn tone="c" small className="wp9-ink" data-sfx="none" aria-label={`Wycofaj zaproszenie: ${nick(p)}`} onClick={() => withdraw(p, load)}>Wycofaj</Btn>
              </Person>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
