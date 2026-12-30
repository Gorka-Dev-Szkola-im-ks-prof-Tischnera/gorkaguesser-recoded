'use client'

import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { QrCode } from '@/app/(app)/znajomi/QrCode'
import { FRIEND_TABS, parseFriendTab, type FriendTab } from '@/app/(app)/znajomi/tabs'
import { AppPage } from '@/components/redesign/app/AppPage'
import { Btn, BtnLink, Chips, Sheet } from '@/components/redesign/ui'
import { useLayout } from '@/components/redesign/useLayout'
import { Crew } from './Crew'
import { InvitePanel } from './InvitePanel'
import { Requests } from './Requests'
import { Search } from './Search'
import { useFriends } from './useFriends'
import { useMyRoom, type MyRoom } from './useMyRoom'

/** The room the player sits in, on top of the list: everybody online can be asked into it. */
const RoomStrip = ({ room }: { room: MyRoom }) => (
  <div className="rww wp9-room">
    <div className="froom">
      <span aria-hidden className="ic ic-fist" />
      <span className="gg-grow"><b>Siedzisz w pokoju {room.code}</b><small>{room.note}</small></span>
      <BtnLink tone="c" small href="/versus">Wróć</BtnLink>
    </div>
  </div>
)

/**
 * /znajomi: the crew and what everybody does right now, the requests, the search and the invitation link. The link stands next to the list
 * on a computer and is a tab of its own on a phone.
 */
export function FriendsScreen() {
  const { phone } = useLayout()
  const params = useSearchParams()
  const asked = parseFriendTab(params.get('tab'))
  const tab: FriendTab = asked === 'zapros' && !phone ? 'znajomi' : asked
  const [big, setBig] = useState<string | null>(null)
  const friends = useFriends()
  const { ready, failed, load, crew, incoming } = friends
  const myRoom = useMyRoom()
  const online = crew.filter((m) => m.status !== 'offline').length

  const go = (next: FriendTab) => window.history.replaceState(null, '', next === 'znajomi' ? '/znajomi' : `/znajomi?tab=${next}`)
  const names: Record<FriendTab, string> = { znajomi: 'Ekipa', zaproszenia: phone ? 'Prośby' : 'Zaproszenia', szukaj: 'Szukaj', zapros: 'Zaproś' }
  const tabs = FRIEND_TABS.filter((t) => phone || t !== 'zapros').map((id) => ({ id, name: names[id], count: id === 'zaproszenia' ? incoming.length : 0 }))
  const invite = <InvitePanel onBig={setBig} />
  const wait = failed ? (
    <div className="empty" role="alert"><b>Lista się nie wczytała</b><p>Sprawdź internet i spróbuj jeszcze raz.</p><Btn tone="y" onClick={() => void load()}>Spróbuj ponownie</Btn></div>
  ) : (
    <div className="empty" role="status"><span aria-hidden className="gspin" /><p>Szukam ekipy…</p></div>
  )

  return (
    <AppPage
      name="Znajomi"
      title="ZNAJOMI"
      icon="ic-peace"
      look="friends"
      active="friends"
      max={[62, 98]}
      tape={ready ? `${online} online · ${crew.length} w ekipie` : 'Twoja ekipa'}
      aside={phone ? undefined : (
        <aside className="aside" aria-label="Zaproś" style={{ width: 340, margin: '-30px 16px 0 0', rotate: '1.4deg' }}>
          <span aria-hidden className="stks" style={{ position: 'absolute', left: '50%', top: -14, zIndex: 2, translate: '-50% 0', rotate: '-3deg' }}><span className="tp" style={{ fontSize: 14, padding: '6px 14px 3px' }}>Zaproś</span></span>
          {invite}
        </aside>
      )}
      overlay={big && (
        <Sheet name="Twój kod" note="Zeskanuj i graj ze mną" width={440} onClose={() => setBig(null)}>
          <div className="wp9-bigqr"><QrCode value={big} size={340} label="Kod QR z Twoim linkiem" /></div>
        </Sheet>
      )}
    >
      <div className={phone ? 'stick' : undefined}><Chips label="Widok" items={tabs} value={tab} onPick={go} /></div>
      {myRoom && <RoomStrip room={myRoom} />}
      {tab === 'znajomi' && (ready ? <Crew friends={friends} myRoom={myRoom} onSearch={() => go('szukaj')} onInvite={phone ? () => go('zapros') : undefined} /> : wait)}
      {tab === 'zaproszenia' && (ready ? <Requests friends={friends} /> : wait)}
      {tab === 'szukaj' && <Search first={params.get('q') ?? ''} changed={() => void load()} onInvite={phone ? () => go('zapros') : undefined} />}
      {tab === 'zapros' && <div className="rww" style={{ margin: '18px 14px 0' }}>{invite}</div>}
    </AppPage>
  )
}
