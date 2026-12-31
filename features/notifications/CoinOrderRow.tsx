'use client'

import { useEffect, useRef, useState } from 'react'
import { say } from '@/components/redesign/app/say'
import { BtnLink } from '@/components/redesign/ui'
import { PICKUPS } from '@/features/coin/words'
import { call } from '@/features/profile/api'
import type { AdminCoinOrder, AdminCoins } from '@/lib/apiTypes'
import { sfx } from '@/lib/redesign/sfx'
import { Answers, Line } from './Line'
import { ago, iconOf } from './look'
import { PlainRow, type RowProps } from './PlainRow'

/** The orders behind an admin's notifications. How to reach the player stands only here, never in the notification itself. */
export function useCoinOrders(wanted: boolean): AdminCoinOrder[] {
  const [orders, setOrders] = useState<AdminCoinOrder[]>([])
  useEffect(() => {
    if (!wanted) return
    let gone = false
    void call<AdminCoins>('GET', '/api/admin/coins').then((answer) => !gone && answer.ok && setOrders(answer.data.orders))
    return () => {
      gone = true
    }
  }, [wanted])
  return orders
}

/** One way to reach somebody: a tap copies it. */
function Contact({ name, value }: { name: string; value: string }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value.replace(/^@/, ''))
    } catch {
      return void say('Przeglądarka nie pozwala kopiować. Przepisz to ręcznie.', { bad: true })
    }
    sfx.play('copy')
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1800)
  }
  return <button type="button" data-sfx="none" aria-label={`Kopiuj ${name}: ${value}`} onClick={copy}><small>{name}</small><b>{value}</b><i aria-live="polite">{copied ? 'skopiowane' : 'kopiuj'}</i></button>
}

/** Somebody ordered a GorkaCoin: who, from which class, when to catch them, and where to write. The number on the coin is typed in the panel. */
export function CoinOrderRow({ orders, ...row }: RowProps & { orders: AdminCoinOrder[] }) {
  const { n, now, onRead } = row
  const at = Date.parse(n.createdAt)
  // a player can have an older order that was cancelled: the one from that moment
  const [order] = orders.filter((o) => o.user.id === n.actorId).sort((a, b) => Math.abs(Date.parse(a.createdAt) - at) - Math.abs(Date.parse(b.createdAt) - at))
  if (!order || !n.actor || order.status === 'cancelled') return <PlainRow {...row} />
  const { discord, instagram, user, pickup, status, serial } = order
  const open = status === 'new'
  return (
    <Line
      icon={iconOf(n.type)}
      title={`${user.displayName || user.username} czeka na GorkaCoina`}
      when={[ago(n.createdAt, now), user.className && `klasa ${user.className}`, open && `najlepiej ${PICKUPS[pickup].when}`].filter(Boolean).join(' · ')}
      fresh={!n.read}
      tall={open}
      done={open ? undefined : `Wydana do ręki${serial ? `, numer ${serial}` : ''}`}
    >
      {(discord || instagram) && <div className="nwho">{discord && <Contact name="Discord" value={discord} />}{instagram && <Contact name="Instagram" value={instagram} />}</div>}
      <Answers><BtnLink tone="y" small href={n.link ?? '/admin?tab=monety'} onClick={onRead}>Do panelu</BtnLink></Answers>
    </Line>
  )
}
