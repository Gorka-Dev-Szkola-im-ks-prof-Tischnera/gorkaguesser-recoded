'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { GGButton, GGCurrencyIcon, GGIcon, GGMeta, GGModal, GGNum } from '@/components/gg'

interface WishlistItem {
  id: number
  name: string
  icon: string
  imageUrl: string | null
  price: number
  currency: string
}

interface Props {
  item: WishlistItem
  receiverId: number
  receiverUsername: string
  receiverDisplayName?: string
  onClose: () => void
  onGifted: () => void
}

export default function GiftModal({ item, receiverId, receiverUsername, receiverDisplayName, onClose, onGifted }: Props) {
  const receiverLabel = receiverDisplayName || receiverUsername
  const [balance, setBalance] = useState<{ coins: number; gems: number } | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    let alive = true
    fetch('/api/profile')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive) return
        if (d && typeof d.coins === 'number') setBalance({ coins: d.coins, gems: d.gems })
        else setLoadFailed(true)
      })
      .catch(() => { if (alive) setLoadFailed(true) })
    return () => { alive = false }
  }, [])

  const canAfford = balance
    ? item.currency === 'coins'
      ? balance.coins >= item.price
      : balance.gems >= item.price
    : false

  async function handleGift() {
    setSending(true)
    try {
      const res = await fetch('/api/gifts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ receiverId, itemId: item.id }),
      })
      const j = await res.json()
      if (res.ok) {
        toast.success(`Podarowałeś ${item.name} użytkownikowi ${receiverLabel}!`)
        onGifted()
      } else {
        toast.error(j.error)
      }
    } finally {
      setSending(false)
    }
  }

  const isCoins = item.currency === 'coins'

  return (
    <GGModal
      title="Podaruj przedmiot"
      onClose={onClose}
      width={420}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer border-0 border-b-[3px] border-dashed border-[var(--gg-rule)] bg-transparent px-1 py-2 font-ui text-sm font-bold uppercase tracking-[0.5px] text-[var(--gg-muted)] transition-colors hover:border-[var(--gg-pink)] hover:text-[var(--gg-pink)]"
          >
            Anuluj
          </button>
          <GGButton onClick={handleGift} disabled={sending || !canAfford || !balance} size="sm" className="text-sm">
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <GGIcon group="fun" name="gift" size={18} />}
            Podaruj
          </GGButton>
        </>
      }
    >
      <div className="flex flex-col gap-4 p-5">
        {/* Item preview */}
        <div className="flex -rotate-[0.4deg] items-center gap-3.5 border-[3px] border-[var(--gg-edge)] bg-[var(--gg-paper)] px-4 py-3 shadow-[3px_4px_0_var(--gg-shadow)]">
          <span className="gg-graph flex h-16 w-16 flex-none items-center justify-center overflow-hidden border-[3px] border-[var(--gg-edge)] shadow-[2px_3px_0_var(--gg-shadow)]">
            {item.imageUrl ? (
              <Image src={item.imageUrl} alt="" width={52} height={52} className="object-contain" unoptimized />
            ) : (
              <span aria-hidden className="text-[34px] leading-none">{item.icon}</span>
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-ui text-sm font-bold text-[var(--gg-ink)]">{item.name}</p>
            <span className={`mt-1 flex items-center gap-1.5 ${isCoins ? 'text-[var(--gg-yellow)]' : 'text-[var(--gg-cyan)]'}`}>
              <GGCurrencyIcon kind={isCoins ? 'coins' : 'gems'} size={14} />
              <GGNum className="text-base">{item.price.toLocaleString('pl-PL')}</GGNum>
            </span>
          </div>
        </div>

        {/* Recipient */}
        <p className="m-0 font-ui text-sm text-[var(--gg-muted)]">
          Dla: <span className="font-bold text-[var(--gg-ink)]">{receiverLabel}</span>
        </p>

        {/* Balance */}
        {balance && (
          <div className="flex flex-wrap items-center gap-3">
            <GGMeta className="inline">TWOJE ŚRODKI</GGMeta>
            <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-1 shadow-[2px_2px_0_var(--gg-shadow)]">
              <GGCurrencyIcon kind="coins" size={13} />
              <GGNum className="text-[13px] text-[var(--gg-yellow)]">{balance.coins.toLocaleString('pl-PL')}</GGNum>
            </span>
            <span className="inline-flex items-center gap-1.5 border-2 border-[var(--gg-edge)] bg-[var(--gg-paper)] px-2.5 py-1 shadow-[2px_2px_0_var(--gg-shadow)]">
              <GGCurrencyIcon kind="gems" size={13} />
              <GGNum className="text-[13px] text-[var(--gg-cyan)]">{balance.gems.toLocaleString('pl-PL')}</GGNum>
            </span>
          </div>
        )}

        {!canAfford && balance && (
          <p className="m-0 -rotate-1 self-start border-2 border-[var(--gg-edge)] bg-[var(--gg-pink)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-white shadow-[2px_2px_0_var(--gg-shadow)]">
            Niewystarczające środki
          </p>
        )}

        {loadFailed && (
          <p className="m-0 -rotate-1 self-start border-2 border-[var(--gg-edge)] bg-[var(--gg-track)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[var(--gg-ink)] shadow-[2px_2px_0_var(--gg-shadow)]">
            Nie udało się pobrać salda
          </p>
        )}
      </div>
    </GGModal>
  )
}
