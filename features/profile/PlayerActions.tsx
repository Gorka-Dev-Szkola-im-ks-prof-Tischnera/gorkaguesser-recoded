'use client'

import { useState, type ReactNode } from 'react'
import { sendChallenge, sendInvite, useRealtimeStore } from '@/components/realtime'
import { openWhy } from '@/components/redesign/app/guest'
import { usePlayer } from '@/components/redesign/app/player'
import { say } from '@/components/redesign/app/say'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { accept, ask, block, cancel, decline, unblock, unfriend } from '@/features/people/friends/deeds'
import { useGone } from '@/features/people/later'
import { nick } from '@/features/people/Person'
import { useVersusSession } from '@/features/versus/versusSocket'
import type { FriendCard } from '@/lib/friendsShape'
import type { ProfileRelation, ProfileSocial, PublicProfileAnswer } from '@/lib/profileSocialTypes'

/** What leaving somebody's list looks like while "Cofnij" is still there: the server has not heard of it yet. */
const LEAVING: Partial<Record<ProfileRelation, string>> = { friends: 'Usunięto z ekipy', pending_received: 'Odrzucono' }

/** Everything one can do with somebody, on top of their profile. What cannot be taken back asks first; the rest happens at once. */
export function PlayerActions({ who, presence, onRelation, onReload, onGift, onReport, onStaff }: {
  who: PublicProfileAnswer
  presence: ProfileSocial['presence']
  onRelation: (relation: ProfileRelation) => void
  onReload: () => Promise<void>
  onGift: () => void
  onReport: () => void
  /** staff only: warnings, mutes, bans */
  onStaff?: () => void
}) {
  const player = usePlayer()
  const { relation } = who.social
  const leaving = useGone((s) => s.ids.has(who.id))
  const waiting = useRealtimeStore((s) => s.outgoing.some((c) => c.to.id === who.id))
  const myRoom = useVersusSession((s) => (s.inRoom ? s.roomCode : null))
  /** which half of the row waits for the server */
  const [busy, setBusy] = useState<'crew' | 'play' | null>(null)
  const [more, setMore] = useState(false)
  /** the room they have been asked into */
  const [asked, setAsked] = useState<string | null>(null)

  const them: FriendCard = { ...who, badges: who.social.badges.map((b) => b.id), schoolClass: who.social.schoolClass }
  const name = nick(who)
  const crew = busy === 'crew'
  const run = async (half: 'crew' | 'play', deed: () => Promise<unknown>) => {
    if (busy) return
    setBusy(half)
    await deed()
    setBusy(null)
  }
  /** What becomes of the friendship is on the screen at once, and goes back when the server says no. A block also hides what they do right now. */
  const become = (next: ProfileRelation, deed: () => Promise<boolean>) => () => void run('crew', async () => {
    onRelation(next)
    if (await deed()) await onReload()
    else onRelation(relation)
  })
  const befriend = () => void run('crew', async () => {
    onRelation('pending_sent')
    onRelation((await ask(them, () => onRelation('none'))) ?? 'none')
  })
  const invite = (code: string) => () => void run('play', async () => {
    const res = await sendInvite(who.id, code)
    if (res?.ok) setAsked(code)
  })

  const friendship = (): ReactNode => {
    if (!player) return <Btn tone="l" small onClick={() => openWhy('friends')}>Dodaj do ekipy</Btn>
    if (leaving) return <Btn small off>{LEAVING[relation]}</Btn>
    switch (relation) {
      case 'none':
        return <Btn tone="l" small off={crew} data-sfx="none" onClick={befriend}>Dodaj do ekipy</Btn>
      case 'pending_sent':
        return <><Btn small off>Zaproszenie wysłane</Btn><Btn tone="c" small off={crew} data-sfx="none" aria-label="Wycofaj zaproszenie" onClick={become('none', () => cancel(them))}>Wycofaj</Btn></>
      case 'pending_received':
        return <><Btn tone="l" small data-sfx="none" aria-label="Akceptuj zaproszenie do ekipy" onClick={become('friends', () => accept(them))}>Akceptuj</Btn><Btn tone="c" small data-sfx="none" aria-label="Odrzuć zaproszenie do ekipy" onClick={() => decline(them, onReload)}>Odrzuć</Btn></>
      case 'blocked':
        return <><Btn small off>Zablokowany</Btn><Btn tone="c" small off={crew} data-sfx="none" onClick={become('none', () => unblock(them))}>Odblokuj</Btn></>
      default:
        return <Btn small off>W Twojej ekipie</Btn>
    }
  }

  const play = (): ReactNode => {
    if (!player) return <Btn small onClick={() => openWhy('friends')}>Wyzwij</Btn>
    if (relation === 'blocked') return null
    if (myRoom) return presence.room === myRoom || asked === myRoom ? <Btn small off>{asked === myRoom ? 'Zaproszono' : 'W Twoim pokoju'}</Btn> : <Btn small off={busy === 'play'} data-sfx="none" onClick={invite(myRoom)}>Zaproś do pokoju</Btn>
    if (waiting) return <Btn small off>Czekam na odpowiedź</Btn>
    if (presence.status === 'lobby' && presence.room) return <BtnLink small href={`/versus?join=${encodeURIComponent(presence.room)}`}>Dołącz do pokoju</BtnLink>
    if (presence.status === 'game') return <Btn small className="off" data-sfx="none" onClick={() => say(`${name} właśnie gra. Wyzwij po meczu.`, { bad: true })}>Wyzwij</Btn>
    return <Btn small off={busy === 'play'} data-sfx="none" onClick={() => void run('play', () => sendChallenge(who.id))}>Wyzwij</Btn>
  }

  return (
    <>
      <div className="pacts" role="group" aria-label="Co możesz zrobić">
        <BtnLink tone="c" small href="/leaderboard" aria-label="Wróć do rankingu">←</BtnLink>
        {friendship()}
        {play()}
        {relation !== 'blocked' && <Btn tone="y" small onClick={player ? onGift : () => openWhy('buy')}>Podaruj</Btn>}
        {player && <Btn tone="k" small aria-label="Zgłoś gracza" onClick={onReport}>Zgłoś</Btn>}
        {onStaff && <Btn tone="k" small onClick={onStaff}>Moderacja</Btn>}
        {player && relation !== 'blocked' && (
          <button type="button" className={`fdots wp6-dots ${more ? 'on' : ''}`} aria-label={`Więcej: ${name}`} aria-expanded={more} data-escape={more || undefined} data-sfx={more ? 'close' : 'open'} onClick={() => setMore(!more)}><i /><i /><i /></button>
        )}
      </div>
      {more && relation !== 'blocked' && (
        <Menu
          name={name}
          onUnfriend={relation === 'friends' && !leaving ? () => { setMore(false); unfriend(them, onReload) } : undefined}
          onBlock={() => {
            if (busy) return
            setMore(false)
            become('blocked', () => block(them))()
          }}
        />
      )}
    </>
  )
}

/** The rarer things, behind the dots. Blocking cuts both ways and ends the friendship, so it is a question first. */
function Menu({ name, onUnfriend, onBlock }: { name: string; onUnfriend?: () => void; onBlock: () => void }) {
  const [asking, setAsking] = useState(false)
  return (
    <div className="fmenu wp6-menu" role="group" aria-label={asking ? `Zablokować ${name}?` : `Więcej: ${name}`}>
      {asking && <p>Zablokować {name}? Znikniecie sobie z list, bez wyzwań i zaproszeń.</p>}
      <div>
        {asking
          ? <><Btn small data-sfx="none" onClick={onBlock}>Zablokuj</Btn><button type="button" className="lnk" autoFocus onClick={() => setAsking(false)}>Anuluj</button></>
          : <>{onUnfriend && <button type="button" className="lnk" data-sfx="none" onClick={onUnfriend}>Usuń ze znajomych</button>}<button type="button" className="lnk bad" onClick={() => setAsking(true)}>Zablokuj</button></>}
      </div>
    </div>
  )
}
