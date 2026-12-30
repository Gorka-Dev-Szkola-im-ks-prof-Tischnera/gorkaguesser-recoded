'use client'

import { useState } from 'react'
import { say } from '@/components/redesign/app/say'
import { Btn, BtnLink } from '@/components/redesign/ui'
import { sendChallenge } from '@/components/realtime'
import { openGift } from '@/features/loot'
import { accept, decline } from '@/features/people/friends/deeds'
import type { Friends } from '@/features/people/friends/useFriends'
import { comesBack, goes, useGone } from '@/features/people/later'
import { nick, profileOf } from '@/features/people/Person'
import type { AdminCoinOrder } from '@/lib/apiTypes'
import { sfx } from '@/lib/redesign/sfx'
import { NOTIFICATION_DUEL_CHALLENGE, NOTIFICATION_PARTY_INVITE } from '@/lib/socket/realtimeContract'
import { CoinOrderRow } from './CoinOrderRow'
import { Answers, Line } from './Line'
import { ago, giftIn, iconOf, isOver, modeIn } from './look'
import { PlainRow, type RowProps } from './PlainRow'
import type { Actor } from './useNotifications'

/** A row about a player whose account is still there. */
type About = RowProps & { who: Actor; id: number }

/** The request may have been answered on another page or taken back, so the friends list says what it is worth now. */
function FriendRow({ n, now, onRead, who, id, friends: { incoming, crew, load } }: About & { friends: Friends }) {
  const [busy, setBusy] = useState(false)
  const [refused, setRefused] = useState(false)
  const gone = useGone((s) => s.ids)
  const asking = incoming.find((p) => p.id === id)
  const yes = async () => {
    if (busy || !asking) return
    setBusy(true)
    if (await accept(asking)) {
      onRead()
      goes(id)
      await load()
      comesBack(id)
    }
    setBusy(false)
  }
  const no = () => {
    if (busy || !asking) return
    setRefused(true)
    onRead()
    decline(asking, load)
  }
  const friend = crew.some((m) => m.friend.id === id)
  const ended = asking || busy ? undefined : friend ? 'Jesteście znajomymi' : refused || gone.has(id) ? 'Odrzucone' : 'Już nieaktualne'
  return (
    <Line who={who} icon={iconOf(n.type)} title="chce dołączyć do ekipy" when={[ago(n.createdAt, now), n.title !== 'Nowe zaproszenie' && n.title].filter(Boolean).join(' · ')} fresh={!n.read && !ended} done={ended}>
      <Answers>
        <Btn tone="l" small data-sfx="none" off={busy} aria-label={`Akceptuj zaproszenie od ${nick(who)}`} onClick={yes}>Akceptuj</Btn>
        <Btn tone="c" small className="wp6-ink" data-sfx="none" off={busy} aria-label={`Odrzuć zaproszenie od ${nick(who)}`} onClick={no}>Odrzuć</Btn>
      </Answers>
    </Line>
  )
}

function GiftRow({ n, now, onRead, who }: About) {
  const item = giftIn(n)
  return (
    <Line who={who} icon={iconOf(n.type)} title={`wysyła Ci prezent: ${item}`} when={ago(n.createdAt, now)} fresh={!n.read} done={n.read ? 'Odebrane' : undefined}>
      <Answers><Btn tone="y" small aria-label={`Odbierz prezent: ${item}`} onClick={() => openGift({ from: { name: nick(who), username: who.username, avatarUrl: who.avatarUrl }, item, onDone: onRead })}>Odbierz</Btn></Answers>
    </Line>
  )
}

/** A challenge that ran out while the player was away: they can send one back. */
function DuelRow({ n, now, onRead, who, id }: About) {
  const [state, setState] = useState<'busy' | 'sent' | null>(null)
  const duel = async () => {
    if (state) return
    setState('busy')
    const res = await sendChallenge(id)
    setState(res?.ok ? 'sent' : null)
    if (res?.ok) onRead()
  }
  return (
    <Line who={who} icon={iconOf(n.type)} title="wyzywa Cię na pojedynek" when={`${ago(n.createdAt, now)} · czas minął`} fresh={!n.read} done={state === 'sent' ? 'Wyzwanie poszło' : undefined}>
      <Answers>
        <Btn tone="y" small data-sfx="none" off={state === 'busy'} aria-label={`Odbij wyzwanie: ${nick(who)}`} onClick={duel}>Odbij wyzwanie</Btn>
        <BtnLink tone="c" small className="wp6-ink" aria-label={`Profil: ${nick(who)}`} href={profileOf(who)} onClick={onRead}>Profil</BtnLink>
      </Answers>
    </Line>
  )
}

function RoomRow({ n, now, onRead, who }: About) {
  const [refused, setRefused] = useState(false)
  const over = isOver(n, now)
  const no = () => {
    setRefused(true)
    onRead()
    say(`${nick(who)}: odrzucone`, { sound: 'close', undo: () => setRefused(false) })
  }
  return (
    <Line who={who} icon={iconOf(n.type)} title="zaprasza Cię do pokoju" when={[ago(n.createdAt, now), modeIn(n)].filter(Boolean).join(' · ')} fresh={!n.read && !over} done={refused ? 'Odrzucone' : over ? 'Już nieaktualne' : undefined}>
      <Answers>
        <BtnLink tone="l" small href={n.link ?? '/versus'} aria-label={`Dołącz do pokoju: ${nick(who)}`} onClick={() => {
          sfx.play('claim')
          onRead()
        }}>Dołącz</BtnLink>
        <Btn tone="c" small className="wp6-ink" data-sfx="none" onClick={no}>Nie teraz</Btn>
      </Answers>
    </Line>
  )
}

/** One stored notification, with what can be done about it right there. */
export function NotificationRow({ friends, orders, ...row }: RowProps & { friends: Friends; orders: AdminCoinOrder[] }) {
  const { type, actor, actorId } = row.n
  if (type === 'coin_order') return <CoinOrderRow {...row} orders={orders} />
  if (!actor || actorId === null) return <PlainRow {...row} />
  const about = { ...row, who: actor, id: actorId }
  switch (type) {
    case 'friend_request': return friends.ready ? <FriendRow {...about} friends={friends} /> : <PlainRow {...row} about={{ who: actor, does: 'chce dołączyć do ekipy' }} />
    case 'friend_accepted': return <PlainRow {...row} about={{ who: actor, does: 'jest teraz w Twojej ekipie' }} />
    case 'gift_received': return <GiftRow {...about} />
    case NOTIFICATION_DUEL_CHALLENGE: return <DuelRow {...about} />
    case NOTIFICATION_PARTY_INVITE: return <RoomRow {...about} />
    default: return <PlainRow {...row} />
  }
}
