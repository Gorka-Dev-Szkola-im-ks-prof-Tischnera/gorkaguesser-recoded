'use client'

import type { ReactNode } from 'react'
import { AppPage } from '@/components/redesign/app/AppPage'
import { usePlayer } from '@/components/redesign/app/player'
import { useLayout } from '@/components/redesign/useLayout'
import { Btn } from '@/components/redesign/ui'
import { useFriends } from '@/features/people/friends/useFriends'
import { many } from '@/features/people/words'
import { MeTabs, type MeTab } from '@/features/profile/MeTabs'
import { Failed, Waiting } from '@/features/profile/Waiting'
import { useCoinOrders } from './CoinOrderRow'
import { useLive } from './LiveRows'
import { NotificationRow } from './NotificationRow'
import { SHOWN, useNotifications, type NotificationItem } from './useNotifications'

function Group({ name, action, children }: { name: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={name}>
      <div className="sec wp6-nsec"><span className="stks"><h2 className="tp">{name}</h2></span>{action}</div>
      <ul className="flist">{children}</ul>
    </section>
  )
}

/** /profile?tab=powiadomienia: what is new and what was before, each with its answer in the row. */
export function NotificationsTab({ tab, onTab }: { tab: MeTab; onTab: (tab: MeTab) => void }) {
  const { phone } = useLayout()
  const me = usePlayer()
  const { list, fresh, now, error, load, read, readAll, clear } = useNotifications()
  const friends = useFriends()
  const orders = useCoinOrders(!!me?.isAdmin && !!list?.some((n) => n.type === 'coin_order'))
  const live = useLive()

  // a request to join the crew is only worth its buttons once the friends list has said that it still waits
  const ready = list && (friends.ready || friends.failed || !list.some((n) => n.type === 'friend_request')) ? list : null
  const row = (n: NotificationItem) => <NotificationRow key={n.id} n={n} now={now} onRead={() => read(n.id)} friends={friends} orders={orders} />
  const news = ready?.filter((n) => fresh?.has(n.id)) ?? []
  const older = ready?.filter((n) => !fresh?.has(n.id)) ?? []
  const unread = news.filter((n) => !n.read).length
  const isNew = live.length + news.length > 0

  const readButton = unread > 0 && <Btn tone="k" small onClick={() => void readAll()}>Przeczytane</Btn>
  const clearButton = <Btn tone="c" small data-sfx="none" onClick={clear}>Wyczyść wszystkie</Btn>
  const count = live.length + unread
  return (
    <AppPage name="Powiadomienia" title="POWIADOMIENIA" icon="i-alert" look="me" max={[40, 80]} tape={!ready ? 'Zaglądam do skrzynki' : count ? `${count} ${many(count, 'nowe', 'nowe', 'nowych')}` : 'Wszystko przeczytane'}>
      <MeTabs tab={tab} onPick={onTab} />
      {!ready ? (error ? <Failed text={error} onRetry={() => void load()} /> : <Waiting name="Wczytuję powiadomienia" />) : (
        <div className={!phone && isNew && older.length ? 'wp6-two' : undefined}>
          {isNew && <Group name="Nowe" action={readButton || (!older.length && news.length > 0 && clearButton)}>{live}{news.map(row)}</Group>}
          {older.length > 0 && <Group name="Wcześniej" action={clearButton}>{older.map(row)}</Group>}
          {!isNew && !older.length && <div className="empty"><span aria-hidden className="ic i-thumb" style={{ width: 96, height: 96 }} /><b>Cisza w eterze</b><p>Zero nowych powiadomień.</p></div>}
          {ready.length >= SHOWN && <p className="hint">To {SHOWN} najnowszych. Starszych już nie pokazujemy.</p>}
        </div>
      )}
    </AppPage>
  )
}
