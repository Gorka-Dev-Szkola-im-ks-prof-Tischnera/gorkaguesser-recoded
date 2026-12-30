'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { say } from '@/components/redesign/app/say'
import { useAppState } from '@/features/app-state/AppStateProvider'
import { send } from '@/features/shop/send'
import type { CoinBalance, CoinOffer, CoinOrderInput, MyCoinOrder } from '@/lib/apiTypes'
import { prefersReducedMotion } from '@/lib/reducedMotion'
import { sfx } from '@/lib/redesign/sfx'

export type CoinForm = Required<CoinOrderInput>

const NOWHERE = 'Wpisz Discorda albo Instagrama, inaczej Cię nie znajdziemy.'
const formOf = (from: Pick<MyCoinOrder, 'discord' | 'instagram'> & { pickup?: MyCoinOrder['pickup'] } | null): CoinForm => ({
  discord: from?.discord ?? '',
  instagram: from?.instagram ?? '',
  pickup: from?.pickup ?? 'long_break',
})

/**
 * The player's side of the GorkaCoin: the offer the page came with, brought up to date by every answer of the server, and the contact form,
 * which stays as it was typed when the box is closed and opened again.
 */
export function useCoin(first: CoinOffer | null) {
  const router = useRouter()
  const { coins, gems, bump } = useAppState()
  const [known, setKnown] = useState({ first, offer: first })
  if (known.first !== first) setKnown({ first, offer: first })
  const { offer } = known
  const [form, setForm] = useState(() => formOf(first?.order ?? first?.contact ?? null))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // "Cofnij" is pressed seconds later: by then the purse is not what it was when the order was cancelled.
  const purse = useRef({ coins, gems })
  useEffect(() => {
    purse.current = { coins, gems }
  }, [coins, gems])

  /** One change at a time. Resolves to whether it went through. */
  async function change(method: 'POST' | 'PATCH', url: string, body: unknown): Promise<boolean> {
    if (busy) return false
    setBusy(true)
    setError(null)
    const answer = await send<CoinBalance>(method, url, body)
    setBusy(false)
    if (answer.ok) {
      const { offer: next, ...left } = answer.data
      setKnown((k) => ({ ...k, offer: next }))
      bump({ coins: left.coins - purse.current.coins, gems: left.gems - purse.current.gems })
      return true
    }
    sfx.play('nope')
    if (answer.status === 400) setError(answer.error)
    else {
      say(answer.error, { bad: true, sound: null })
      // too late, too little, or already closed: show how it really is
      if (answer.status === 402 || answer.status === 409) router.refresh()
    }
    return false
  }

  function isFindable(contact: CoinForm) {
    if (contact.discord.trim() || contact.instagram.trim()) return true
    setError(NOWHERE)
    sfx.play('nope')
    return false
  }

  async function order(contact: CoinForm = form): Promise<boolean> {
    if (!isFindable(contact) || !(await change('POST', '/api/coin/order', contact))) return false
    sfx.play('buy')
    if (!prefersReducedMotion()) sfx.roll(600)
    return true
  }

  async function save(id: number): Promise<boolean> {
    if (!isFindable(form) || !(await change('PATCH', '/api/coin/order', { id, ...form }))) return false
    say('Zapisane. Napiszemy tam.')
    return true
  }

  /** The box closes with it, and that is the sound. */
  async function cancel(mine: MyCoinOrder): Promise<boolean> {
    if (!(await change('POST', '/api/coin/cancel', { id: mine.id }))) return false
    say('Zamówienie anulowane. Monety i gemy wróciły.', { sound: null, undo: () => void order(formOf(mine)) })
    return true
  }

  return {
    offer,
    form,
    error,
    busy,
    write: (part: Partial<CoinForm>) => {
      setForm((f) => ({ ...f, ...part }))
      setError(null)
    },
    /** Start the form with what the order says now. */
    refill: (from: MyCoinOrder) => {
      setForm(formOf(from))
      setError(null)
    },
    order,
    save,
    cancel,
  }
}

export type Coin = ReturnType<typeof useCoin>
